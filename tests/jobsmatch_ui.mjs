/* The "Your match" card on the static SAP jobs pages (js/jobs-match.js): when it shows, to whom, how it closes, and that it never covers the page */
import path from 'path'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const PORT=process.env.PORT_LIVE||8123, BASE='http://localhost:'+PORT+'/sap-jobs/';
const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };

async function open(url,{vp={width:1280,height:800},init}={}){
  const ctx=await browser.newContext({viewport:vp}); const page=await ctx.newPage();
  page.on('pageerror',e=>{ fails++; console.log('FAIL PAGEERR',e.message); });
  await page.route(/fonts\.googleapis|fonts\.gstatic|googletagmanager/,r=>r.abort());
  if(init)await page.addInitScript(init);
  await page.clock.install();
  await page.goto(url); await page.clock.runFor(100);
  return page;
}
const has=(p)=>p.locator('#match-card').count();

{ const p=await open(BASE);
  t('nothing on arrival',await has(p)===0);
  await p.clock.runFor(14000); t('still nothing before 15 seconds',await has(p)===0);
  await p.clock.runFor(2000); t('the card shows after 15 seconds',await has(p)===1);
  t('it has the example, the sign-up and the sign-in links',await p.locator('#match-card .sap-example').count()===1&&await p.getAttribute('#match-card .lp-btn','href')==='/#/register/c'&&await p.getAttribute('#match-card .mp-alt a','href')==='/#/login');
  const box=await p.evaluate(()=>{const r=document.querySelector('#match-card').getBoundingClientRect();return{share:r.width*r.height/(innerWidth*innerHeight),right:innerWidth-r.right,bottom:innerHeight-r.bottom,lock:getComputedStyle(document.body).overflow,focus:document.activeElement===document.body};});
  t('a corner card: small, page still scrolls, focus not taken',box.share<0.2&&box.right<40&&box.bottom<40&&box.lock!=='hidden'&&box.focus,box);
  await p.click('#match-card .mp-x'); t('the close button removes it',await has(p)===0);
  await p.reload(); await p.clock.runFor(20000); t('once per visit: not again after reload',await has(p)===0);
}
{ const p=await open(BASE+'?match=1'); t('preview flag opens it at once',await has(p)===1);
  await p.keyboard.press('Escape'); t('Escape closes it',await has(p)===0); }
{ const p=await open(BASE,{vp:{width:1280,height:500}});
  await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight)); await p.waitForTimeout(150); await p.clock.runFor(100);
  t('scrolling half way down also shows it',await has(p)===1); }
{ const p=await open(BASE,{init:()=>localStorage.setItem('sb-test-auth-token',JSON.stringify({access_token:'x'}))});
  await p.clock.runFor(20000); t('signed-in people never see it',await has(p)===0); }
{ const p=await open(BASE,{init:()=>sessionStorage.setItem('arnour_dash_match_seen','1')});
  await p.clock.runFor(20000); t('not shown again to someone who saw the dashboard match card this visit',await has(p)===0); }
{ const p=await open(BASE+'?match=1',{vp:{width:360,height:640}});
  const m=await p.evaluate(()=>{const r=document.querySelector('#match-card').getBoundingClientRect();return{h:r.height/innerHeight,w:r.width,over:document.documentElement.scrollWidth-innerWidth,list:getComputedStyle(document.querySelector('#match-card .sap-ex-list')).display};});
  t('phone: a short bottom card, under 40% of a small screen, no sideways scroll',m.h<0.4&&m.w<=344&&m.over<=0&&m.list==='none',m); }
await browser.close();
console.log(fails?'FAILS '+fails:'ALL PASSED');
process.exit(fails?1:0);
