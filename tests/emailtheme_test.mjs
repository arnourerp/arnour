/* Releases 61 and 62 (e-mails in Navy + Gold): test-send first, then the switch-on; notification e-mails and profile reminders. */
import {makeBackend} from './harness.mjs'; import fs from 'fs';
const ROOT=process.env.ARNOUR_ROOT;
const be=await makeBackend(); const db=be.db;
const load=async(f)=>db.exec(fs.readFileSync(ROOT+'/supabase/'+f+'.sql','utf8'));
for (const f of ['014_match_alerts','015_module_families','017_company_type','018_partner_capabilities','026_must_nice','029_light_jobs','030_paged_search','031_paged_search_speed','038_email_design','039_email_design_on']) await load(f);
await db.exec('alter table auth.users add column if not exists email_confirmed_at timestamptz; alter table auth.users add column if not exists raw_user_meta_data jsonb; alter table auth.users add column if not exists created_at timestamptz default now();');
for (const f of ['025_profile_reminders','036_unfinished_profiles','041_email_theme','041_email_theme']) await load(f);
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,600):'');} else console.log('ok  ',n); };
const q=async(s,p)=>(await db.query(s,p)).rows;
const as=async(uid,s,p)=>{ await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid||''}',false); set role ${uid?'authenticated':'anon'};`); try{ return (await db.query(s,p)).rows; } catch(e){ return {err:e.message}; } finally { await db.exec('reset role'); } };
const U={c:'11111111-0000-0000-0000-000000000001',e:'22222222-0000-0000-0000-000000000002'};
for(const k in U) await q('insert into auth.users(id,email) values ($1,$2)',[U[k],k+'@t.com']);
const ce=(await as(U.c,`select claim_profile('consultant',$1::jsonb) x`,[JSON.stringify({firstName:'Real',lastName:'Person',anon:true})]))[0].x;
const ee=(await as(U.e,`select claim_profile('employer',$1::jsonb) x`,[JSON.stringify({name:'Hidden Holding'})]))[0].x;
await db.exec('delete from jobs; delete from match_queue; delete from match_queue_c');
const DAY=86400000, now=Date.now();
const job=async(id,data,score,{age=1,conf=false,status='open'}={})=>{
  await q('insert into jobs(id,company_id,status,posted_ts,confidential,data) values ($1,$2,$3,$4,$5,$6::jsonb)',[id,ee,status,now-age*DAY,conf,JSON.stringify(data)]);
  await q(`insert into match_scores(consultant_id,job_id,score) values ($1,$2,$3) on conflict (consultant_id,job_id) do update set score=excluded.score`,[ce,id,score]);
  await q(`insert into match_alerts(job_id,consultant_id,score) values ($1,$2,$3)`,[id,ce,score]);
};
const sd={productId:'s4onprem',moduleId:'sd'};
const ext=(title,extra={})=>Object.assign({title,external:true,extEmployer:'Deloitte',country:'eg',city:'Cairo',employmentType:'Full-time',level:'Senior',minExp:'10',languages:['English'],remote:false,
  requires:[sd,{productId:'s4onprem',moduleId:'mm'},{productId:'ecc',moduleId:'sd'},{productId:'cx',moduleId:'salescloud',nice:true}]},extra);
await job('x-1',ext('SAP SD (Sales & Distribution) Manager'),92);
const notify=(link,text='New role matches your profile: x — y')=>q(`insert into notifications(user_key,type,text,link) values ($1,'job',$2,$3)`,[ce,text,link]);
const build=async()=>{ await q(`update email_queue set send_after=0 where sent_ts is null`); return (await q(`select email_build_batch() x`))[0].x; };

// ---------- before the switch: old emails unchanged ----------
await notify('#/job/x-1');
let b=await build();
t('041 alone keeps the live design',b.length===1&&/YOUR TOP MATCH/.test(b[0].html)&&b[0].html.includes('#38BDF8')&&!/mail-logo/.test(b[0].html),b[0].subject);
await db.exec('delete from email_queue');
await db.exec('alter function public._mail_reminder(text,text,text,text) rename to _mail_reminder_gone');
let early=''; try{ await load('042_email_theme_on'); }catch(e){ early=e.message; }
await db.exec('rollback').catch(()=>{});
t('042 refuses to run without 041',/Run 041_email_theme\.sql first/.test(early),early);
await db.exec('alter function public._mail_reminder_gone(text,text,text,text) rename to _mail_reminder');
await load('042_email_theme_on'); await load('042_email_theme_on');

