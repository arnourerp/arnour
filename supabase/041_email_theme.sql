-- =====================================================================
-- 041 · E-mails in Navy + Gold, STEP 1 of 2 (test only)
-- Adds the new design under new names and updates the "send me a test"
-- function. The e-mails people get do NOT change until 042 is run.
--   select public.email_test('your sign-in email');
-- The logo pictures must be on arnour.com (publish) before the test.
-- Needs 038 (email design) and 025/036 (reminders). Safe to run again.
-- =====================================================================

-- the button (navy; white on the dark block)
create or replace function public._mail_btn(p_label text, p_url text, p_bg text default '#16336B', p_fg text default '#FFFFFF') returns text
language sql immutable as
$$ select '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="' || p_bg || '" style="background:' || p_bg || ';border-radius:8px">' ||
     '<a href="' || p_url || '" style="display:inline-block;padding:13px 22px;font-size:14px;font-weight:700;color:' || p_fg || ';text-decoration:none;font-family:Inter,Segoe UI,Arial,sans-serif">' ||
     public._email_esc(p_label) || '</a></td></tr></table>' $$;

-- the logo as a picture from the site (e-mail apps do not show SVG). Blocked pictures show the word "Arnour".
create or replace function public._mail_logo(p_white boolean default false) returns text
language sql immutable as
$$ select '<img src="https://arnour.com/assets/mail-logo' || case when p_white then '-white' else '' end || '.png" width="110" height="34" alt="Arnour" style="display:block;border:0;width:110px;height:34px;font-size:22px;font-weight:700;color:' ||
     case when p_white then '#FFFFFF' else '#16336B' end || '">' $$;

-- one block: white (page cards) or navy (the dark role block). p_edge = the blue left edge of a notice
create or replace function public._mail_card(p_inner text, p_bg text default '#FFFFFF', p_pad text default '20px', p_gap int default 12, p_radius int default 12, p_edge boolean default false) returns text
language sql immutable as
$$ select '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ' || p_gap || 'px"><tr><td bgcolor="' || p_bg || '" style="background:' || p_bg ||
     ';border-radius:' || p_radius || 'px;padding:' || p_pad || ';' || case when p_bg = '#FFFFFF' then 'border:1px solid #E2E7F0;' else '' end || case when p_edge then 'border-left:3px solid #2450B2;' else '' end || '">' || p_inner || '</td></tr></table>' $$;

-- the page around every email: hidden preview line, 600px column
create or replace function public._mail_shell(p_preview text, p_body text) returns text
language sql immutable as
$$ select '<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">' || public._email_esc(p_preview) || repeat('&#847;&zwnj;&nbsp;', 60) || '</div>' ||
     '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F6F7FB" style="background:#F6F7FB"><tr><td align="center" style="padding:20px 12px">' ||
     '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0F1E3D;text-align:left"><tr><td>' ||
     p_body || '</td></tr></table></td></tr></table>' $$;

create or replace function public._mail_chips(p_skills jsonb, p_bg text, p_fg text, p_line text) returns text
language sql immutable as
$$ select coalesce(string_agg('<span style="display:inline-block;background:' || p_bg || ';color:' || p_fg || ';border:1px solid ' || p_line || ';font-size:12px;font-weight:600;line-height:1.4;padding:4px 10px;border-radius:6px;margin:0 6px 6px 0">' ||
            public._email_esc(case when n = 5 and jsonb_array_length(p_skills) > 5 then '+' || (jsonb_array_length(p_skills) - 4) || ' more' else v end) || '</span>', '' order by n), '')
     from jsonb_array_elements_text(p_skills) with ordinality x(v, n) where n <= 5 $$;

-- the navy block for the best role
create or replace function public._mail_hero(p jsonb, p_url text, p_logo boolean) returns text
language plpgsql stable security definer set search_path = public as
$$
declare h text := ''; facts text := ''; f record; w int; inv boolean := p ? 'invite_by';
  show_score boolean := p->>'score' is not null and (not (p ? 'invite_by') or (p->>'score')::int >= 50);  -- an invitation never leads with a weak score
