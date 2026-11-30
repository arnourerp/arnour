-- =====================================================================
-- 042 · E-mails in Navy + Gold, STEP 2 of 2 (switch it on)
-- Run only after you liked the test e-mails from 041. From the next send,
-- notification e-mails and profile reminders use the new design.
-- Needs 041. Safe to run again.
-- To go back: run 039 again, and reminders_run from 036_unfinished_profiles.sql.
-- =====================================================================

-- stop here if step 1 was not run, so nothing is switched to a design that does not exist
do $$ begin
  if to_regprocedure('public._mail_render(uuid, jsonb, uuid)') is null or to_regprocedure('public._mail_reminder(text, text, text, text)') is null then
    raise exception 'Run 041_email_theme.sql first. Nothing was changed.';
  end if;
end $$;

-- everything due, one email per person (as in 039, new design)
create or replace function public.email_build_batch(p_limit int default 40) returns jsonb
language plpgsql security definer set search_path = public, auth as
$$
declare
  now_ms bigint := (extract(epoch from now())*1000)::bigint; r record; out jsonb := '[]'::jsonb;
  site text := 'https://arnour.com/'; addr text; tok uuid; qids bigint[]; items jsonb; kinds text[]; n int; mail jsonb;
begin
  -- a message that was read in the meantime needs no email
  update public.email_queue q set dropped = true, sent_ts = now_ms
   where q.sent_ts is null and q.kind = 'messages' and q.send_after <= now_ms and exists (
     select 1 from public.conversations v join public.profiles pr on pr.user_id = q.user_id
      where v.id = q.conv_id and ((v.c_id = pr.entity_id and v.c_read >= q.created_ts) or ((v.e_id = pr.entity_id or v.c2_id = pr.entity_id) and v.e_read >= q.created_ts)));
  -- suspended or deleted accounts get nothing
  update public.email_queue q set dropped = true, sent_ts = now_ms
   where q.sent_ts is null and q.send_after <= now_ms and not exists (select 1 from public.profiles pr where pr.user_id = q.user_id and not pr.suspended);

  for r in select q.user_id from public.email_queue q where q.sent_ts is null and q.send_after <= now_ms group by q.user_id order by min(q.send_after) limit p_limit loop
    select u.email into addr from auth.users u where u.id = r.user_id;
    tok := (public._email_prefs(r.user_id)).token;
    with claimed as (
      update public.email_queue q set sent_ts = now_ms where q.user_id = r.user_id and q.sent_ts is null and q.send_after <= now_ms
        and q.id in (select q2.id from public.email_queue q2 where q2.user_id = r.user_id and q2.sent_ts is null and q2.send_after <= now_ms order by q2.kind = 'matches', q2.created_ts limit 30)
      returning q.id, q.kind, q.text, q.link, q.created_ts)
    select array_agg(c.id), count(*), array_agg(distinct c.kind),
           jsonb_agg(jsonb_build_object('kind', c.kind, 'text', c.text, 'link', c.link) order by c.kind = 'matches', c.created_ts)
      into qids, n, kinds, items from claimed c;
    if addr is null or coalesce(n, 0) = 0 then continue; end if;
    begin
      mail := public._mail_render(r.user_id, items, tok);
    exception when others then
      -- never hold the emails back because of the design: send a plain one
      raise warning 'email design failed: %', sqlerrm;
      mail := jsonb_build_object(
        'subject', case when n = 1 then left(split_part(items->0->>'text', E'\n', 1), 120) else 'You have ' || n || ' updates on Arnour' end,
        'html', '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px">' ||
          (select string_agg('<p>' || public._email_esc(x->>'text') || ' <a href="' || site || public._email_esc(x->>'link') || '">Open →</a></p>', '') from jsonb_array_elements(items) x) ||
          '<p style="font-size:12px"><a href="' || site || '#/account">Manage email settings</a> · <a href="' || site || '#/unsubscribe?t=' || tok || '&amp;k=all">Unsubscribe from all</a></p></div>');
    end;
    -- every role closed or already applied to: nothing to send
    if mail is null then
      update public.email_queue set dropped = true where id = any(qids);
      continue;
    end if;
    out := out || jsonb_build_object('user_id', r.user_id, 'to', addr, 'subject', mail->>'subject', 'items', n, 'ids', to_jsonb(qids),
      'unsubscribe', site || '#/unsubscribe?t=' || tok || '&k=' || case when array_length(kinds,1) = 1 then kinds[1] else 'all' end,
      'html', mail->>'html');
  end loop;
  return out;
