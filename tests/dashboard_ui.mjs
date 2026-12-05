/* SAP jobs dashboard (/sap-jobs-dashboard/): reads live jobs with the public key, falls back to the saved snapshot, cross-filters, resets, shares clean links, and has its own preview picture */
import fs from 'fs'; import path from 'path'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const ROOT=process.env.ARNOUR_ROOT, PORT=process.env.PORT_LIVE||8123;
const URL0='http://localhost:'+PORT+'/sap-jobs-dashboard/';
const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const html=fs.readFileSync(path.join(ROOT,'sap-jobs-dashboard/index.html'),'utf8');

/* ---- the files ---- */
t('page has a title, description and canonical-style share tags',/<title>[^<]{10,}<\/title>/.test(html)&&/property="og:title"/.test(html)&&/name="twitter:card"/.test(html));
t('share picture is the dedicated dashboard picture, with size',/og:image" content="https:\/\/arnour\.com\/assets\/og-dashboard\.png"/.test(html)&&/og:image:width" content="1200"/.test(html)&&/og:image:height" content="630"/.test(html)&&/twitter:image" content="https:\/\/arnour\.com\/assets\/og-dashboard\.png"/.test(html));
const png=fs.readFileSync(path.join(ROOT,'assets/og-dashboard.png'));
t('og-dashboard.png is a 1200x630 PNG under 600 KB',png.slice(1,4).toString()==='PNG'&&png.readUInt32BE(16)===1200&&png.readUInt32BE(20)===630&&png.length<600000,[png.readUInt32BE(16),png.readUInt32BE(20),png.length]);
t('every local file the page uses is an absolute address that exists',[...html.matchAll(/(?:src|href)="(\/[^"?#]+)/g)].map(m=>m[1]).filter(p=>!p.startsWith('//')).every(p=>fs.existsSync(path.join(ROOT,p.endsWith('/')?p+'index.html':p))),[...html.matchAll(/(?:src|href)="(\/[^"?#]+)/g)].map(m=>m[1]).filter(p=>!fs.existsSync(path.join(ROOT,p.endsWith('/')?p+'index.html':p))));
t('sitemap lists the dashboard page',/<loc>https:\/\/arnour\.com\/sap-jobs-dashboard\/<\/loc>/.test(fs.readFileSync(path.join(ROOT,'sitemap.xml'),'utf8')));
t('the SAP jobs page links to the dashboard',/href="\/sap-jobs-dashboard\/"/.test(fs.readFileSync(path.join(ROOT,'sap-jobs/index.html'),'utf8')));

async function open(route){
  const ctx=await browser.newContext({viewport:{width:1280,height:900}}); const page=await ctx.newPage();
  page.__rpc=[]; page.__err=[];
  page.on('pageerror',e=>{ fails++; page.__err.push(e.message); console.log('FAIL PAGEERR',e.message); });
  await page.route('**/fonts.googleapis.com/**',r=>r.abort()); await page.route('**/fonts.gstatic.com/**',r=>r.abort());
  await page.route('**/www.googletagmanager.com/**',r=>r.abort());
  await page.route('**/rest/v1/rpc/list_jobs_light',async r=>{ page.__rpc.push({m:r.request().method(),k:r.request().headers()['apikey'],auth:r.request().headers()['authorization']}); await route(r); });
  return page;
}
const kpi=(p)=>p.evaluate(()=>document.querySelector('#fcount').textContent.trim());

/* ---- 1. the live read fails: the saved snapshot is shown, and says so ---- */
{ const p=await open(r=>r.fulfill({status:500,body:'x'}));
  await p.goto(URL0); await p.waitForSelector('.row',{timeout:8000});
  t('live read sent the public key only (no login token)',p.__rpc.length===1&&p.__rpc[0].m==='POST'&&/^sb_publishable_/.test(p.__rpc[0].k||'')&&!p.__rpc[0].auth,p.__rpc);
  t('fallback: snapshot data, status line says preview snapshot',/Preview snapshot/.test(await p.textContent('#status')),await p.textContent('#status'));
  t('count shows the whole snapshot',/^257\s+of 257 jobs/.test(await kpi(p)),await kpi(p));
  /* cross-filter */
  const before=await kpi(p);
  await p.locator('#c-country .row').first().click(); await p.waitForTimeout(200);
  const after=await kpi(p);
  t('clicking a country row filters the jobs (count drops, url keeps the choice)',after!==before&&/^\d+\s+of 257/.test(after)&&/country=/.test(await p.evaluate(()=>location.search)),[before,after,await p.evaluate(()=>location.search)]);
  t('the clicked row is marked pressed',await p.locator('.row[aria-pressed=true]').count()>=1);
  /* reset */
  const rst=p.locator('#c-country .rst'); t('reset icon appears on the card once a choice is made',await rst.count()===1);
  await rst.click(); await p.waitForTimeout(200);
  t('reset brings every job back',/^257\s+of 257/.test(await kpi(p)),await kpi(p));
  t('card headers carry only the title and the reset button (no sub-lines, no "selected" pill)',await p.evaluate(()=>[...document.querySelectorAll('.card')].every(c=>!c.querySelector('header .sub,header .hint,header p')&&c.querySelector('header h3'))&&!/\bselected\b/.test(document.querySelector('#grid').innerText)));
  t('the match box is a pop-up button, not a block on the page',await p.locator('#matchBtn').count()===1&&await p.locator('#mm[hidden]').count()===1);
  await p.locator('#matchBtn').click(); await p.waitForTimeout(250);
  t('the "Your match" pop-up opens',await p.evaluate(()=>!document.querySelector('#mm').hidden));
  /* tooltip never says null */
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.locator('.row .bar').first().hover(); await p.waitForTimeout(200);
  t('tooltip has no "null" or "NaN"',!/null|NaN|undefined/.test(await p.evaluate(()=>document.querySelector('#tip').innerText)));
  t('no personal data or tokens in the address',!/token|secret|apikey/i.test(await p.evaluate(()=>location.href)));
  t('page loaded without errors',p.__err.length===0,p.__err);
  await p.context().close(); }

/* ---- 2. the live read works: live rows replace the snapshot, private and sample jobs never show ---- */
{ const rows=[
    {id:'j1',status:'open',title:'S/4HANA Finance Consultant',country:'eg',city:'Cairo',roleType:'functional',extEmployer:'Acme',postedTs:Date.now()-86400000,requires:[{productId:'s4h',moduleId:'FI'}]},
    {id:'j2',status:'open',title:'Basis Admin',country:'ae',city:'Dubai',roleType:'technical',extEmployer:'Beta',postedTs:Date.now()-2*86400000,requires:[{productId:'s4h',moduleId:'BC'}]},
    {id:'j3',status:'open',title:'Secret job',country:'sa',confidential:true,requires:[]},
    {id:'j4',status:'open',title:'Sample job',country:'sa',sample:true,requires:[]},
    {id:'j5',status:'closed',title:'Closed job',country:'sa',requires:[]}];
  const p=await open(r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(rows)}));
  await p.goto(URL0); await p.waitForSelector('.row',{timeout:8000});
  t('live: status says live data',/Live data/.test(await p.textContent('#status')),await p.textContent('#status'));
  t('live: only the two open, public, real jobs are counted',/^2\s+of 2 jobs/.test(await kpi(p)),await kpi(p));
  t('live: confidential, sample and closed jobs never appear',!/Secret job|Sample job|Closed job/.test(await p.evaluate(()=>document.body.innerText)));
  await p.context().close(); }

/* ---- 3. phone width: nothing spills sideways ---- */
{ const p=await open(r=>r.fulfill({status:500,body:'x'}));
  await p.setViewportSize({width:375,height:800}); await p.goto(URL0); await p.waitForSelector('.row',{timeout:8000});
  t('phone width: no sideways scrolling',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]));
  await p.context().close(); }

await browser.close();
console.log(fails?('FAILS '+fails):'ALL OK'); process.exit(fails?1:0);