begin
  if p_logo then h := public._mail_logo(true) || '<div style="height:20px;line-height:20px">&nbsp;</div>'; end if;
  h := h || '<div style="font-size:12px;font-weight:700;letter-spacing:1px;color:#EDBE55;margin:0 0 10px">' || case when inv then 'YOU&#39;RE INVITED' else 'YOUR TOP MATCH' end || '</div>' ||
    case when inv then
      '<div style="font-size:16px;font-weight:700;line-height:1.45;color:#FFFFFF;margin:0 0 6px">' || public._email_esc(p->>'invite_by') || ' invited you to apply</div>' ||
      '<div style="font-size:12px;color:#CBD5E1;margin:0 0 16px">Role posted ' || public._email_esc(p->>'posted') || '</div>'
    else
      '<div style="margin:0 0 14px"><span style="display:inline-block;border:1px solid #9DB5E8;color:#FFFFFF;font-size:11px;font-weight:700;padding:3px 8px;border-radius:6px">' ||
        case when (p->>'is_new')::boolean then 'NEW ROLE' else 'NEW MATCH' end || '</span>' ||
        '<span style="font-size:12px;color:#CBD5E1;padding-left:8px">Posted ' || public._email_esc(p->>'posted') || '</span></div>'
    end ||
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' ||
    case when show_score then
      '<td width="96" valign="middle" style="width:96px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="72" height="72" align="center" valign="middle" style="width:72px;height:72px;border:5px solid #9DB5E8;border-radius:50px;color:#FFFFFF">' ||
      '<div style="font-size:22px;font-weight:800;line-height:1.1">' || (p->>'score') || '%</div><div style="font-size:11px;color:#CBD5E1">match</div></td></tr></table></td>' else '' end ||
    '<td valign="middle"><a href="' || p_url || '" style="font-family:''Plus Jakarta Sans'',Inter,Segoe UI,Arial,sans-serif;font-size:20px;font-weight:700;line-height:1.3;color:#FFFFFF;text-decoration:none">' || public._email_esc(p->>'title') || '</a>' ||
    case when p->>'employer' <> '' and not inv then '<div style="font-size:15px;font-weight:600;color:#CBD5E1;padding-top:6px">' || public._email_esc(p->>'employer') || '</div>' else '' end ||
    '</td></tr></table>';
  w := (select count(*) from (values (p->>'loc'), (p->>'type'), (p->>'exp')) v(x) where x <> '');
  for f in select * from (values (1, 'Location', p->>'loc'), (2, 'Type', p->>'type'), (3, 'Experience', p->>'exp')) v(n, k, x) where x <> '' order by n loop
    facts := facts || '<td width="' || (100 / greatest(w, 1)) || '%" valign="top" style="padding:0 3px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#1A2C55" style="background:#1A2C55;border-radius:10px;padding:10px 7px">' ||
      '<div style="font-size:11px;color:#B8C4DD">' || f.k || '</div><div style="font-size:13px;font-weight:700;color:#FFFFFF;line-height:1.4;padding-top:3px">' || public._email_esc(f.x) || '</div></td></tr></table></td>';
  end loop;
  if facts <> '' then h := h || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0"><tr>' || facts || '</tr></table>'; end if;
  if p->>'langs' <> '' then h := h || '<div style="font-size:12px;color:#CBD5E1;padding-top:10px">Languages: ' || public._email_esc(p->>'langs') || '</div>'; end if;
  h := h || '<div style="padding:14px 0 8px">' || public._mail_chips(p->'skills', '#16284D', '#FFFFFF', '#34476E') || '</div>' || public._mail_btn(case when inv then 'View role and apply' else 'View this role' end, p_url, '#FFFFFF', '#16336B');
  return public._mail_card(h, '#0F1E3D', '24px', 12, 18);
