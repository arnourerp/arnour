/* Release 64 (044_job_wording.sql) and 65 (045_job_wording_badge.sql): notifications, e-mails, admin messages and reminder texts say "job"; the e-mail grouping reads old and new words; safe to run twice. */
import {makeBackend} from './harness.mjs'; import fs from 'fs';
const ROOT=process.env.ARNOUR_ROOT;
const be=await makeBackend(); const db=be.db;
const load=async(f)=>db.exec(fs.readFileSync(ROOT+'/supabase/'+f+'.sql','utf8'));
for (const f of ['014_match_alerts','015_module_families','017_company_type','018_partner_capabilities','026_must_nice','029_light_jobs','030_paged_search','031_paged_search_speed','038_email_design','039_email_design_on']) await load(f);
await db.exec('alter table auth.users add column if not exists email_confirmed_at timestamptz; alter table auth.users add column if not exists raw_user_meta_data jsonb; alter table auth.users add column if not exists created_at timestamptz default now();');
for (const f of ['025_profile_reminders','035_job_to_draft','036_unfinished_profiles','041_email_theme','042_email_theme_on']) await load(f);
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,600):'');} else console.log('ok  ',n); };
const q=async(s,p)=>(await db.query(s,p)).rows;
const src=async(fn)=>(await q(`select prosrc s from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=$1`,[fn]))[0]?.s||'';

// before: the old words
const kindBefore=async(x)=>(await q(`select _email_kind($1,'#/c/applied') k`,[x]))[0].k;
t('before: old match text is grouped as matches',await kindBefore('New role matches your profile: x')==='matches');
t('before: the new match text is not known yet',await kindBefore('New job matches your profile: x')===null);
const remBefore=(await q(`select body from reminder_texts where key='employer1'`))[0].body;
t('before: reminder text says role',/\bpost a role\b/.test(remBefore),remBefore);
const fnsBefore=(await q(`select count(*) n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public'`))[0].n;

const r1=await db.exec(fs.readFileSync(ROOT+'/supabase/044_job_wording.sql','utf8'));
const last=r1[r1.length-1].rows[0];
t('044 runs and answers release64',last.release64==='ok'&&last.functions_changed>=8,last);

// after: e-mail grouping reads old AND new words
t('after: new match text is grouped as matches',await kindBefore('New job matches your profile: x')==='matches');
t('after: old match text still grouped as matches',await kindBefore('New role matches your profile: x')==='matches');
t('after: new closed text grouped as invites',await kindBefore('The job "A" is now closed. Thank you for applying — X has decided not to move forward this time.')==='invites');
t('after: old closed text still grouped as invites',await kindBefore('The role "A" is now closed. Thank you for applying — X has decided not to move forward this time.')==='invites');
t('after: shortlisted and others unchanged',await kindBefore('Acme shortlisted you for "SAP FI"')==='invites'&&await kindBefore('Acme invited you to apply for "x"')==='invites');

// the visible words
t('_job_closed says The job',(await src('_job_closed')).includes(`'The job "'`)&&!(await src('_job_closed')).includes(`'The role "'`));
for (const [fn,newW,oldW] of [['_mail_render',`'New job'`,`'New role'`],['_mail_render',`'See all matching jobs'`,`'See all matching roles'`],['_mail_row','View job →','View role →'],['_mail_hero','View job and apply','View role and apply'],['_mail_hero','Job posted ','Role posted '],['_email_job',`'An SAP job'`,`'An SAP role'`],['admin_delete_job',`'Your job "'`,`'Your role "'`],['admin_moderate',`'Your job "'`,`'Your role "'`],['admin_set_job_status',`'Your job "'`,`'Your role "'`],['admin_import_external_jobs','Import at most 50 jobs at a time','Import at most 50 roles at a time'],['match_alerts_run',`'New job matches your profile: '`,`'New role matches your profile: '`],['respond_intro','relevant for a job we are hiring for',' relevant for a role we are hiring for'],['set_application_stage',`'a job'`,`'a role'`]]) {
  const s=await src(fn); t(fn+' has '+newW.trim().slice(0,28),s.includes(newW)&&!s.includes(oldW),{has_new:s.includes(newW),has_old:s.includes(oldW)});
}
// untouched on purpose: error codes the site reads, account type, role type
t('error code the site reads is unchanged',(await src('apply_to_job')).includes(`'role not open'`)&&(await src('save_job')).includes(`'not your role'`));
t('role type text is unchanged',(await src('admin_catalog_save')).includes(`Unknown role type`)&&(await src('_ann_clean')).includes('A role type only applies'));