end $$;

revoke all on function public.email_build_batch(int) from public, anon, authenticated;

-- the approved reminders (as in 036, new design)
create or replace function public.reminders_run() returns int
language plpgsql security definer set search_path = public, auth as
$$
declare api_key text; now_ms bigint := (extract(epoch from now())*1000)::bigint; r record; lg record; st int; rid bigint; n int := 0;
  addr text; tok uuid; tx public.reminder_texts; tk text; site text := 'https://arnour.com/'; link text; unsub text; html text;
begin
  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = ''resend_api_key'' limit 1' into api_key;
  exception when others then api_key := null; end;
  if api_key is null or api_key = '' then return 0; end if;   -- not set up: approved reminders wait
  -- Resend's answer to earlier sends: refused ones go back to "approved" (up to 3 tries), then "failed"
  for lg in select * from public.reminders where status = 'sent' and not checked and request is not null order by id limit 100 loop
    st := null;
    begin execute 'select coalesce(status_code, 0) from net._http_response where id = $1' into st using lg.request;
    exception when others then st := null; end;
    if st is null and lg.sent_ts > now_ms - 30 * 60000 then continue; end if;
    if coalesce(st, 0) between 200 and 299 then update public.reminders set checked = true where id = lg.id;
    elsif lg.tries < 3 then update public.reminders set status = 'approved', checked = false, request = null, tries = tries + 1 where id = lg.id;
    else update public.reminders set status = 'failed', checked = true where id = lg.id; end if;
  end loop;
  for r in select * from public.reminders where status = 'approved' order by id limit 20 loop
    select u.email into addr from auth.users u where u.id = r.user_id and u.email_confirmed_at is not null;
    if addr is null
       or (r.kind = 'signup' and exists (select 1 from public.profiles p where p.user_id = r.user_id))
       or (r.kind = 'skills' and coalesce((select public._profile_ready(c.data) from public.profiles p join public.consultants c on c.id = p.entity_id where p.user_id = r.user_id), true)) then
      update public.reminders set status = 'done', decided_ts = coalesce(decided_ts, now_ms) where id = r.id; continue; end if;
    if public._reminder_opted_out(r.user_id) then update public.reminders set status = 'skipped', decided_ts = now_ms where id = r.id; continue; end if;
    tk := case when r.kind = 'skills' then 'skills' else r.role end || r.step::text;
    select * into tx from public.reminder_texts where key = tk;
    if tx.key is null then select * into tx from public.reminder_texts where key = 'any' || r.step::text; end if;
    if tx.key is null then continue; end if;
    link := site || case when r.kind = 'skills' then '#/c/dashboard' else case r.role when 'consultant' then '#/onboard' when 'employer' then '#/onboard-e' else '' end end;
    tok := (public._email_prefs(r.user_id)).token;
    unsub := site || '#/unsubscribe?t=' || tok || '&k=all';
    html := public._mail_reminder(tx.body, link,
      case when r.kind = 'skills' then 'Add my SAP skills' when r.role = 'employer' then 'Finish my company profile' else 'Finish my profile' end,
      public._email_esc(unsub));
    begin
      execute 'select net.http_post(url := $1, body := $2, headers := $3)' into rid using
        'https://api.resend.com/emails',
        jsonb_build_object('from', 'Arnour <notifications@arnour.com>', 'to', jsonb_build_array(addr), 'subject', tx.subject, 'html', html,
                           'headers', jsonb_build_object('List-Unsubscribe', '<' || unsub || '>')),
        jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json');
      update public.reminders set status = 'sent', sent_ts = now_ms, request = rid, checked = false where id = r.id;
      n := n + 1;
    exception when others then
      update public.reminders set tries = tries + 1, status = case when tries + 1 >= 3 then 'failed' else status end where id = r.id;
    end;
  end loop;
  return n;
end $$;

revoke all on function public.reminders_run() from public, anon, authenticated;

select 'ok' as release62;
