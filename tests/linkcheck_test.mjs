/* Release 66: the daily link check in the database: who may call it, what is due, two misses in a row close, a clear "live" reopens only what the check (or the Close box) closed,
   roles closed by hand or past their 60 days stay closed, 12 closes per 24 hours at most, nobody can read the tables directly */
import {PGlite} from '@electric-sql/pglite';
import fs from 'fs';
import crypto from 'crypto';
const ROOT=process.env.ARNOUR_ROOT;
const db=new PGlite();
await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users(id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated, public;
create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid default gen_random_uuid() primary key,bucket_id text,name text,owner uuid,metadata jsonb);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;`);
for(const f of ['001_schema','002_seed_samples','003_community','004_seed_community','005_admin','016_jd_import','027_job_drafts','035_job_to_draft','036_job_feed','040_import_check']) await db.exec(fs.readFileSync(ROOT+'/supabase/'+f+'.sql','utf8'));
const REL=fs.readFileSync(ROOT+'/supabase/046_link_check.sql','utf8');
await db.exec(REL); await db.exec(REL);   // safe to run twice
const U={e:'11111111-1111-1111-1111-111111111111',a:'99999999-9999-9999-9999-999999999999',b:'88888888-8888-8888-8888-888888888888'};
await db.query(`insert into auth.users(id,email) values ($1,'e@x.com'),($2,'boss@arnour.test'),($3,'jobs@arnour.com')`,[U.e,U.a,U.b]);
await db.query(`insert into admin_emails(email) values ('boss@arnour.test')`);
async function as(who,sql,params){ await db.exec(`reset role; select set_config('request.jwt.claim.sub','${who?U[who]:''}',false); set role ${who?'authenticated':'anon'};`);
  try{ const r=await db.query(sql,params); await db.exec('reset role'); return r.rows;}catch(e){await db.exec('reset role'); return {err:e.message};} }
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,JSON.stringify(x).slice(0,400));} else console.log('ok  ',n); };
const SECRET='k'.repeat(48), HASH=crypto.createHash('sha256').update(SECRET).digest('hex');
await as('a',`select admin_feed_set_secret($1)`,[HASH]);
await as('b',`select claim_profile('employer',$1::jsonb) x`,[JSON.stringify({name:'Jobs on Arnour',anon:false})]);
const J=(n,o)=>Object.assign({title:'SAP role '+n,extEmployer:'Acme Corp',extSource:'Company career page',applyUrl:'https://careers.acme.com/j/'+n,country:'ae',roleType:'functional',requires:[{productId:'s4',moduleId:'FI'}],description:'x'},o||{});
const N=20; const list=[]; for(let i=1;i<=N;i++) list.push(J(i));
let r=await as('a',`select admin_import_external_jobs($1::jsonb) x`,[JSON.stringify(list)]); t('twenty roles imported',r[0]&&r[0].x.imported===N,r);
const idOf=async(n)=>(await db.query(`select id from jobs where data->>'applyUrl'=$1`,['https://careers.acme.com/j/'+n])).rows[0].id;
const st=async(n)=>(await db.query(`select status, closed_ts from jobs where data->>'applyUrl'=$1`,['https://careers.acme.com/j/'+n])).rows[0];
const ls=async(n)=>(await db.query(`select s.* from job_link_state s join jobs j on j.id=s.job_id where j.data->>'applyUrl'=$1`,['https://careers.acme.com/j/'+n])).rows[0];
const rep=async(n,result,o)=>{ const id=await idOf(n); const q=await as(null,`select linkcheck_report($1,$2::jsonb) x`,[SECRET,JSON.stringify([Object.assign({id,result,http:result==='gone'?'404':'200',note:'',host:'careers.acme.com'},o||{})])]); return q[0]&&q[0].x||q; };
const back=async(n,h)=>db.query(`update job_link_state set checked_at=now()-interval '${h} hours', last_miss_at=case when last_miss_at is null then null else now()-interval '${h} hours' end where job_id=$1`,[await idOf(n)]);

/* ---- who may call ---- */
r=await as(null,`select linkcheck_due(null,5) x`); t('nobody without the secret',r.err&&/not allowed/.test(r.err),r);
r=await as(null,`select linkcheck_due($1,5) x`,['z'.repeat(48)]); t('a wrong secret is refused',r.err&&/not allowed/.test(r.err),r);
r=await as(null,`select linkcheck_report('short','[]'::jsonb) x`); t('a short secret is refused',r.err&&/not allowed/.test(r.err),r);
r=await as('e',`select linkcheck_due(null,5) x`); t('a signed-in non-admin without the secret is refused',r.err&&/not allowed/.test(r.err),r);
r=await as('a',`select linkcheck_due(null,5) x`); t('the admin may look',Array.isArray(r[0].x)&&r[0].x.length===5,r);
r=await as('e',`select * from job_link_state`); t('nobody can read the state table directly',r.err&&/permission denied/.test(r.err),r);
r=await as('e',`select * from job_link_events`); t('nobody can read the events table directly',r.err&&/permission denied/.test(r.err),r);
r=await as('e',`select admin_linkcheck() x`); t('Admin screen data is for admins only',r.err&&/not allowed/.test(r.err),r);

/* ---- what is due ---- */
await db.query(`update jobs set data=jsonb_set(data,'{expiresTs}','1000') where id=$1`,[await idOf(20)]);   // role 20 is past its 60 days
r=await as(null,`select linkcheck_due($1,40) x`,[SECRET]); const due=r[0].x;
t('every open imported role that is not expired is due (19), the expired one is not',due.length===19&&!due.some(d=>/\/j\/20$/.test(d.url)),due.length);
t('a due entry has id, link, title, status',due[0].id&&/^https:/.test(due[0].url)&&due[0].title&&due[0].status==='open',due[0]);
r=await as(null,`select linkcheck_due($1,3) x`,[SECRET]); t('the limit is respected',r[0].x.length===3,r[0].x.length);

/* ---- gone: two checks in a row, on different days ---- */
let o=await rep(1,'gone'); let s=await ls(1);
t('gone once: still open, one miss noted',(await st(1)).status==='open'&&s.misses===1&&s.result==='gone'&&o.closed===0,[s,o]);
o=await rep(1,'gone'); s=await ls(1);
t('gone again the same day: still one miss, still open',(await st(1)).status==='open'&&s.misses===1&&o.closed===0,[s,o]);
await back(1,13); o=await rep(1,'gone'); s=await ls(1);
t('gone on a later day: closed, the closing time is set',o.closed===1&&(await st(1)).status==='closed'&&(await st(1)).closed_ts!=null&&s.misses===2&&s.reopen_ok===true,[o,s]);
r=await db.query(`select kind,title,host from job_link_events`); t('the close is listed',r.rows.length===1&&r.rows[0].kind==='closed'&&r.rows[0].host==='careers.acme.com',r.rows);
r=await db.query(`select admin,action,detail from admin_log where admin='link check'`); t('and written in the admin log',r.rows.length===1&&/1 closed, 0 reopened/.test(r.rows[0].detail),r.rows);

/* ---- unknown never changes anything, live resets the miss ---- */
await rep(2,'gone'); o=await rep(2,'unknown',{http:'403',note:'site refused the check'}); s=await ls(2);
t('unknown keeps the miss and the status, and keeps the note',s.misses===1&&s.result==='unknown'&&s.note==='site refused the check'&&(await st(2)).status==='open',s);
await back(2,13); o=await rep(2,'unknown'); t('unknown never closes, even after a day',(await st(2)).status==='open'&&o.closed===0);
o=await rep(2,'live'); s=await ls(2); t('live clears the miss',s.misses===0&&(await st(2)).status==='open',s);
o=await rep(2,'gone'); t('after a live check the count starts again: one miss, still open',o.closed===0&&(await st(2)).status==='open'&&(await ls(2)).misses===1,await ls(2));
await back(2,13); o=await rep(2,'gone'); t('and the second miss on a later day closes it',o.closed===1&&(await st(2)).status==='closed',await ls(2));
await back(2,21); await rep(2,'live'); t('(and it comes back when the site shows it again)',(await st(2)).status==='open');


/* ---- reopen: only what the check closed ---- */
await back(1,21); r=await as(null,`select linkcheck_due($1,40) x`,[SECRET]); t('a closed role the check may reopen is due again',r[0].x.some(d=>/\/j\/1$/.test(d.url)&&d.status==='closed'),r[0].x.length);
o=await rep(1,'unknown'); t('unknown does not reopen',(await st(1)).status==='closed'&&o.reopened===0);
o=await rep(1,'live'); s=await ls(1);
t('live reopens a role the check closed; closing time cleared; may-reopen flag cleared',o.reopened===1&&(await st(1)).status==='open'&&(await st(1)).closed_ts==null&&s.reopen_ok===false&&s.misses===0,[o,s]);
r=await db.query(`select kind from job_link_events order by id`); t('both reopens are listed after their closes',r.rows.map(x=>x.kind).join()==='closed,closed,reopened,reopened',r.rows);
await db.query(`update jobs set status='closed' where id=$1`,[await idOf(3)]);   // closed by hand in Admin > Roles
o=await rep(3,'live'); t('a role closed by hand is not reopened',(await st(3)).status==='closed'&&o.reopened===0,o);
r=await as(null,`select linkcheck_due($1,40) x`,[SECRET]); t('and a role closed by hand is not even checked',!r[0].x.some(d=>/\/j\/3$/.test(d.url)),r[0].x.length);
await rep(4,'gone'); await back(4,13); await rep(4,'gone'); t('role 4 closed by the check',(await st(4)).status==='closed');
await db.query(`update jobs set data=jsonb_set(data,'{expiresTs}','1000') where id=$1`,[await idOf(4)]);
await back(4,21); o=await rep(4,'live'); t('a role past its 60 days stays closed even if it is back on the site',(await st(4)).status==='closed'&&o.reopened===0,o);

/* ---- the Close box marks what it closes as "may be reopened" ---- */
r=await as('a',`select admin_close_by_links($1::jsonb) x`,[JSON.stringify(['https://careers.acme.com/j/5','https://careers.acme.com/j/6'])]); t('the Close box closes two',r[0].x.closed===2,r);
s=await ls(5); t('and marks them as may-reopen',s&&s.reopen_ok===true&&(await st(5)).status==='closed',s);
o=await rep(5,'live'); t('one of them is back on the site: reopened',(await st(5)).status==='open'&&o.reopened===1,o);
r=await as('a',`select admin_close_by_links($1::jsonb) x`,[JSON.stringify(['https://careers.acme.com/j/5'])]); await rep(5,'unknown');
t('closing it again with the box works again',(await st(5)).status==='closed'&&(await ls(5)).reopen_ok===true);

/* ---- 12 closes per 24 hours ---- */
await db.query(`delete from job_link_events`);
const ids=[]; for(let n=7;n<=20;n++) if(n!==20) ids.push(n);          // 7..19 = 13 roles
for(const n of ids){ await rep(n,'gone'); await back(n,13); }
await db.query(`update jobs set data=jsonb_set(data,'{expiresTs}','99999999999999') where id=$1`,[await idOf(20)]);
const batch=[]; for(const n of ids) batch.push({id:await idOf(n),result:'gone',http:'404',note:'',host:'careers.acme.com'});
r=await as(null,`select linkcheck_report($1,$2::jsonb) x`,[SECRET,JSON.stringify(batch)]); const rr=r[0].x;
t('at most 12 closes in 24 hours, the rest are held',rr.closed===12&&rr.held===1,rr);
const held=(await db.query(`select j.id from jobs j where j.status='open' and (j.data->>'applyUrl') = any($1)`,[ids.map(n=>'https://careers.acme.com/j/'+n)])).rows;
t('exactly one role stays open and says why',held.length===1&&/held/.test((await db.query(`select note from job_link_state where job_id=$1`,[held[0].id])).rows[0].note));

/* ---- odds and ends ---- */
r=await as(null,`select linkcheck_report($1,$2::jsonb) x`,[SECRET,JSON.stringify([{id:'nope',result:'gone'},{id:await idOf(8),result:'banana'}])]); t('an unknown id is ignored, a strange result counts as unknown',!r.err&&(await ls(8)).result==='unknown',r);
r=await as(null,`select linkcheck_report($1,$2::jsonb) x`,[SECRET,JSON.stringify(Array.from({length:61},()=>({id:'x',result:'live'})))]); t('more than 60 answers at once are refused',r.err&&/Too many/.test(r.err),r);
r=await as(null,`select linkcheck_report($1,'{}'::jsonb) x`,[SECRET]); t('a non-list is refused',r.err&&/Expected a list/.test(r.err),r);
r=await as('a',`select admin_linkcheck() x`); const d=r[0].x;
t('Admin screen data: totals add up',d.total===(await db.query(`select count(*)::int n from jobs where status='open' and data->>'external'='true' and not (data->>'expiresTs')::numeric < extract(epoch from now())*1000`)).rows[0].n&&d.live+d.unknown+d.never+d.waiting<=d.total+d.waiting,d);
t('Admin screen data: recent changes, waiting list, cannot-check list are lists',Array.isArray(d.recent)&&d.recent.length>0&&Array.isArray(d.waitingList)&&Array.isArray(d.cantCheck),d);
t('Admin screen data: last check time and closes today',d.lastCheckedAt&&d.closedToday===12,d);
r=await as(null,`select linkcheck_due($1,5) x`,[SECRET]); t('a company\'s own role is never touched: nothing but imported roles is listed',r[0].x.every(x=>/careers\.acme\.com/.test(x.url)));
await db.query(`delete from jobs where id=$1`,[await idOf(19)]); t('deleting a role removes its check state',(await db.query(`select count(*)::int n from job_link_state s where not exists(select 1 from jobs j where j.id=s.job_id)`)).rows[0].n===0);
console.log(fails?'FAILS '+fails:'ALL OK'); process.exit(fails?1:0);