// ---------- one new role ----------
await notify('#/job/x-1');
b=await build(); let m=b[0];
t('subject is short: new role, score, short title only',m.subject==='New role, 92% match: SAP SD Manager',m.subject);
t('date, employer and place are inside the email',/Posted \d{1,2} \w{3}/.test(m.html)&&/Deloitte/.test(m.html)&&/Cairo, Egypt/.test(m.html));
const short=async(v)=>(await q('select _email_short_title($1) x',[v]))[0].x;
for(const [full,want] of [['SAP S/4HANA Service Functional Consultant (Remote, Middle East)','SAP S/4HANA Service'],['SAP SD Consultant with Vehicle Sales','SAP SD Consultant'],
  ['SAP SuccessFactors Learning (LMS) Consultant','SAP SuccessFactors Learning'],['SAP FICO Consultant - SME Level','SAP FICO Consultant - SME'],['SAP MM Consultant','SAP MM Consultant'],['A'.repeat(50),'A'.repeat(28)]])
  t('short title: '+full.slice(0,40),(await short(full))===want,await short(full));
t('hero with details',/YOUR TOP MATCH/.test(m.html)&&/NEW ROLE/.test(m.html)&&/92%/.test(m.html)&&/Cairo, Egypt/.test(m.html)&&/Full-time · Senior/.test(m.html)&&/10\+ yrs/.test(m.html)&&/Languages: English/.test(m.html));
t('chips use the site labels, nice-to-have left out',m.html.includes('S/4 Private · SD + MM')&&m.html.includes('ECC 6.0 · SD')&&!/Sales Cloud/.test(m.html),m.html.match(/S\/4[^<]*/g));
t('no site name in place of the employer',!/Jobs on Arnour/.test(m.html));
t('links marked as email',m.html.includes('https://arnour.com/?utm_source=email&amp;utm_medium=notification#/job/x-1'));
t('unsubscribe and settings kept',/#\/unsubscribe\?t=[0-9a-f-]{36}&amp;k=matches/.test(m.html)&&/#\/account/.test(m.html)&&/k=all/.test(m.html)&&/k=matches$/.test(m.unsubscribe));
t('hidden preview line comes first',m.html.startsWith('<div style="display:none')&&/Posted .{4,12} · Full-time · Senior/.test(m.html.slice(0,300)),m.html.slice(0,300));
t('one role: no "also" heading',!/Also matching you/.test(m.html));
t('not sent twice',(await build()).length===0);

t('Navy + Gold: logo picture, navy block, white button, no old colours',/assets\/mail-logo-white\.png/.test(m.html)&&/alt="Arnour"/.test(m.html)&&m.html.includes('background:#0F1E3D')&&m.html.includes('color:#EDBE55')&&/background:#FFFFFF;border-radius:8px/.test(m.html)&&!/#38BDF8|#0F172A|#0369A1|#1E293B|#1E3A5F|>A<\/td>/i.test(m.html),m.html.match(/#38BDF8|#0F172A|#0369A1/g));
t('the dark block carries the logo: no second header',(m.html.match(/mail-logo/g)||[]).length===1);

// ---------- many roles ----------
for(let i=2;i<=7;i++) await job('x-'+i,ext('Role number '+i,{extEmployer:'Co '+i}),80+i,{age:i===7?30:2});
for(let i=2;i<=7;i++) await notify('#/job/x-'+i);
await notify('#/job/x-2');
b=await build(); m=b[0];
t('best score on top, older role is a "match" not "new role"',m.subject==='New match, 87% match: Role number 7'&&/NEW MATCH/.test(m.html),m.subject);
t('five roles shown, rest counted',(m.html.match(/View role →/g)||[]).length===4&&/\+1 more matching role</.test(m.html)&&!/Role number 2</.test(m.html));
t('size well under the Gmail cut',m.html.length<60000,m.html.length);

// ---------- privacy and stale roles ----------
await db.exec('delete from email_queue');
await job('j-conf',{title:'Quiet <script>alert(1)</script> role',country:'ae',requires:[sd,{productId:'ecc',moduleId:'sd',orPrev:true}]},90,{conf:true});
await job('j-closed',ext('Closed one'),99,{status:'closed'});
await job('j-applied',ext('Applied one'),99);
await q(`insert into applications(job_id,consultant_id) values ('j-applied',$1)`,[ce]);
for(const id of ['j-conf','j-closed','j-applied']) await notify('#/job/'+id);
b=await build(); m=b[0];
t('confidential company stays hidden',!/Hidden Holding/.test(m.html+m.subject)&&/A confidential company/.test(m.html),m.subject);
t('titles are escaped',!/<script/.test(m.html)&&/&lt;script&gt;/.test(m.html));
t('any-of group',/Any of: S\/4 Private · SD \/ ECC 6\.0 · SD/.test(m.html));
t('closed and already-applied roles left out',!/Closed one|Applied one/.test(m.html)&&!/Also matching you/.test(m.html),m.subject);
await db.exec('delete from email_queue');
await notify('#/job/j-closed');
b=await build();
t('nothing left to show: no email, row dropped',b.length===0&&(await q('select dropped from email_queue'))[0].dropped===true,b);

// ---------- invitations carry the role ----------
await db.exec('delete from email_queue');
const invite=(id,who='A confidential company',title='Quiet role')=>notify('#/job/'+id,who+' invited you to apply for "'+title+'"');
await invite('j-conf');
b=await build(); m=b[0];
if(process.env.EMAIL_SAMPLE_INVITE) fs.writeFileSync(process.env.EMAIL_SAMPLE_INVITE,m.html);
t('invite: same subject, role block, one button',m.subject==='A confidential company invited you to apply for "Quiet role"'&&/YOU&#39;RE INVITED/.test(m.html)&&/A confidential company invited you to apply</.test(m.html)&&(m.html.match(/View role and apply/g)||[]).length===1&&!/Open Arnour|Open →|TOP MATCH/.test(m.html)&&/k=invites/.test(m.html),m);
t('invite: details and score, company still hidden',/90%/.test(m.html)&&/Role posted \d/.test(m.html)&&/S\/4 Private/.test(m.html)&&!/Hidden Holding/.test(m.html));
await db.exec('delete from email_queue');
await job('x-low',ext('Weak fit',{extEmployer:'Lowco'}),49); await invite('x-low','Lowco','Weak fit');
m=(await build())[0];
t('under 50%: role shown, no score',/YOU&#39;RE INVITED/.test(m.html)&&/Weak fit/.test(m.html)&&!/49%/.test(m.html),m.html.slice(0,200));
await q(`update match_scores set score=50 where job_id='x-low'`); await db.exec('delete from email_queue'); await invite('x-low','Lowco','Weak fit');
t('50% is shown',/50%/.test((await build())[0].html));
await db.exec('delete from email_queue');
await invite('x-low','A company','SAP S/4HANA Service Functional Consultant (Remote, Middle East)');
m=(await build())[0];
t('invite subject: job title shortened',m.subject==='A company invited you to apply for "SAP S/4HANA Service"',m.subject);
await db.exec('delete from email_queue');
await invite('j-closed','Acme','Closed one');
m=(await build())[0];
t('closed role: the plain line',/Acme invited you to apply for &quot;Closed one&quot;/.test(m.html)&&/Open Arnour/.test(m.html)&&!/RE INVITED/.test(m.html),m);
await db.exec('delete from email_queue');
await invite('x-1','Deloitte','SD Manager'); await notify('#/job/x-1'); await notify('#/job/x-2'); await notify('#/c/intros','Acme would like to connect');
m=(await build())[0];
t('mixed: invitation first, then updates, then matches without repeating the invited role',m.html.indexOf('RE INVITED')<m.html.indexOf('would like to connect')&&m.html.indexOf('would like to connect')<m.html.indexOf('YOUR TOP MATCH')&&(m.html.match(/#\/job\/x-1"/g)||[]).length===2&&m.subject==='You have 3 updates on Arnour',m.subject);

await db.exec('delete from email_queue');
await notify('#/c/messages/cv9','Hidden Holding sent you a message');
b=await build();
t('message keeps Open chat',/Open chat/.test(b[0].html),b);
await db.exec('delete from email_queue');
await notify('#/c/intros','Acme would like to connect'); await notify('#/job/x-1');
b=await build(); m=b[0];
t('mixed email: one email, update first, then the role',b.length===1&&m.subject==='You have 2 updates on Arnour'&&m.html.indexOf('would like to connect')<m.html.indexOf('YOUR TOP MATCH')&&/k=all$/.test(m.unsubscribe),m.subject);

// ---------- test send ----------
const test=async(a)=>(await q('select email_test($1) x',[a]))[0].x;
t('unknown address: nothing sent',/No Arnour account/.test(await test('stranger@x.com')));
t('no key: nothing sent',/key is not set up/.test(await test('c@t.com')));
await db.exec(`create schema vault; create table vault.decrypted_secrets(name text, decrypted_secret text); insert into vault.decrypted_secrets values ('resend_api_key','re_test');
 create schema net; create table net.calls(id bigserial, url text, body jsonb, headers jsonb);
 create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into net.calls(url,body,headers) values (url,body,headers) returning id $$;`);
const before=(await q('select count(*)::int n from email_queue'))[0].n;
t('four test emails',(await test(' C@T.com '))==='Sent 4 test email(s) to c@t.com');
let calls=await q('select url,body from net.calls order by id');
const sent=calls[0].body;
t('one batch request, only to that account, marked [Test]',calls.length===1&&calls[0].url==='https://api.resend.com/emails/batch'&&sent.length===4&&sent.every(c=>c.to.length===1&&c.to[0]==='c@t.com'&&c.subject.startsWith('[Test] ')),calls.map(c=>c.url));
t('match, invitation, updates, reminder',/YOUR TOP MATCH/.test(sent[0].html)&&/Example company invited you to apply/.test(sent[1].html)&&/shortlisted you for &quot;SAP FI Consultant&quot;/.test(sent[2].html)&&/Finish my profile/.test(sent[3].html)&&/almost ready/.test(sent[3].subject),sent.map(c=>c.subject));
t('updates sample: white header, blue-edged card',/assets\/mail-logo\.png/.test(sent[2].html)&&sent[2].html.includes('border-left:3px solid #2450B2'));
t('test does not touch the queue',(await q('select count(*)::int n from email_queue'))[0].n===before);
await db.exec('delete from net.calls');
const co=await test('e@t.com');
t('company account: invitation sample, updates, company reminder (no match email)',co==='Sent 3 test email(s) to e@t.com (no match email: this account is not a professional with matching roles)',co);
t('company wording and button',(await q('select body from net.calls order by id limit 1'))[0].body.some(c=>/Finish my company profile/.test(c.html)));

// ---------- profile reminders ----------
await db.exec('delete from net.calls');
const R='33333333-0000-0000-0000-000000000003', S='44444444-0000-0000-0000-000000000004';
await q(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,'r@t.com',now(),'{"role":"consultant"}')`,[R]);
await q(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,'s@t.com',now(),'{"role":"employer"}')`,[S]);
await q(`update reminder_texts set body=E'First <b>line</b>\nsame paragraph\n\nSecond paragraph' where key='consultant1'`);
await q(`insert into reminders(user_id,kind,step,role,status) values ($1,'signup',1,'consultant','approved'),($2,'signup',2,'employer','approved')`,[R,S]);
t('two reminders sent',(await q('select reminders_run() n'))[0].n===2);
calls=await q('select url,body,headers from net.calls order by id');
const rm=calls[0].body, rc=calls[1].body;
t('reminder: same sender, subject, wording; new design',calls[0].url==='https://api.resend.com/emails'&&rm.from==='Arnour <notifications@arnour.com>'&&rm.to[0]==='r@t.com'&&/almost ready/.test(rm.subject)&&/assets\/mail-logo\.png/.test(rm.html)&&/background:#16336B;border-radius:8px/.test(rm.html)&&!/#0f1729/i.test(rm.html),rm);
t('reminder text escaped, line breaks and paragraphs kept',rm.html.includes('First &lt;b&gt;line&lt;/b&gt;<br>same paragraph</p>')&&rm.html.includes('Second paragraph</p>'),rm.html);
t('button and link per kind',/href="https:\/\/arnour\.com\/#\/onboard"[^>]*>Finish my profile</.test(rm.html)&&/href="https:\/\/arnour\.com\/#\/onboard-e"[^>]*>Finish my company profile</.test(rc.html));
t('unsubscribe link and header kept',/#\/unsubscribe\?t=[0-9a-f-]{36}&amp;k=all/.test(rm.html)&&/unsubscribe\?t=[0-9a-f-]{36}&k=all/.test(rm.headers['List-Unsubscribe']),rm.headers);
t('marked sent',(await q(`select count(*)::int n from reminders where status='sent' and request is not null`))[0].n===2);

// ---------- security ----------
for(const [n,s] of [['email_test',`select email_test('c@t.com')`],['_mail_render',`select _mail_render('${U.c}','[]','${U.c}')`],['_mail_reminder',`select _mail_reminder('a','b','c','d')`],['_mail_logo',`select _mail_logo()`],['email_build_batch','select email_build_batch()'],['reminders_run','select reminders_run()']]){
  t('members cannot call '+n,!!(await as(U.c,s)).err); t('visitors cannot call '+n,!!(await as(null,s)).err); }

// ---------- a design fault never holds emails back ----------
await db.exec('delete from email_queue; alter table list_items rename to list_items_gone');
await notify('#/job/x-1','New role matches your profile: Fallback — Deloitte');
b=await build();
t('plain email sent if the design fails',b.length===1&&/Fallback/.test(b[0].html)&&/k=all/.test(b[0].html),b);
await db.exec('alter table list_items_gone rename to list_items');

// a sample for looking at
await q(`update jobs set status='closed' where id not in ('x-1','x-2','x-3','x-7')`);
await db.exec('delete from email_queue');
for(const id of ['x-1','x-2','x-3','x-7']) await notify('#/job/'+id);
b=await build(); if(process.env.EMAIL_SAMPLE) fs.writeFileSync(process.env.EMAIL_SAMPLE,b[0].html);
console.log(fails?fails+' FAILED':'ALL PASSED'); process.exit(fails?1:0);
