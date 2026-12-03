/* Release 63 in the browser: Admin > Traffic > Share links */
import {makeBackend} from './harness.mjs';
import fs from 'fs'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const be=await makeBackend(); const browser=await chromium.launch();
await be.db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/024_traffic.sql','utf8'));
await be.db.exec(`alter table auth.users add column if not exists raw_user_meta_data jsonb default '{}'::jsonb`);
await be.db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/034_hourly_traffic.sql','utf8'));
await be.db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/043_share_links.sql','utf8'));
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const errors=[]; const BASE='http://localhost:'+(process.env.PORT_LIVE||8123)+'/index.html';
const U={adm:'aaaaaaaa-0000-0000-0000-000000000001',pro:'bbbbbbbb-0000-0000-0000-000000000002'};
for(const k of ['adm','pro']){ be.users[k+'@t.com']={id:U[k],email:k+'@t.com',password:'passpass1',confirmed:true,meta:{role:'consultant'},token:'t'+k}; await be.db.query('insert into auth.users(id,email) values ($1,$2)',[U[k],k+'@t.com']); }
await be.db.query(`insert into admin_emails(email) values ('adm@t.com')`);
await be.db.exec(`reset role; select set_config('request.jwt.claim.sub','${U.pro}',false); set role authenticated;`);
await be.db.query(`select claim_profile('consultant','{"firstName":"Pia","lastName":"Pro"}'::jsonb)`); await be.db.exec('reset role');
async function page(who){
  const ctx=await browser.newContext({viewport:{width:1280,height:900}});
  if(who) await ctx.addInitScript(([id,em])=>{ try{ if(!localStorage.getItem('mock-session')) localStorage.setItem('mock-session',JSON.stringify({access_token:'x',user:{id,email:em,user_metadata:{role:'consultant'}}})); }catch(e){} },[U[who],who+'@t.com']);
  const p=await ctx.newPage();
  p.on('console',m=>{ if(m.type()==='error'&&!/ERR_TUNNEL|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  p.on('pageerror',e=>errors.push('PAGEERR: '+e.message));
  await p.exposeFunction('__sb',be.handle);
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.goto(BASE); await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:10000}); return p;
}
const go=async(p,h)=>{ await p.evaluate(x=>{location.hash=x},h); await p.waitForTimeout(600); };
const A=await page('adm');
await A.evaluate(()=>{ window.__copied=[]; });
await go(A,'#/admin/sharelinks'); await A.waitForSelector('#adm-sharelinks',{timeout:10000});
const rows=()=>A.evaluate(()=>[...document.querySelectorAll('#adm-sharelinks .sl-row')].map(r=>({n:r.querySelector('strong').textContent,u:(r.querySelector('.sl-url')||{}).value,k:!!r.querySelector('[data-action=adm-sl-keep]')})).filter(x=>x.k));
let R=await rows();
t('Share links is its own tab, in the menu, and no longer on Traffic',await A.evaluate(()=>document.querySelector('.adm-main h1').textContent==='Share links'&&!![...document.querySelectorAll('.adm-tab')].find(a=>/Share links/.test(a.textContent))));
t('twelve channels (posts, ads and private messages)',R.length===12&&['Facebook page','Facebook group','Facebook ad','LinkedIn page','LinkedIn post','LinkedIn ad','WhatsApp','E-mail','X','Facebook message (Messenger)','LinkedIn message','X message (DM)'].every((n,i)=>R[i].n===n),R.map(r=>r.n));
t('home + Facebook page keeps the name profile-button',R[0].u==='https://arnour.com/?utm_source=facebook&utm_medium=page&utm_campaign=profile-button',R[0]);
t('private message links are tagged apart from posts',R[9].u.includes('utm_source=facebook&utm_medium=message')&&R[10].u.includes('utm_source=linkedin&utm_medium=message')&&R[11].u.includes('utm_source=x&utm_medium=message'),[R[9].u,R[10].u,R[11].u]);
t('home + LinkedIn post uses the page default',R[4].u==='https://arnour.com/?utm_source=linkedin&utm_medium=post&utm_campaign=arnour-home',R[4]);
t('the other channels',R[6].u.includes('utm_source=whatsapp')&&R[7].u.includes('utm_source=email')&&R[8].u.includes('utm_source=x&'),[R[6].u,R[7].u,R[8].u]);
await A.click('[data-action=adm-sl-page][data-p=welcome]'); await A.waitForTimeout(300); R=await rows();
t('welcome page + Facebook ad: the tag comes before #/welcome and keeps the ad campaign name',R[2].u==='https://arnour.com/?utm_source=facebook&utm_medium=paid_social&utm_campaign=eg-sap-consultants-fb#/welcome',R[2]);
await A.click('[data-action=adm-sl-page][data-p=jobs]'); await A.waitForTimeout(300); R=await rows();
t('jobs in Egypt keeps its filter and tags',R[1].u==='https://arnour.com/jobs?country=eg&utm_source=facebook&utm_medium=group&utm_campaign=eg-sap-jobs',R[1]);
await A.click('[data-action=adm-sl-page][data-p=jobsall]'); await A.waitForTimeout(300); R=await rows();
t('all jobs: /jobs with tags, no country',R[0].u==='https://arnour.com/jobs?utm_source=facebook&utm_medium=page&utm_campaign=all-sap-jobs',R[0]);
await A.click('[data-action=adm-sl-page][data-p=jobsae]'); await A.waitForTimeout(300); R=await rows();
t('UAE jobs',R[3].u==='https://arnour.com/jobs?country=ae&utm_source=linkedin&utm_medium=page&utm_campaign=ae-sap-jobs',R[3]);
await A.click('[data-action=adm-sl-page][data-p=jobssa]'); await A.waitForTimeout(300); R=await rows();
t('Saudi Arabia jobs',R[6].u==='https://arnour.com/jobs?country=sa&utm_source=whatsapp&utm_medium=message&utm_campaign=sa-sap-jobs',R[6]);
await A.click('[data-action=adm-sl-page][data-p=signup]'); await A.waitForTimeout(300); R=await rows();
t('sign-up link goes to #/onboard',/#\/onboard$/.test(R[0].u)&&R[0].u.includes('utm_campaign=signup'),R[0]);
// own campaign name
await A.fill('#sl-camp','Egypt FICO July!'); await A.press('#sl-camp','Enter'); await A.waitForTimeout(400); R=await rows();
t('a typed campaign name is cleaned and used for every channel',R.every(r=>r.u.includes('utm_campaign=egypt-fico-july')),R.map(r=>r.u));
// other page
await A.click('[data-action=adm-sl-page][data-p=other]'); await A.waitForTimeout(300);
t('other: nothing until a link is pasted',(await rows()).length===0);
await A.fill('#sl-other','https://www.arnour.com/job/x-12?utm_source=old&utm_campaign=old&ref=1#top'); await A.press('#sl-other','Enter'); await A.waitForTimeout(400); R=await rows();
t('other: a role link is tagged, old utm removed, other words and # kept',R.length===12&&R[0].u==='https://arnour.com/job/x-12?ref=1&utm_source=facebook&utm_medium=page&utm_campaign=share#top',R[0]);
await A.fill('#sl-other','https://evil.com/x'); await A.press('#sl-other','Enter'); await A.waitForTimeout(400);
t('other: a foreign link is refused',(await rows()).length===0&&/Only arnour.com/.test(await A.textContent('#adm-sharelinks')));
await A.fill('#sl-other','https://arnour.com.evil.com/x'); await A.press('#sl-other','Enter'); await A.waitForTimeout(400);
t('other: a look-alike host is refused',(await rows()).length===0);
// copy
await A.click('[data-action=adm-sl-page][data-p=home]'); await A.waitForTimeout(300);
await A.evaluate(()=>{ APP._copyText=function(x){ window.__copied.push(x); }; });
await A.click('#adm-sharelinks .sl-row:nth-of-type(1) [data-action=adm-sl-copy]').catch(async()=>{ await A.locator('[data-action=adm-sl-copy]').first().click(); });
t('Copy sends the link to the clipboard',await A.evaluate(()=>window.__copied.length===1&&/utm_source=/.test(window.__copied[0])),await A.evaluate(()=>window.__copied));
// keep
t('nothing kept at first',/Nothing kept yet/.test(await A.textContent('#adm-sharelinks')));
await A.locator('[data-action=adm-sl-keep]').nth(2).click(); await A.waitForFunction(()=>!/Nothing kept yet/.test(document.getElementById('adm-sharelinks').textContent),null,{timeout:8000});
const kept=await A.evaluate(()=>[...document.querySelectorAll('#adm-sharelinks .sl-row')].filter(r=>r.querySelector('[data-action=adm-sl-del]')).map(r=>({n:r.querySelector('strong').textContent,u:r.querySelector('.sl-url').value})));
t('Keep stores the link with a plain name',kept.length===1&&/^Home page · Facebook ad/.test(kept[0].n)&&kept[0].u.includes('paid_social'),kept);
await go(A,'#/admin/health'); await go(A,'#/admin/sharelinks'); await A.waitForSelector('#adm-sharelinks');
await A.waitForFunction(()=>document.querySelectorAll('#adm-sharelinks [data-action=adm-sl-del]').length===1,null,{timeout:8000}).catch(()=>{});
t('the kept link is still there after leaving the page',await A.evaluate(()=>document.querySelectorAll('#adm-sharelinks [data-action=adm-sl-del]').length===1));
await A.click('[data-action=adm-sl-del]'); await A.waitForFunction(()=>/Nothing kept yet/.test(document.getElementById('adm-sharelinks').textContent),null,{timeout:8000});
t('Remove deletes it',true);
await go(A,'#/admin/traffic'); await A.waitForSelector('.adm-total',{timeout:10000});
t('Traffic no longer carries the link builder, numbers still there',await A.evaluate(()=>!document.getElementById('adm-sharelinks')&&/From visit to profile/.test(document.querySelector('.adm-main').textContent)));
t('no page errors',errors.length===0,errors);
await browser.close(); console.log(fails?'FAILED':'ALL OK'); process.exit(fails?1:0);