// the reminder texts
const rem=await q(`select key, subject, body from reminder_texts`);
t('reminder texts no longer say role',rem.every(r=>!/\broles?\b/i.test(r.subject+r.body)),rem.filter(r=>/\broles?\b/i.test(r.subject+r.body)).map(r=>r.key));
t('employer reminder says post a job',/\bpost a job\b/.test(rem.find(r=>r.key==='employer1').body));
t('consultant reminder says SAP jobs',/SAP jobs that match your skills/.test(rem.find(r=>r.key==='consultant2').body));
t('skills reminders say open jobs',/open jobs/.test(rem.find(r=>r.key==='skills1').body)&&/every job gets a match/.test(rem.find(r=>r.key==='skills1').body));

// an e-mail built from a new-words notification: subject says job
const U={c:'11111111-0000-0000-0000-000000000001',e:'22222222-0000-0000-0000-000000000002'};
for(const k in U) await q('insert into auth.users(id,email) values ($1,$2)',[U[k],k+'@t.com']);
const as=async(uid,s,p)=>{ await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid||''}',false); set role ${uid?'authenticated':'anon'};`); return (await db.query(s,p)).rows; };
const ce=(await as(U.c,`select claim_profile('consultant',$1::jsonb) x`,[JSON.stringify({firstName:'Real',lastName:'Person',anon:true})]))[0].x;
const ee=(await as(U.e,`select claim_profile('employer',$1::jsonb) x`,[JSON.stringify({name:'Hidden Holding'})]))[0].x;
await db.exec('reset role; delete from jobs; delete from match_queue; delete from match_queue_c');
const now=Date.now();
await q('insert into jobs(id,company_id,status,posted_ts,confidential,data) values ($1,$2,$3,$4,$5,$6::jsonb)',['x-1',ee,'open',now-86400000,false,JSON.stringify({title:'SAP SD (Sales & Distribution) Manager',external:true,extEmployer:'Deloitte',country:'eg',city:'Cairo',employmentType:'Full-time',level:'Senior',minExp:'10',languages:['English'],remote:false,requires:[{productId:'s4onprem',moduleId:'sd'}]})]);
await q(`insert into match_scores(consultant_id,job_id,score) values ($1,'x-1',92) on conflict (consultant_id,job_id) do update set score=excluded.score`,[ce]);
await q(`insert into match_alerts(job_id,consultant_id,score) values ('x-1',$1,92)`,[ce]);
for (const text of ['New job matches your profile: x — y','New role matches your profile: x — y']) {
  await db.exec('delete from email_queue');
  await q(`insert into notifications(user_key,type,text,link) values ($1,'job',$2,'#/job/x-1')`,[ce,text]);
  await q(`update email_queue set send_after=0 where sent_ts is null`);
  const b=(await q(`select email_build_batch() x`))[0].x;
  t('e-mail from "'+text.slice(0,8)+'…" is built and says New job',b.length===1&&/New job/.test(b[0].subject)&&!/New role/.test(b[0].subject),b[0]&&b[0].subject);
}

// run twice: nothing changes the second time
const r2=await db.exec(fs.readFileSync(ROOT+'/supabase/044_job_wording.sql','utf8'));
t('second run changes no function',r2[r2.length-1].rows[0].functions_changed==0,r2[r2.length-1].rows[0]);
t('function count unchanged',(await q(`select count(*) n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public'`))[0].n===fnsBefore);
// release 65 (045_job_wording_badge.sql): the badge inside the match e-mail card says NEW JOB
const r3=await db.exec(fs.readFileSync(ROOT+'/supabase/045_job_wording_badge.sql','utf8'));
const l3=r3[r3.length-1].rows[0];
t('045 runs, answers release65, no badge still says role',l3.release65==='ok'&&l3.functions_changed>=1&&l3.badges_still_saying_role==0,l3);
await db.exec('delete from email_queue');
await q(`insert into notifications(user_key,type,text,link) values ($1,'job',$2,'#/job/x-1')`,[ce,'New job matches your profile: SAP SD Consultant \u2014 Acme']);
await q(`update email_queue set send_after=0 where sent_ts is null`);
const b3=(await q(`select email_build_batch() x`))[0].x;
t('the built e-mail card says NEW JOB and View this job, never role',b3.length===1&&/NEW JOB/.test(b3[0].html)&&!/NEW ROLE/.test(b3[0].html)&&!/View this role/.test(b3[0].html),b3[0]&&b3[0].subject);
const r4=await db.exec(fs.readFileSync(ROOT+'/supabase/045_job_wording_badge.sql','utf8'));
t('045 second run changes nothing',r4[r4.length-1].rows[0].functions_changed==0,r4[r4.length-1].rows[0]);
console.log(fails?('FAILED '+fails):'ALL PASSED'); process.exit(fails?1:0);