end $$;

-- the compact line for the other roles
create or replace function public._mail_row(p jsonb, p_url text) returns text
language sql stable security definer set search_path = public as
$$ select public._mail_card(
     '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' ||
     case when p->>'score' is not null then '<td width="66" valign="top" style="width:66px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="54" height="54" align="center" valign="middle" bgcolor="#EAF0FB" style="width:54px;height:54px;background:#EAF0FB;border-radius:10px;color:#1F4597;font-size:16px;font-weight:800">' || (p->>'score') || '%</td></tr></table></td>' else '' end ||
     '<td valign="top"><a href="' || p_url || '" style="font-size:15px;font-weight:700;line-height:1.35;color:#0F1E3D;text-decoration:none">' || public._email_esc(p->>'title') || '</a>' ||
     '<div style="font-size:13px;line-height:1.5;color:#526175;padding-top:3px">' || public._email_esc(concat_ws(' · ', nullif(p->>'employer', ''), nullif(p->>'loc', ''), nullif(p->>'exp', ''))) || '</div>' ||
     '<div style="font-size:12px;color:#526175;padding-top:6px">' || case when (p->>'is_new')::boolean then '<span style="display:inline-block;background:#F7E8C2;color:#0F1E3D;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;margin-right:6px">NEW</span>' else '' end ||
     'Posted ' || public._email_esc(p->>'posted') || ' &nbsp; <a href="' || p_url || '" style="color:#16336B;font-weight:700;text-decoration:none;white-space:nowrap">View role →</a></div></td></tr></table>',
     '#FFFFFF', '16px', 10) $$;

