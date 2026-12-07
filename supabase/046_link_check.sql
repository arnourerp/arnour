-- Release 66: automatic daily link check for imported roles.
-- Every day a Netlify function (job-link-check.js) opens the apply link of each imported ("external") role and asks the career site: is this role still there?
--   * a role that is gone on TWO checks in a row, on different days, is closed (applicants get the usual closing notice, nothing is deleted);
--   * a role closed by this check (or by the "Close roles that left the career site" box) that comes back on the career site is opened again;
--   * roles closed by hand in Admin > Roles are never opened again by the check; roles past their 60 days stay hidden either way.
-- Safety: only a clear signal counts as "gone" (a page error, a blocked request or a strange answer is "unknown" and changes nothing);
-- at most 12 roles are closed per 24 hours by the check; every close and reopen is listed in Admin > Import jobs > "Link check".
-- Uses the same secret as the Job feed daily check (Netlify FEED_WORKER_SECRET), so there is nothing new to set up.
-- Changes: two new tables (no one can read them directly), three new functions, and admin_close_by_links also marks what it closes as "may be reopened".
-- Safe to run twice.

create table if not exists public.job_link_state (
  job_id       text primary key references public.jobs(id) on delete cascade,
  host         text,
  checked_at   timestamptz,
  result       text check (result in ('live', 'gone', 'unknown')),
  misses       int not null default 0,
  last_miss_at timestamptz,
  http         text,
  note         text,
  reopen_ok    boolean not null default false
);
create table if not exists public.job_link_events (
  id     bigserial primary key,
  ts     timestamptz not null default now(),
  kind   text not null check (kind in ('closed', 'reopened')),
  job_id text,
  title  text,
  host   text
);
alter table public.job_link_state  enable row level security;
alter table public.job_link_events enable row level security;
revoke all on public.job_link_state, public.job_link_events from public, anon, authenticated;
revoke all on sequence public.job_link_events_id_seq from public, anon, authenticated;

-- a role whose 60 days are over (it stays hidden whatever its status)
create or replace function public._link_expired(p_data jsonb) returns boolean
language sql stable set search_path = public as
$$ select jsonb_typeof(p_data->'expiresTs') = 'number'
          and (p_data->>'expiresTs')::numeric < (extract(epoch from now()) * 1000) $$;
revoke execute on function public._link_expired(jsonb) from public, anon, authenticated;

-- the roles that are due for a check: open imported roles, plus closed ones the check may reopen; not checked in the last 20 hours; the least recently checked first
create or replace function public.linkcheck_due(p_secret text default null, p_limit int default 12) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare cid text := public._board_company();
begin
  perform public._feed_auth(p_secret);
  if cid is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', q.id, 'status', q.status, 'title', q.title, 'url', q.url, 'misses', q.misses) order by q.checked_at nulls first, q.posted_ts desc)
    from (
      select j.id, j.status, j.data->>'title' as title, j.data->>'applyUrl' as url, coalesce(s.misses, 0) as misses, s.checked_at, j.posted_ts
        from public.jobs j left join public.job_link_state s on s.job_id = j.id
       where j.company_id = cid and coalesce((j.data->>'external')::boolean, false) and coalesce(j.data->>'applyUrl', '') <> ''
         and not public._link_expired(j.data)
         and ((j.status = 'open') or (j.status = 'closed' and coalesce(s.reopen_ok, false)))
         and (s.checked_at is null or s.checked_at < now() - interval '20 hours')
       order by s.checked_at nulls first, j.posted_ts desc
       limit least(greatest(coalesce(p_limit, 12), 1), 40)
    ) q
  ), '[]'::jsonb);
end $$;

