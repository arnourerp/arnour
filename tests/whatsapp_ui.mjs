/* WhatsApp contact (Arnour-only number): a "WhatsApp" link in the app footer and the three landing-page footers,
   a Contact section on the About page, contactPoint in the Google organisation data, WhatsApp only (no tel: link),
   and a tap on the footer link is counted anonymously as wa:foot. */
import {makeBackend} from './harness.mjs';
import fs from 'fs'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const ROOT=process.env.ARNOUR_ROOT;
const be=await makeBackend(); const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const ORIGIN='http://localhost:'+(process.env.PORT_LIVE||8123);
const WA=/^https:\/\/wa\.me\/971509886177\?text=Hi%20Arnour%2C%20I%20have%20a%20question%20about%20$/;

/* 1. static pages (files) */
for (const f of ['about','sap-consultants','sap-jobs']) {
  const html=fs.readFileSync(ROOT+'/'+f+'/index.html','utf8');
  const foot=(html.match(/<footer class="lp-foot">.*?<\/footer>/s)||[''])[0];
  const m=foot.match(/<a href="([^"]+)"[^>]*>WhatsApp<\/a>/);
  t(f+': footer has the WhatsApp link to the Arnour number',!!m&&WA.test(m[1]),foot.slice(-300));
  t(f+': the link opens in a new tab safely',/target="_blank" rel="noopener noreferrer"/.test(foot));
  t(f+': no tel: link on the page',!/href="tel:/.test(html));
}
{
  const html=fs.readFileSync(ROOT+'/about/index.html','utf8');
  const sec=(html.match(/<section><h2>Contact<\/h2>.*?<\/section>/s)||[''])[0];
  t('about: Contact section shows the number and the e-mail',/\+971 50 988 6177/.test(sec)&&/contact@arnour\.com/.test(sec)&&/wa\.me\/971509886177/.test(sec),sec);
}
{
  const html=fs.readFileSync(ROOT+'/index.html','utf8');
  const ld=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  const org=ld['@graph'].find(x=>x['@type']==='Organization');
  t('organisation data has a contactPoint with the number and e-mail',!!org.contactPoint&&org.contactPoint.telephone==='+971509886177'&&org.contactPoint.email==='contact@arnour.com',org.contactPoint);
}

/* 2. app footer: link, new tab, tap counted */
{
  const calls=[];
  const ctx=await browser.newContext({viewport:{width:1280,height:800}});
  await ctx.route('https://wa.me/**',r=>r.fulfill({contentType:'text/html',body:'<html><body>wa</body></html>'}));
  const p=await ctx.newPage();
  await p.exposeFunction('__sb',async(...a)=>{ calls.push(JSON.stringify(a).slice(0,400)); return be.handle(...a); });
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.goto(ORIGIN+'/#/terms',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('.site-footer a[data-wa="foot"]',{timeout:15000});
  const a=await p.evaluate(()=>{const e=document.querySelector('.site-footer a[data-wa="foot"]');return {href:e.getAttribute('href'),target:e.target,rel:e.rel,text:e.textContent,title:e.title,nav:[].map.call(document.querySelectorAll('.site-footer nav a'),x=>x.textContent)};});
  t('app footer: WhatsApp link to the Arnour number with a first line typed',WA.test(a.href)&&a.text==='WhatsApp',a);
  t('app footer: new tab, noopener, number in the tooltip',a.target==='_blank'&&/noopener/.test(a.rel)&&/\+971 50 988 6177/.test(a.title),a);
  t('app footer: Contact (e-mail) and Report a problem are still there',a.nav.includes('Contact')&&a.nav.includes('Report a problem'),a.nav);
  t('app footer: no tel: link',await p.evaluate(()=>!document.querySelector('a[href^="tel:"]')));
  await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:15000});
  const before=calls.filter(c=>/track_usage/.test(c)&&/wa:foot/.test(c)).length;
  const [pop]=await Promise.all([ctx.waitForEvent('page',{timeout:5000}).catch(()=>null),p.click('.site-footer a[data-wa="foot"]')]);
  await p.waitForTimeout(600);
  t('a tap is counted once as wa:foot',calls.filter(c=>/track_usage/.test(c)&&/wa:foot/.test(c)).length===before+1,calls.filter(c=>/track_usage/.test(c)));
  t('the tap opens WhatsApp in a new tab and leaves the site page where it was',!!pop&&/wa\.me\/971509886177/.test(pop.url())&&/#\/terms/.test(p.url()),pop&&pop.url());
  t('the admin label reads plainly',await p.evaluate(()=>APP.adminUsageLabel?APP.adminUsageLabel('wa:foot')==='Tapped WhatsApp (footer)':true));
  await ctx.close();
}
await browser.close(); be.close&&be.close();
console.log(fails?('FAILED '+fails):'ALL OK'); process.exit(fails?1:0);
