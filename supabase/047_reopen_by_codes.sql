-- Release 67: find jobs by their job code, and reopen many closed jobs in one step with a fresh 60 days.
-- Admin > Jobs search now also looks inside the apply link, so a code such as R00363424 finds the job.
-- You can paste several codes at once (separated by spaces, commas or new lines).
-- New function admin_reopen_jobs(ids): opens the closed jobs in the list and gives each imported job 60 new days.
-- The "Reopen" button on one job uses the same function, so it also gives 60 new days.
-- Nothing is deleted, no tables change. Safe to run twice.

create or replace function public.admin_jobs(p_q text default '', p_limit int default 60) returns jsonb
language plpgsql stable security definer set search_path = public, auth as
$$
declare
  q text := '%' || lower(coalesce(trim(p_q), '')) || '%';
  codes text[] := coalesce((select array_agg(lower(t)) from regexp_split_to_table(coalesce(p_q, ''), '[\s,;]+') t
                             where length(t) >= 5 and t ~ '[0-9]'), '{}'::text[]);
begin
  perform public._require_admin();
  return coalesce((select jsonb_agg(r order by (r->>'postedTs')::bigint desc) from (
    select jsonb_build_object(
      'id', j.id, 'title', j.data->>'title', 'status', j.status, 'confidential', coalesce(j.confidential, false),
      'company', co.data->>'name', 'companyId', j.company_id, 'email', u.email, 'sample', j.sample, 'postedTs', j.posted_ts,
      'applicants', (select count(*) from public.applications a where a.job_id = j.id),
      'external', coalesce(j.data->>'external' = 'true', false), 'extEmployer', j.data->>'extEmployer', 'expiresTs', j.data->'expiresTs',
      'applyUrl', j.data->>'applyUrl') as r
    from public.jobs j
    left join public.companies co on co.id = j.company_id
    left join auth.users u on u.id = j.owner
    where q = '%%' or lower(coalesce(j.data->>'title','')) like q or lower(coalesce(co.data->>'name','')) like q or lower(coalesce(u.email,'')) like q
       or exists (select 1 from unnest(codes) c where lower(coalesce(j.data->>'applyUrl','')) like '%' || c || '%')
    order by j.posted_ts desc limit greatest(1, least(coalesce(p_limit, 60), 200))
  ) s), '[]'::jsonb);
end $$;
grant execute on function public.admin_jobs(text, int) to authenticated;

-- many jobs: reopens every closed job in the list; returns how many were opened
create or replace function public.admin_reopen_jobs(p_ids text[]) returns int
language plpgsql security definer set search_path = public as
$$
declare n int := 0; r record; new_end bigint := (extract(epoch from now()) * 1000)::bigint + 60::bigint * 86400000;
begin
  perform public._require_admin();
  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then return 0; end if;
  if array_length(p_ids, 1) > 100 then raise exception 'Too many at once (100 at most)'; end if;
  for r in
    update public.jobs j set status = 'open', updated_at = now(),
           data = case when j.data ? 'expiresTs' then j.data || jsonb_build_object('expiresTs', new_end) else j.data end
     where j.id = any(p_ids) and j.status = 'closed'
    returning j.id, j.data->>'title' as title
  loop
    n := n + 1;
    if to_regclass('public.job_link_state') is not null then
      execute 'update public.job_link_state set misses = 0 where job_id = $1' using r.id;
    end if;
    perform public._audit('reopen role', r.id, r.title || ' — reopened in a batch, 60 new days');
  end loop;
  return n;
end $$;
revoke execute on function public.admin_reopen_jobs(text[]) from public, anon;
grant execute on function public.admin_reopen_jobs(text[]) to authenticated;

select 'ok' as release67;