-- the answers of one run: [{id, result: live|gone|unknown, http, note, host}, ...]. Returns {closed, reopened, held}.
create or replace function public.linkcheck_report(p_secret text default null, p_results jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare
  cid text := public._board_company(); r jsonb; j public.jobs; s public.job_link_state;
  res text; hst text; httpx text; nt text; miss int; lastmiss timestamptz; reopen boolean;
  nclosed int := 0; nreopened int := 0; nheld int := 0; recent int; tt text;
begin
  perform public._feed_auth(p_secret);
  if jsonb_typeof(p_results) is distinct from 'array' then raise exception 'Expected a list'; end if;
  if jsonb_array_length(p_results) > 60 then raise exception 'Too many at once'; end if;
  if cid is null then return jsonb_build_object('closed', 0, 'reopened', 0, 'held', 0); end if;
  for r in select * from jsonb_array_elements(p_results) loop
    select * into j from public.jobs where id = r->>'id' and company_id = cid and coalesce((data->>'external')::boolean, false);
    if j.id is null then continue; end if;
    res := r->>'result';
    if res is null or res not in ('live', 'gone', 'unknown') then res := 'unknown'; end if;
    hst := left(coalesce(r->>'host', ''), 120); httpx := left(coalesce(r->>'http', ''), 40); nt := left(coalesce(r->>'note', ''), 160);
    select * into s from public.job_link_state where job_id = j.id;
    miss := coalesce(s.misses, 0); lastmiss := s.last_miss_at; reopen := coalesce(s.reopen_ok, false);
    tt := left(coalesce(j.data->>'title', ''), 160);

    if res = 'live' then
      miss := 0;
      if j.status = 'closed' and reopen and not public._link_expired(j.data) then
        update public.jobs set status = 'open', updated_at = now() where id = j.id;
        insert into public.job_link_events(kind, job_id, title, host) values ('reopened', j.id, tt, hst);
        nreopened := nreopened + 1; reopen := false;
      end if;
    elsif res = 'gone' and j.status = 'open' then
      if lastmiss is null or lastmiss < now() - interval '12 hours' then miss := miss + 1; lastmiss := now(); end if;
      if miss >= 2 then
        select count(*) into recent from public.job_link_events where kind = 'closed' and ts > now() - interval '24 hours';
        if recent >= 12 then
          nheld := nheld + 1; nt := left('held: 12 closes in 24 hours already', 160);
        else
          update public.jobs set status = 'closed', updated_at = now() where id = j.id;
          insert into public.job_link_events(kind, job_id, title, host) values ('closed', j.id, tt, hst);
          nclosed := nclosed + 1; reopen := true;
        end if;
      end if;
    end if;

    insert into public.job_link_state(job_id, host, checked_at, result, misses, last_miss_at, http, note, reopen_ok)
    values (j.id, hst, now(), res, miss, lastmiss, httpx, nt, reopen)
    on conflict (job_id) do update set host = excluded.host, checked_at = excluded.checked_at, result = excluded.result, misses = excluded.misses,
      last_miss_at = excluded.last_miss_at, http = excluded.http, note = excluded.note, reopen_ok = excluded.reopen_ok;
  end loop;
  if nclosed + nreopened > 0 then
    insert into public.admin_log(admin, action, target, detail) values ('link check', 'link check', cid, nclosed || ' closed, ' || nreopened || ' reopened');
  end if;
  delete from public.job_link_events where ts < now() - interval '120 days';
  return jsonb_build_object('closed', nclosed, 'reopened', nreopened, 'held', nheld);
end $$;

-- Admin > Import jobs > Link check: what the daily check sees
create or replace function public.admin_linkcheck() returns jsonb
language plpgsql stable security definer set search_path = public as
$$
declare cid text := public._board_company(); out jsonb;
begin
  perform public._require_admin();
  if cid is null then return jsonb_build_object('total', 0); end if;
  with o as (
    select j.id, j.data->>'title' as title,
           split_part(regexp_replace(lower(coalesce(j.data->>'applyUrl', '')), '^https?://', ''), '/', 1) as host,
           s.result, s.misses, s.checked_at, s.note, s.http
      from public.jobs j left join public.job_link_state s on s.job_id = j.id
     where j.company_id = cid and j.status = 'open' and coalesce((j.data->>'external')::boolean, false) and not public._link_expired(j.data)
  )
  select jsonb_build_object(
    'total', (select count(*) from o),
    'live', (select count(*) from o where result = 'live'),
    'unknown', (select count(*) from o where result = 'unknown'),
    'never', (select count(*) from o where result is null),
    'waiting', (select count(*) from o where result = 'gone' and misses >= 1),
    'lastCheckedAt', (select max(checked_at) from public.job_link_state),
    'closedToday', (select count(*) from public.job_link_events where kind = 'closed' and ts > now() - interval '24 hours'),
    'waitingList', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'host', host, 'misses', misses) order by title) from o where result = 'gone' and misses >= 1), '[]'::jsonb),
    'cantCheck', coalesce((select jsonb_agg(jsonb_build_object('host', host, 'n', n, 'note', note) order by n desc, host)
                             from (select host, count(*) as n, (array_agg(coalesce(nullif(note, ''), nullif(http, '')) order by checked_at desc))[1] as note
                                     from o where result = 'unknown' group by host) h), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('ts', e.ts, 'kind', e.kind, 'title', e.title, 'host', e.host, 'id', e.job_id) order by e.ts desc)
                          from (select * from public.job_link_events order by ts desc limit 40) e), '[]'::jsonb)
  ) into out;
  return out;
end $$;

-- the "Close roles that left the career site" box (release 60) also marks what it closes as "may be reopened by the link check"
create or replace function public.admin_close_by_links(p_urls jsonb) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare cid text := public._board_company(); n int := 0; titles jsonb := '[]'::jsonb; r record;
begin
  perform public._require_admin();
  if jsonb_typeof(p_urls) is distinct from 'array' then raise exception 'Expected a list of links'; end if;
  if jsonb_array_length(p_urls) > 200 then raise exception 'Too many links at once'; end if;
  if cid is null then return jsonb_build_object('closed', 0, 'titles', titles); end if;
  for r in
    with u as (select distinct regexp_replace(lower(btrim(x)), '(/|#.*)$', '') as n from jsonb_array_elements_text(p_urls) x)
    select j.id, j.data->>'title' as title from public.jobs j join u on regexp_replace(lower(coalesce(j.data->>'applyUrl','')), '(/|#.*)$', '') = u.n
    where j.company_id = cid and j.status = 'open' and coalesce((j.data->>'external')::boolean, false)
  loop
    update public.jobs set status = 'closed', updated_at = now() where id = r.id;
    insert into public.job_link_state(job_id, reopen_ok) values (r.id, true) on conflict (job_id) do update set reopen_ok = true, misses = 0, last_miss_at = null;
    n := n + 1; titles := titles || to_jsonb(coalesce(r.title, ''));
  end loop;
  perform public._audit('close imported roles', cid, n || ' closed from a list of apply links');
  return jsonb_build_object('closed', n, 'titles', titles);
end $$;

revoke execute on function public.linkcheck_due(text, int), public.linkcheck_report(text, jsonb) from public;
grant execute on function public.linkcheck_due(text, int), public.linkcheck_report(text, jsonb) to anon, authenticated;
revoke execute on function public.admin_linkcheck() from public, anon;
grant execute on function public.admin_linkcheck() to authenticated;
revoke execute on function public.admin_close_by_links(jsonb) from public, anon;
grant execute on function public.admin_close_by_links(jsonb) to authenticated;

select 'ok' as release66;
