/* Admin → Traffic "Bot visits", and no counting or error log on pages opened by a bot */
import {makeBackend} from './harness.mjs';
import fs from 'fs'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const be=await makeBackend(); const browser=await chromium.launch();
await be.db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/024_traffic.sql','utf8'));
await be.db.exec(`alter table auth.users add column if not exists raw_user_meta_data jsonb default '{}'::jsonb`);
await be.db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/034_hourly_traffic.sql','utf8'));
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const errors=[]; const BASE='http://localhost:'+(process.env.PORT_LIVE||8123)+'/index.html';
const U={adm:'aaaaaaaa-0000-0000-0000-000000000001',pro:'bbbbbbbb-0000-0000-0000-000000000002'};
for(const k of ['adm','pro']){ be.users[k+'@t.com']={id:U[k],email:k+'@t.com',password:'passpass1',confirmed:true,meta:{role:'consultant'},token:'t'+k}; await be.db.query('insert into auth.users(id,email) values ($1,$2)',[U[k],k+'@t.com']); }
await be.db.query(`insert into admin_emails(email) values ('adm@t.com')`);
await be.db.exec(`reset role; select set_config('request.jwt.claim.sub','${U.pro}',false); set role authenticated;`);
await be.db.query(`select claim_profile('consultant','{"firstName":"Pia","lastName":"Pro"}'::jsonb)`); await be.db.exec('reset role');
for(const n of ['v:job','v:job','lnd:linkedin','bot:chatgpt-search','bot:chatgpt-search','bot:chatgpt-search','bot:ahrefs']) await be.db.query(`select track_usage($1)`,[n]);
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
const total=async()=>(await be.db.query(`select coalesce(sum(n),0)::int n from usage_counts`)).rows[0].n;
const errs=async()=>(await be.db.query(`select count(*)::int n from client_errors`)).rows[0].n;

const A=await page('adm');
await go(A,'#/admin/traffic'); await A.waitForSelector('#adm-bots',{timeout:10000});
const rows=await A.evaluate(()=>[...document.querySelectorAll('#adm-bots tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.trim())));
t('one row per bot, busiest first, with a plain name and the pages opened',rows.length===2&&/^ChatGPT search/.test(rows[0][0])&&rows[0][1]==='3'&&/^Ahrefs/.test(rows[1][0])&&rows[1][1]==='1',rows);
t('the last day it was seen is shown',/\d\d-\d\d/.test(rows[0][2]),rows[0]);
t('a day-by-day table with one column per bot',await A.evaluate(()=>{ const tb=document.getElementById('adm-bots-days'); return !!tb&&tb.querySelectorAll('thead th').length===3&&tb.querySelectorAll('tbody tr').length===1; }));
const tot=await A.evaluate(()=>[...document.querySelectorAll('.adm-total td')].map(x=>x.textContent.trim()));
t('bots are not in the visitor or page view totals',tot[1]==='1'&&tot[2]==='2',tot);
await A.click('[data-action=adm-traffic-days][data-n="h24"]'); await A.waitForSelector('#adm-bots-days',{timeout:10000}); await A.waitForTimeout(500);
t('the 24 hour view shows the bots by Dubai hour',await A.evaluate(()=>/Hour \(Dubai\)/.test(document.getElementById('adm-bots-days').textContent)&&/ChatGPT search/.test(document.getElementById('adm-bots').textContent)));
await go(A,'#/admin/health'); await A.waitForSelector('.adm-table',{timeout:10000}); await A.waitForTimeout(400);
t('Health usage names the bot counters',await A.evaluate(()=>/Bot: ChatGPT search — pages opened/.test(document.querySelector('.adm-main').textContent)));

/* a page the server marked as opened by a bot: nothing counted, no error recorded */
const b0=await total(), e0=await errs();
const visit=async(marked)=>{ const ctx=await browser.newContext(); if(marked) await ctx.addInitScript(()=>{ window.ARNOUR_BOT=1; }); const p=await ctx.newPage();
  await p.exposeFunction('__sb',be.handle);
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.goto(BASE+'?utm_source=facebook#/jobs'); await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:10000}); await p.waitForTimeout(1200);
  await p.evaluate(()=>{ location.hash='#/welcome'; APP.trackEvent('wa:foot'); setTimeout(()=>{ throw new Error(window.ARNOUR_BOT?'bot-side test error':'person-side test error'); },0); });
  await p.waitForTimeout(1500); await ctx.close(); };
await visit(true);
t('a marked page counts nothing',await total()===b0,[b0,await total()]);
t('…and records no error',await errs()===e0,[e0,await errs()]);
await visit(false);
t('the same visit by a person is counted and its error recorded',await total()>b0&&await errs()===e0+1,[await total(),await errs()]);

/* a file that fails to load on a marked page is not recorded either */
for(const marked of [true,false]){
  const ctx=await browser.newContext(); if(marked) await ctx.addInitScript(()=>{ window.ARNOUR_BOT=1; }); const p=await ctx.newPage(); const logged=[];
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.route('**/rest/v1/rpc/log_client_error',r=>{ logged.push(1); r.fulfill({status:200,body:'null',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}); });
  await p.route('**/js/core.js*',r=>r.abort());
  await p.goto(BASE+'#/welcome').catch(()=>{}); await p.waitForTimeout(3000);
  t(marked?'bot: a site file that does not arrive is not recorded':'person: it is still recorded',logged.length===(marked?0:1),logged.length); await ctx.close();
}
const real=errors.filter(x=>!/test error|ERR_FAILED|APP is not defined|Cannot read|is not defined/.test(x));
t('no page errors',real.length===0,real);
await browser.close(); console.log(fails?fails+' FAILURES':'all bot screen checks passed'); process.exit(fails?1:0);
