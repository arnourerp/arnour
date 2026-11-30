/* Release 63: saved share links (admin only) */
import {PGlite} from '@electric-sql/pglite';
import fs from 'fs';
const db=new PGlite();
await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users(id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated, public;
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text, owner uuid);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;`);
for(const f of ['001_schema','002_seed_samples','003_community','004_seed_community','005_admin']) await db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/'+f+'.sql','utf8'));
const REL=fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/043_share_links.sql','utf8');
await db.exec(REL); await db.exec(REL);
const U={a:'99999999-9999-9999-9999-999999999999',u:'11111111-1111-1111-1111-111111111111'};
await db.query(`insert into auth.users(id,email) values ($1,'boss@arnour.test'),($2,'u@x.com')`,[U.a,U.u]);
await db.query(`insert into admin_emails(email) values ('boss@arnour.test')`);
async function as(who,sql,params){ await db.exec(`reset role; select set_config('request.jwt.claim.sub','${who?U[who]:''}',false); set role ${who?'authenticated':'anon'};`);
  try{ const r=await db.query(sql,params); await db.exec('reset role'); return r.rows;}catch(e){await db.exec('reset role'); return {err:e.message};} }
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,JSON.stringify(x).slice(0,400));} else console.log('ok  ',n); };
const L='https://arnour.com/?utm_source=facebook&utm_medium=page&utm_campaign=profile-button';
let r=await as('a',`select admin_share_links() x`); t('empty list at first',Array.isArray(r[0].x)&&r[0].x.length===0,r);
r=await as('a',`select admin_share_link_save($1,$2) x`,['Home · Facebook page',L]); t('admin saves a link',r[0]&&r[0].x.url===L,r);
r=await as('a',`select admin_share_links() x`); t('it is listed',r[0].x.length===1&&r[0].x[0].name==='Home · Facebook page',r);
for(const bad of ['http://arnour.com/','https://evil.com/?x=https://arnour.com/','https://arnour.com.evil.com/','javascript:alert(1)','https://arnour.com/ a']){ r=await as('a',`select admin_share_link_save('x',$1) x`,[bad]); t('refuses '+bad,!!r.err,r); }
r=await as('a',`select admin_share_link_save('  ',$1) x`,[L]); t('refuses an empty name',!!r.err,r);
for(const who of ['u',null]){ for(const q of [`select admin_share_links() x`,`select admin_share_link_save('x','${L}') x`,`select admin_share_link_delete('1') x`]){ r=await as(who,q); t('closed to '+(who||'visitor')+': '+q.slice(7,30),!!r.err,r); } }
r=await as('u',`select count(*)::int n from share_links`); t('table itself is closed',!!r.err||r[0].n===0,r);
r=await as('a',`select admin_share_link_delete('abc') x`); t('refuses a bad id',!!r.err,r);
const id=(await as('a',`select admin_share_links() x`))[0].x[0].id;
r=await as('a',`select admin_share_link_delete($1) x`,[String(id)]); t('admin deletes',r[0]&&r[0].x.ok===true,r);
r=await as('a',`select admin_share_links() x`); t('gone',r[0].x.length===0,r);
console.log(fails?'FAILED':'ALL OK'); process.exit(fails?1:0);
