/* Product-only requirements on job roles (2026-12-03): every role type except Functional may ask for a product alone ("Product only");
   a Functional role must name a module. Live mode with the mock database. */
import {makeBackend} from './harness.mjs';
import fs from 'fs'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const be=await makeBackend(); const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,500):'');}else console.log('ok  ',n); };
const BASE='http://localhost:'+(process.env.PORT_LIVE||8123)+'/index.html';
const U={emp:'aaaaaaaa-0000-0000-0000-000000000001'};
be.users['emp@t.com']={id:U.emp,email:'emp@t.com',password:'passpass1',confirmed:true,meta:{role:'employer'},token:'temp'};
await be.db.query('insert into auth.users(id,email) values ($1,$2)',[U.emp,'emp@t.com']);
await be.db.exec(`reset role; select set_config('request.jwt.claim.sub','${U.emp}',false); set role authenticated;`);
await be.db.query(`select claim_profile($1,$2::jsonb) x`,['employer',JSON.stringify({name:'Acme Retail',country:'ae',city:'Dubai',anon:false,industry:'Retail & Consumer Goods (FMCG)',size:'201-500',contactName:'Hana',contactTitle:'HR',sapSystems:['s4onprem'],companyType:'customer'})]);
await be.db.exec('reset role');
async function page(){
  const ctx=await browser.newContext({viewport:{width:1280,height:1200}});
  await ctx.addInitScript(([id,em])=>{ try{ if(!localStorage.getItem('mock-session')) localStorage.setItem('mock-session',JSON.stringify({access_token:'x',user:{id,email:em,user_metadata:{role:'employer'}}})); }catch(e){} },[U.emp,'emp@t.com']);
  const p=await ctx.newPage(); const errors=[]; p.errors=errors; p.on('pageerror',e=>errors.push(e.message));
  await p.exposeFunction('__sb',be.handle);
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.route('**/.netlify/functions/jd-parse',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({configured:false})}));
  await p.goto(BASE); await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:10000}); return p;
}
const go=async(p,h)=>{ await p.evaluate(x=>{location.hash=x},h); await p.waitForTimeout(500); };
const sql=async(s,a)=>(await be.db.query(s,a)).rows;
const MUSTCARD='.jw-step[data-step="2"] .req-list:not(.nice-list) .req-card';

/* the helper functions */
{ const p=await page();
  t('rtProductLevel: Functional only is excluded',await p.evaluate(()=>['architect','delivery','basis','junior','technical','support','keyuser'].every(r=>APP.rtProductLevel(r)===true)&&APP.rtProductLevel('functional')===false&&APP.rtProductLevel('')===false));
  t('the catalogue name for a product-only row is not "Any module"',await p.evaluate(()=>APP.skillName('s4onprem','*')==='Product only'));
  await p.context().close(); }

/* Technical: "Product only" chip, summary shows the product alone, role publishes with a '*' row */
{ const p=await page(); await go(p,'#/e/jobs/new'); await p.waitForSelector('form[data-form=job-post]');
  await p.fill('input[name=title]','SAP Basis-free Technical role'); await p.selectOption('select[name=roleType]','technical');
  await p.click('.publish-bar button[type=submit]'); await p.waitForTimeout(500);
  t('technical: the Product only chip is offered',await p.evaluate((c)=>!!document.querySelector(c+' .mchip[data-mid="*"]')&&/Product only/.test(document.querySelector(c+' .mchip[data-mid="*"]').textContent),MUSTCARD));
  t('technical: the form explains that a product alone is fine',await p.evaluate(()=>/Product only/.test(document.querySelector('.jw-step[data-step="2"] .box-must').textContent)));
  t('technical: the empty product row starts as Product only (already ticked)',await p.evaluate((c)=>document.querySelector(c+' .mchip[data-mid="*"]').classList.contains('on'),MUSTCARD));
  await p.click(MUSTCARD+' .mchip[data-mid=fi]'); await p.waitForTimeout(400);
  t('technical: ticking a module replaces Product only',await p.evaluate((c)=>!document.querySelector(c+' .mchip[data-mid="*"]').classList.contains('on')&&document.querySelector(c+' .mchip[data-mid=fi]').classList.contains('on'),MUSTCARD));
  await p.click(MUSTCARD+' .mchip[data-mid="*"]'); await p.waitForTimeout(500);
  t('technical: summary names the product without "any module"',await p.evaluate(()=>{ const x=document.querySelector('#req-summary').textContent; return /S\/4/.test(x)&&!/any module/i.test(x); }),await p.evaluate(()=>document.querySelector('#req-summary').textContent));
  await p.click('.publish-bar button[type=submit]'); await p.waitForTimeout(500);
  t('technical: step 3 is reached',await p.evaluate(()=>APP.state.jobStep===3));
  await p.click('.publish-bar button[type=submit]'); await p.waitForTimeout(1200);
  const rows=await sql(`select data->'requires' r from jobs where data->>'title'='SAP Basis-free Technical role'`);
  t('technical: the role was published with a product-only requirement',rows.length===1&&rows[0].r.length===1&&rows[0].r[0].moduleId==='*',rows);
  await p.context().close(); }

