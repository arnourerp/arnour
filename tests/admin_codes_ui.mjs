import {makeBackend} from './harness.mjs';
import fs from 'fs'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const be=await makeBackend(); const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const errors=[]; const BASE='http://localhost:'+(process.env.PORT_LIVE||8123)+'/index.html';
const U={adm:'aaaaaaaa-0000-0000-0000-000000000001',pro:'bbbbbbbb-0000-0000-0000-000000000002',v:'cccccccc-0000-0000-0000-000000000003'};
const role={adm:'consultant',pro:'consultant'};
for(const k of ['adm','pro']){
  be.users[k+'@t.com']={id:U[k],email:k+'@t.com',password:'passpass1',confirmed:true,meta:{role:role[k]},token:'t'+k};
  await be.db.query('insert into auth.users(id,email) values ($1,$2)',[U[k],k+'@t.com']);
}
await be.db.query(`insert into admin_emails(email) values ('adm@t.com')`);
await be.db.exec(fs.readFileSync(process.env.ARNOUR_ROOT+'/supabase/047_reopen_by_codes.sql','utf8'));
async function claim(k,data){ await be.db.exec(`reset role; select set_config('request.jwt.claim.sub','${U[k]}',false); set role authenticated;`); const r=(await be.db.query(`select claim_profile($1,$2::jsonb) x`,[role[k],JSON.stringify(data)])).rows[0].x; await be.db.exec('reset role'); return r; }
await claim('pro',{firstName:'Pia',lastName:'Pro',headline:'FI lead',anon:false,country:'ae',city:'Dubai',nationality:'Indian',languages:['English'],roleType:'functional',roleTypes:['functional'],yearsExp:8,level:'Senior',availability:'Immediate',summary:'Hello',skills:[{productId:'ecc',moduleId:'fi',projects:4}],specialties:['rise']});
await claim('adm',{firstName:'Ann',lastName:'Admin',headline:'Admin',anon:false,country:'ae',skills:[]});
async function page(who,w=1280,h=900){
  const ctx=await browser.newContext({viewport:{width:w,height:h}});
  if(who) await ctx.addInitScript(([id,em,r])=>{ try{ if(!localStorage.getItem('mock-session')) localStorage.setItem('mock-session',JSON.stringify({access_token:'x',user:{id,email:em,user_metadata:{role:r}}})); }catch(e){} },[U[who],who+'@t.com',role[who]]);
  const p=await ctx.newPage();
  p.on('console',m=>{ if(m.type()==='error'&&!/ERR_TUNNEL|Failed to load resource/.test(m.text())) errors.push((who||'visitor')+': '+m.text()); });
  p.on('pageerror',e=>errors.push((who||'visitor')+' PAGEERR: '+e.message));
  await p.exposeFunction('__sb',be.handle);
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.goto(BASE); await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:10000}); return p;
}
const go=async(p,h)=>{ await p.evaluate(x=>{location.hash=x},h); await p.waitForTimeout(400); };
const sql=async(s,a)=>(await be.db.query(s,a)).rows;


await be.db.exec(`insert into companies(id,owner,data) values ('co1','${U.pro}','{"name":"Accenture"}'::jsonb) on conflict do nothing`);
const old=Date.now()-3*86400000;
for(const [id,st,code] of [['tt1','closed','R00363424'],['tt2','closed','R00363427'],['tt3','open','R00363432']]) await be.db.query(`insert into jobs(id,company_id,owner,status,posted_ts,data) values ($1,'co1',$2,$3,$4,$5::jsonb)`,[id,U.pro,st,Date.now(),JSON.stringify({title:'Acc '+code,external:true,applyUrl:'https://x.test/job/'+code,expiresTs:old})]);
const A=await page('adm'); await go(A,'#/admin/roles'); await A.waitForSelector('.adm-search textarea');
t('search box takes many lines',await A.locator('.adm-search textarea').count()===1);
await A.fill('.adm-search textarea','R00363424\nR00363427, R00363432\nR00000001'); await A.click('.adm-search button'); await A.waitForSelector('.adm-codes',{timeout:10000});
const bar=await A.textContent('.adm-codes');
t('says 3 of 4 codes found and names the missing one',/3 of 4 codes found/.test(bar)&&/R00000001/.test(bar),bar);
t('says one is already open',/1 of the jobs below is already open/.test(bar),bar);
t('Reopen all button counts the 2 closed ones',/Reopen 2 closed jobs/.test(await A.textContent('.adm-codes .btn')));
t('three cards listed',await A.locator('.adm-card:not(.adm-codes)').count()===3);
await A.click('.adm-codes .btn'); await A.waitForSelector('#dlg-root .dlg'); await A.click('#dlg-root .btn-primary');
await A.waitForFunction(()=>!document.querySelector('[data-action="adm-reopen-all"]'),null,{timeout:10000});
const rows=await sql(`select id,status,(data->>'expiresTs')::bigint e from jobs where id like 'tt%' order by id`);
t('all three are open',rows.every(r=>r.status==='open'),rows);
t('the two reopened got 60 new days',['tt1','tt2'].every(k=>Math.abs(rows.find(r=>r.id===k).e-(Date.now()+60*86400000))<300000),rows);
await go(A,'#/talent'); await A.waitForTimeout(600);
t('Talent page shows the top bar',await A.evaluate(()=>!!document.querySelector('header.nav .nav-actions a[href="#/jobs"]')));
await go(A,'#/admin/roles'); await A.fill('.adm-search textarea','Acc'); await A.click('.adm-search button'); await A.waitForTimeout(500);
t('a plain word search shows no Reopen-all bar',await A.locator('.adm-codes').count()===0);
t('no page errors',errors.length===0,errors);
await browser.close(); process.exit(fails?1:0);
