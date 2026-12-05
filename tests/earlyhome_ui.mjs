/* First visit: the home page is drawn at once, before the data arrives; the database numbers fill in later.
   Returning (signed-in), email-link and other-page visits keep the logo screen until the data is here. */
import {makeBackend} from './harness.mjs';
import fs from 'fs'; import path from 'path'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const be=await makeBackend(); const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const ORIGIN='http://localhost:'+(process.env.PORT_LIVE||8123);
const DELAY=2500;
async function open(init){
  const ctx=await browser.newContext({viewport:{width:1280,height:800}});
  const p=await ctx.newPage();
  await p.exposeFunction('__sb',async(...a)=>{ await new Promise(r=>setTimeout(r,DELAY)); return be.handle(...a); });
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  if(init) await p.addInitScript(init);
  return p;
}
const state=(p)=>p.evaluate(()=>({splash:!!document.querySelector('#app .live-splash'),hero:!!document.querySelector('#app .hero h1'),proof:(document.querySelector('.hero-proof')||{}).textContent||'',link:(document.querySelector('.hero-browse')||{}).textContent||'',ready:!!(window.APP&&APP.backend&&APP.backend.ready),y:window.scrollY}));

/* 1. first visit */
{
  const p=await open();
  await p.goto(ORIGIN+'/',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#app .hero h1',{timeout:1500}).catch(()=>{});
  const s1=await state(p);
  t('first visit: the home page is drawn before the data has arrived',s1.hero&&!s1.ready,s1);
  t('first visit: no logo screen is covering the home page',!s1.splash,s1);
  t('first visit: no database numbers shown yet (no "0 open roles")',!/professionals/.test(s1.proof)&&!/\d/.test(s1.link)&&/SAP products/.test(s1.proof),[s1.proof,s1.link]);
  await p.evaluate(()=>window.scrollTo(0,500)); const y0=(await state(p)).y;
  t('the page can be scrolled before the data arrives',y0>200,y0);
  await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:15000}); await p.waitForTimeout(500);
  const s2=await state(p);
  t('after the data arrives the numbers appear',/Browse \d+ SAP jobs/.test(s2.link),[s2.proof,s2.link]);
  t('the scroll position is kept when the data fills in',Math.abs(s2.y-y0)<40,[y0,s2.y]);
  t('no "Companies on Arnour" section on the home page (hidden until there are enough employers)',!(await p.evaluate(()=>/Companies on Arnour/.test(document.body.innerText)||!!document.querySelector('#app .logo-row'))));
  t('home page: headline says jobs; browse and create buttons for professionals; small company line; no big cards',await p.evaluate(()=>{const b=document.body.innerText;const h=document.querySelector('.hero h1').textContent;return /Find SAP jobs that match your modules/.test(h)&&/I'm a company/.test(b)&&!/I'm hiring/.test(b)&&!/Fresh from the community/.test(b)&&!document.querySelector('.hero-card')&&!!document.querySelector('.hero-browse')&&!document.querySelector('a.hero-browse')&&!!document.querySelector('.hv-list[href="#/jobs"]')&&!!document.querySelector('.hv-dash[href="/sap-jobs-dashboard/"]')&&!!document.querySelector('.nav-market[href="/sap-jobs-dashboard/"]')&&!!document.querySelector('.hero-create[href="#/onboard"]')&&!!document.querySelector('.hero-co a[href="#/onboard-e"]')&&/Middle East/.test(b)}));
  t('home page (2026-12-06): Browse and Create boxes are the same size; the Dashboard half is gold; the Browse box holds only two links (List, Dashboard)',await p.evaluate(()=>{const a=document.querySelector('.hero-one').getBoundingClientRect(),b=document.querySelector('.hero-two').getBoundingClientRect();return Math.abs(a.height-b.height)<1&&Math.abs(a.width-b.width)<1&&getComputedStyle(document.querySelector('.hv-dash')).backgroundColor==='rgb(237, 190, 85)'&&document.querySelectorAll('.hero-one a').length===2;}));
  t('home page (2026-11-20 refresh): no "Why" strip, no closing band, no Mutual Reveal intro or note, three picture cards',await p.evaluate(()=>{const b=document.body.innerText;return !/Why SAP people choose/.test(b)&&!document.querySelector('.cta-band')&&!/Be found for your skills/.test(b)&&!/A reveal cannot be undone, so it only ever/.test(b)&&!/nobody needs a name to judge fit/.test(b)&&/Hidden until you both say yes/.test(b)&&document.querySelectorAll('.mr-stage .mr-mini').length===3&&document.querySelectorAll('.how-card').length===2}));
  t('home page: "Built for the SAP ecosystem" section with the match % example, right after the hero; hero sentence mentions the fit',await p.evaluate(()=>{const sec=document.querySelector('#built-for-sap');const hero=document.querySelector('.hero');return !!sec&&hero.nextElementSibling===sec&&sec.querySelectorAll('.sap-point').length===3&&/86%/.test((sec.querySelector('.sap-ring')||{}).textContent||'')&&/Example/.test(sec.querySelector('.sap-ex-tag').textContent)&&/how well it fits/.test(hero.querySelector('.hero-sub').textContent)}));
  await p.context().close();
}
/* 2. went to another page before the data arrived */
{
  const p=await open();
  await p.goto(ORIGIN+'/',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#app .hero h1',{timeout:1500}).catch(()=>{});
  await p.evaluate(()=>{location.hash='#/jobs'}); await p.waitForTimeout(300);
  const s=await state(p);
  t('opening another page early shows the logo screen until the data is here',s.splash&&!s.ready,s);
  await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:15000}); await p.waitForTimeout(500);
  const h=await p.evaluate(()=>({hash:location.hash,splash:!!document.querySelector('#app .live-splash'),text:document.querySelector('#main')?document.querySelector('#main').innerText.slice(0,200):''}));
  t('then that page is shown, with the data',h.hash==='#/jobs'&&!h.splash&&h.text.length>20,h);
  await p.context().close();
}
/* 3. a saved sign-in keeps the logo screen */
{
  const p=await open(()=>{ localStorage.setItem('sb-test-auth-token','{"x":1}'); });
  await p.goto(ORIGIN+'/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(700);
  const s=await state(p);
  t('a saved sign-in keeps the logo screen (not the public home page)',s.splash&&!s.hero&&!s.ready,s);
  await p.context().close();
}
/* 4. a link from an email keeps the logo screen */
{
  const p=await open();
  await p.goto(ORIGIN+'/?code=abc123',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(700);
  const s=await state(p);
  t('an email or sign-in link keeps the logo screen',s.splash&&!s.hero&&!s.ready,s);
  await p.context().close();
}
/* 5. any other page keeps the logo screen */
{
  const p=await open();
  await p.goto(ORIGIN+'/#/jobs',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(700);
  const s=await state(p);
  t('opening a page other than the home page keeps the logo screen',s.splash&&!s.hero&&!s.ready,s);
  await p.context().close();
}
/* 6. the data cannot load (a blocked network): the home page stays with a notice; other pages show the error screen */
async function openFailing(){
  const ctx=await browser.newContext({viewport:{width:390,height:800}});
  const p=await ctx.newPage();
  await p.exposeFunction('__sb',async()=>{ await new Promise(r=>setTimeout(r,600)); throw new Error('net::ERR_CERT_AUTHORITY_INVALID'); });
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  return p;
}
{
  const p=await openFailing();
  await p.goto(ORIGIN+'/',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500);
  const s=await p.evaluate(()=>{ const b=document.querySelector('.boot-fail'); const r=b&&b.getBoundingClientRect(); return {hero:!!document.querySelector('#app .hero h1'),err:/could not reach Arnour/.test(document.getElementById('app').innerText),bar:b?b.innerText:'',btn:!!(b&&b.querySelector('button')),fits:!!r&&r.left>=0&&r.right<=innerWidth&&r.top>=0}; });
  t('data fails on a first visit: the home page stays on screen',s.hero&&!s.err,s);
  t('data fails: a notice with a Try again button shows, and fits a phone screen',/could not load/.test(s.bar)&&s.btn&&s.fits,s);
  await p.evaluate(()=>{location.hash='#/jobs'}); await p.waitForTimeout(300);
  const s2=await p.evaluate(()=>({err:/could not reach Arnour/.test(document.getElementById('app').innerText),net:/another network/.test(document.getElementById('app').innerText),bar:!!document.querySelector('.boot-fail')}));
  t('data fails: opening another page shows the error screen (with the network hint) and removes the notice',s2.err&&s2.net&&!s2.bar,s2);
  await p.context().close();
}
{
  const p=await openFailing();
  await p.goto(ORIGIN+'/#/jobs',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500);
  const s=await p.evaluate(()=>({err:/could not reach Arnour/.test(document.getElementById('app').innerText),bar:!!document.querySelector('.boot-fail')}));
  t('data fails on any other page: the error screen shows as before',s.err&&!s.bar,s);
  await p.context().close();
}
await browser.close();
console.log(fails?'FAILS '+fails:'ALL PASSED'); process.exit(fails?1:0);