/* Functional: no chip; a product alone is refused with a clear message; a module is accepted */
{ const p=await page(); await go(p,'#/e/jobs/new'); await p.waitForSelector('form[data-form=job-post]');
  await p.fill('input[name=title]','SAP Functional role'); await p.selectOption('select[name=roleType]','functional');
  await p.click('.publish-bar button[type=submit]'); await p.waitForTimeout(500);
  t('functional: no Product only chip',await p.evaluate((c)=>!document.querySelector(c+' .mchip[data-mid="*"]')&&document.querySelectorAll(c+' .mchip').length>5,MUSTCARD));
  t('functional: the module search box is still there',await p.evaluate((c)=>!!document.querySelector(c+' input[data-mod-q]'),MUSTCARD));
  await p.evaluate(()=>{ const d=APP.jobNewDraft; d.requires=[{productId:'s4onprem',moduleId:'*',projects:0}]; APP._formSyncSkip=['job-post']; APP.render(); }); await p.waitForTimeout(300);
  await p.click('.publish-bar button[type=submit]'); await p.waitForTimeout(500);
  t('functional: a product-only requirement stops step 2',await p.evaluate(()=>APP.state.jobStep===2),await p.evaluate(()=>APP.state.jobStep));
  const msg=await p.evaluate(()=>(document.querySelector('#toast-root, .toast')||{}).textContent||document.body.innerText);
  t('functional: the message asks for a module for the product',/Pick at least one module for/.test(msg),msg.slice(0,200));
  await p.click(MUSTCARD+' .mchip[data-mid=fi]'); await p.waitForTimeout(250);
  t('functional: ticking a module replaces the product-only row',await p.evaluate(()=>{ const r=APP.jobNewDraft.requires; return r.length===1&&r[0].moduleId==='fi'; }),await p.evaluate(()=>APP.jobNewDraft.requires));
  await p.click('.publish-bar button[type=submit]'); await p.waitForTimeout(500);
  t('functional: with a module the form moves on to step 3',await p.evaluate(()=>APP.state.jobStep===3));
  await p.context().close(); }

/* the role page shows only the product for a product-only requirement */
{ const p=await page();
  await sql(`update jobs set data=jsonb_set(data,'{requires}','[{"productId":"s4onprem","moduleId":"*"}]'::jsonb) where data->>'title'='SAP Basis-free Technical role'`);
  const id=(await sql(`select id from jobs where data->>'title'='SAP Basis-free Technical role'`))[0].id;
  await p.evaluate(()=>APP.backend&&APP.backend.reload&&APP.backend.reload()); 
  await go(p,'#/e/jobs/'+id); await p.waitForTimeout(800);
  const txt=await p.evaluate(()=>document.body.innerText);
  t('the role page does not say "Any module"',!/Any module/i.test(txt)&&!/Product only\b.*Product only/.test(txt),txt.slice(0,300));
  await p.context().close(); }

console.log(fails?('FAILS '+fails):'ALL PASSED'); await browser.close(); await be.close?.(); process.exit(fails?1:0);