-- one email from a person's due items (same rules and wording as 038)
create or replace function public._mail_render(p_user uuid, p_items jsonb, p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare
  site text := 'https://arnour.com/'; tag text := '?utm_source=email&amp;utm_medium=notification';
  it jsonb; ent text; jid text; info jsonb; jobs jsonb := '[]'::jsonb; seen text[] := '{}'; kinds text[] := '{}';
  rows text := ''; n_other int := 0; n_jobs int := 0; first_text text; first_link text; first_kind text;
  top jsonb; r record; body text; invites jsonb := '[]'::jsonb; n_rows int := 0; row_link text; row_kind text; subj text; preview text; footer text;
begin
  select pr.entity_id into ent from public.profiles pr where pr.user_id = p_user;
  for it in select x from jsonb_array_elements(p_items) x loop
    if not (it->>'kind' = any(kinds)) then kinds := kinds || (it->>'kind'); end if;
    jid := substring(it->>'link' from '^#/job/([A-Za-z0-9_-]+)$');
    if it->>'kind' = 'matches' and jid is not null then
      if jid = any(seen) then continue; end if;
      seen := seen || jid;
      info := public._email_job(ent, jid);
      if info is not null then jobs := jobs || jsonb_build_array(info); end if;
    else
      n_other := n_other + 1;
      if n_other = 1 then first_text := it->>'text'; first_link := coalesce(it->>'link', ''); first_kind := it->>'kind'; end if;
      -- an invitation to a role that is still open gets the role block (at most 3; the rest stay as lines)
      info := null;
      if it->>'kind' = 'invites' and it->>'text' like '%invited you to apply%' and jid is not null and jsonb_array_length(invites) < 3 and not (jid = any(seen)) then
        info := public._email_job(ent, jid);
      end if;
      if info is not null then
        seen := seen || jid;   -- the same role is not repeated as a match further down
        invites := invites || jsonb_build_array(info || jsonb_build_object('invite_by', coalesce(nullif(it->>'by', ''), nullif(info->>'employer', ''), 'A company')));
        continue;
      end if;
      n_rows := n_rows + 1;
      if n_rows = 1 then row_link := coalesce(it->>'link', ''); row_kind := it->>'kind'; end if;
      rows := rows || '<tr><td style="padding:12px 0;' || case when n_rows > 1 then 'border-top:1px solid #E2E7F0;' else '' end || 'font-size:14px;line-height:1.5;color:#0F1E3D">' ||
        case when it->>'kind' = 'announcements' then '<b>' || public._email_esc(split_part(it->>'text', E'\n', 1)) || '</b><br>' || public._email_esc(substr(it->>'text', length(split_part(it->>'text', E'\n', 1)) + 2))
             else public._email_esc(it->>'text') end ||
        case when coalesce(it->>'link', '') <> '' then ' <a href="' || site || tag || public._email_esc(it->>'link') || '" style="color:#16336B;font-weight:700;text-decoration:none;white-space:nowrap">Open →</a>' else '' end || '</td></tr>';
    end if;
  end loop;
  n_jobs := jsonb_array_length(jobs);
  if n_jobs = 0 and n_other = 0 then return null; end if;

  footer := '<div style="font-size:12px;line-height:1.7;color:#526175;padding:12px 4px">You get these emails because you have an Arnour account.<br>' ||
    '<a href="' || site || '#/account" style="color:#526175">Manage email settings</a> · ' ||
    case when array_length(kinds, 1) = 1 then '<a href="' || site || '#/unsubscribe?t=' || p_token || '&amp;k=' || kinds[1] || '" style="color:#526175">Unsubscribe from these emails</a> · ' else '' end ||
    '<a href="' || site || '#/unsubscribe?t=' || p_token || '&amp;k=all" style="color:#526175">Unsubscribe from all</a></div>';

  body := '';
  -- the white header, unless a dark block carries the logo itself
  if n_rows > 0 then body := public._mail_card(public._mail_logo(), '#FFFFFF', '16px 20px'); end if;
  for r in select x, o from jsonb_array_elements(invites) with ordinality z(x, o) order by o loop
    body := body || public._mail_hero(r.x, site || tag || '#/job/' || (r.x->>'id'), n_rows = 0 and r.o = 1);
  end loop;
  if n_rows > 0 then
    body := body ||
      public._mail_card('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' || rows || '</table>' ||
        '<div style="padding-top:14px">' || public._mail_btn(
          case when n_rows = 1 and row_kind = 'messages' then 'Open chat' else 'Open Arnour' end,
          site || tag || case when n_rows = 1 and row_link <> '' then public._email_esc(row_link) else '' end) || '</div>', '#FFFFFF', '10px 20px 20px', 12, 12, true);
  end if;

  if n_jobs > 0 then
    n_jobs := 0;
    for r in select x from jsonb_array_elements(jobs) x order by (x->>'score')::int desc nulls last, (x->>'posted_ts')::bigint desc loop
      n_jobs := n_jobs + 1;
      if n_jobs = 1 then
        top := r.x;
        body := body || public._mail_hero(top, site || tag || '#/job/' || (top->>'id'), n_other = 0);
        if jsonb_array_length(jobs) > 1 then body := body || '<div style="font-family:''Plus Jakarta Sans'',Inter,Segoe UI,Arial,sans-serif;font-size:17px;font-weight:700;padding:6px 4px 10px">Also matching you<div style="width:28px;height:2px;background:#D4B36A;font-size:0;line-height:2px;margin-top:6px">&nbsp;</div></div>'; end if;
      elsif n_jobs <= 5 then
        body := body || public._mail_row(r.x, site || tag || '#/job/' || (r.x->>'id'));
      end if;
    end loop;
    if n_jobs > 5 then body := body || '<div style="font-size:14px;color:#526175;padding:2px 4px 10px">+' || (n_jobs - 5) || ' more matching role' || case when n_jobs - 5 > 1 then 's' else '' end || '</div>'; end if;
    body := body || '<div style="padding:4px 0">' || public._mail_btn('See all matching roles', site || tag || '#/c/jobs') || '</div>';
  end if;

  if n_jobs > 0 and n_other = 0 then
    subj := case when (top->>'is_new')::boolean then 'New role' else 'New match' end ||
      coalesce(', ' || (top->>'score') || '% match', '') || ': ' || public._email_short_title(top->>'title');
    preview := concat_ws(' · ', 'Posted ' || (top->>'posted'), nullif(top->>'type', ''), nullif(top->>'exp', ''),
      nullif((select string_agg(v, ', ') from jsonb_array_elements_text(top->'skills') v), ''));
  elsif n_other + n_jobs = 1 then
    subj := left(split_part(first_text, E'\n', 1), 120); preview := first_text;
    -- an invitation: the job title in the subject is shortened like the match subject
    if position(' invited you to apply for "' in first_text) > 0 then
      subj := split_part(first_text, ' invited you to apply for "', 1) || ' invited you to apply for "' ||
        public._email_short_title(regexp_replace(substr(first_text, position(' invited you to apply for "' in first_text) + length(' invited you to apply for "')), '"\s*$', '')) || '"';
      if jsonb_array_length(invites) = 1 then   -- the inbox preview shows details, not the long title again
        preview := concat_ws(' · ', 'Posted ' || (invites->0->>'posted'), nullif(invites->0->>'type', ''), nullif(invites->0->>'exp', ''),
          nullif((select string_agg(v, ', ') from jsonb_array_elements_text(invites->0->'skills') v), ''));
      end if;
    end if;
  else
    subj := 'You have ' || (n_other + n_jobs) || ' updates on Arnour'; preview := first_text;
  end if;

  return jsonb_build_object('subject', subj, 'html', public._mail_shell(preview, body || footer));
end $$;

-- the "finish your profile" reminder: same wording as before (Admin > Reminders > The wording), new design
create or replace function public._mail_reminder(p_body text, p_link text, p_label text, p_unsub text) returns text
language plpgsql immutable as
$$
declare paras text; first text;
begin
  select string_agg('<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#334155">' || replace(public._email_esc(p), E'\n', '<br>') || '</p>', '' order by n),
         (array_agg(p order by n))[1]
    into paras, first
    from unnest(regexp_split_to_array(replace(coalesce(p_body, ''), E'\r', ''), E'\n\n+')) with ordinality u(p, n) where btrim(p) <> '';
  return public._mail_shell(coalesce(first, ''),
    public._mail_card(public._mail_logo(), '#FFFFFF', '16px 20px') ||
    public._mail_card(coalesce(paras, '') || '<div style="padding:8px 0 4px">' || public._mail_btn(p_label, p_link) || '</div>', '#FFFFFF', '20px') ||
    '<div style="font-size:12px;line-height:1.7;color:#526175;padding:12px 4px">You get this email because you created an Arnour account. <a href="' || p_unsub || '" style="color:#526175">Unsubscribe</a></div>');
end $$;

-- send yourself the new design. Goes ONLY to the address of an existing account, run from the SQL editor.
create or replace function public.email_test(p_email text) returns text
language plpgsql security definer set search_path = public, auth as
$$
declare
  inv jsonb; upd jsonb; rem record; mails jsonb := '[]'::jsonb; x jsonb; role text; uid uuid; addr text; ent text; key text; tok uuid; items jsonb; rid bigint; n int := 0; note text := '';
begin
  select u.id, u.email into uid, addr from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if uid is null then return 'No Arnour account signs in with that email. Nothing was sent.'; end if;
  begin execute 'select decrypted_secret from vault.decrypted_secrets where name = ''resend_api_key'' limit 1' into key;
  exception when others then key := null; end;
  if key is null or key = '' then return 'The email key is not set up. Nothing was sent.'; end if;
  tok := (public._email_prefs(uid)).token;
  select pr.entity_id into ent from public.profiles pr where pr.user_id = uid and pr.role = 'consultant';

  -- your latest match alerts, or your best open roles when there are none
  select jsonb_agg(jsonb_build_object('kind', 'matches', 'text', 'New role', 'link', '#/job/' || z.job_id)) into items from (
    select a.job_id from public.match_alerts a join public.jobs j on j.id = a.job_id and j.status = 'open'
     where a.consultant_id = ent order by a.ts desc, a.score desc limit 4) z;
  if items is null then
    select jsonb_agg(jsonb_build_object('kind', 'matches', 'text', 'New role', 'link', '#/job/' || z.job_id)) into items from (
      select s.job_id from public.match_scores s join public.jobs j on j.id = s.job_id and j.status = 'open'
       where s.consultant_id = ent order by s.score desc, j.posted_ts desc limit 4) z;
  end if;
  if items is null then note := ' (no match email: this account is not a professional with matching roles)'; end if;

  -- a sample invitation, for your best open role (no company really invited you)
  select jsonb_build_array(jsonb_build_object('kind', 'invites', 'by', 'Example company',
           'text', 'Example only: A company invited you to apply for "' || coalesce(j.data->>'title', 'a role') || '"', 'link', '#/job/' || j.id)) into inv
    from public.match_scores s join public.jobs j on j.id = s.job_id and j.status = 'open'
   where s.consultant_id = ent and not exists (select 1 from public.applications a where a.job_id = j.id and a.consultant_id = ent)
   order by s.score desc, j.posted_ts desc limit 1;
  inv := coalesce(inv, '[{"kind":"invites","text":"Example only: A company invited you to apply for \"SAP FI Consultant\"","link":"#/c/applied"}]'::jsonb);

  upd := '[{"kind":"messages","text":"Example only: Example company sent you a message","link":"#/account"},
           {"kind":"applicants","text":"Example only: Example company shortlisted you for \"SAP FI Consultant\"","link":"#/account"}]'::jsonb;

  for x in
    select public._mail_render(uid, v.i, tok) from (values (1, items), (2, inv), (3, upd)) v(o, i) where v.i is not null order by v.o
  loop
    if x is null then continue; end if;
    mails := mails || jsonb_build_object('from', 'Arnour <notifications@arnour.com>', 'to', jsonb_build_array(addr), 'subject', '[Test] ' || (x->>'subject'), 'html', x->>'html');
  end loop;

  -- the reminder, with the wording stored for your kind of account
  select pr.role into role from public.profiles pr where pr.user_id = uid;
  select t.subject, t.body into rem from public.reminder_texts t where t.key = coalesce(role, 'consultant') || '1' or t.key = 'any1'
   order by t.key = 'any1' limit 1;
  if rem.subject is not null then
    mails := mails || jsonb_build_object('from', 'Arnour <notifications@arnour.com>', 'to', jsonb_build_array(addr), 'subject', '[Test] ' || rem.subject,
      'html', public._mail_reminder(rem.body, 'https://arnour.com/', case when role = 'employer' then 'Finish my company profile' else 'Finish my profile' end,
                                    'https://arnour.com/#/unsubscribe?t=' || tok || '&amp;k=all'));
  end if;

  -- one request for all of them, so the mail service does not refuse a burst
  n := jsonb_array_length(mails);
  execute 'select net.http_post(url := $1, body := $2, headers := $3)' into rid using
    'https://api.resend.com/emails/batch', mails,
    jsonb_build_object('Authorization', 'Bearer ' || key, 'Content-Type', 'application/json');
  return 'Sent ' || n || ' test email(s) to ' || addr || note;
end $$;

revoke all on function public._mail_btn(text, text, text, text), public._mail_logo(boolean), public._mail_card(text, text, text, int, int, boolean), public._mail_shell(text, text),
  public._mail_chips(jsonb, text, text, text), public._mail_hero(jsonb, text, boolean), public._mail_row(jsonb, text), public._mail_render(uuid, jsonb, uuid),
  public._mail_reminder(text, text, text, text), public.email_test(text)
  from public, anon, authenticated;

select 'ok' as release61;
