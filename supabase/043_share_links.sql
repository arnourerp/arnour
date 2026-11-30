-- Release 63: Admin > Traffic > "Share links": links you made and want to keep (Copy any time).
-- One closed table; only the three admin functions below reach it. Safe to run twice.

create table if not exists public.share_links (
  id bigserial primary key,
  name text not null check (char_length(name) between 1 and 120),
  url text not null check (char_length(url) between 10 and 600),
  created_ts timestamptz not null default now()
);
alter table public.share_links enable row level security;
revoke all on table public.share_links from public, anon, authenticated;
revoke all on sequence public.share_links_id_seq from public, anon, authenticated;

create or replace function public.admin_share_links() returns jsonb
language plpgsql stable security definer set search_path = public as
$$
begin
  perform public._require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'url', s.url, 'ts', s.created_ts) order by s.id desc)
                   from (select * from public.share_links order by id desc limit 200) s), '[]'::jsonb);
end $$;

create or replace function public.admin_share_link_save(p_name text, p_url text) returns jsonb
language plpgsql security definer set search_path = public as
$$
declare n text := btrim(coalesce(p_name, '')); u text := btrim(coalesce(p_url, '')); r public.share_links;
begin
  perform public._require_admin();
  if n = '' or char_length(n) > 120 then raise exception 'Give the link a short name'; end if;
  if u !~ '^https://arnour\.com([/?#]|$)' or char_length(u) > 600 or u ~ '\s' then raise exception 'Only arnour.com links can be saved'; end if;
  if (select count(*) from public.share_links) >= 200 then raise exception 'Too many saved links (200). Delete some first'; end if;
  insert into public.share_links(name, url) values (n, u) returning * into r;
  return jsonb_build_object('id', r.id, 'name', r.name, 'url', r.url, 'ts', r.created_ts);
end $$;

create or replace function public.admin_share_link_delete(p_lid text) returns jsonb
language plpgsql security definer set search_path = public as
$$
begin
  perform public._require_admin();
  if p_lid !~ '^\d{1,12}$' then raise exception 'Unknown link'; end if;
  delete from public.share_links where id = p_lid::bigint;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.admin_share_links() from public, anon;
revoke all on function public.admin_share_link_save(text, text) from public, anon;
revoke all on function public.admin_share_link_delete(text) from public, anon;
grant execute on function public.admin_share_links() to authenticated;
grant execute on function public.admin_share_link_save(text, text) to authenticated;
grant execute on function public.admin_share_link_delete(text) to authenticated;

select 'ok' as release63;
