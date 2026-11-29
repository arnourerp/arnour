/* A site file that does not arrive: the page reloads once by itself, then shows a Reload button and records it for Admin → Health;
   optional files may be blocked without harm; the e-mail scanner message is not recorded. */
import {makeBackend} from './harness.mjs';
import fs from 'fs'; import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const MOCK=fs.readFileSync(process.env.ARNOUR_TESTS+'/mock-client.js','utf8');
const be=await makeBackend(); const browser=await chromium.launch();
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,x!==undefined?JSON.stringify(x).slice(0,300):'');}else console.log('ok  ',n); };
const ORIGIN='http://localhost:'+(process.env.PORT_LIVE||8123);
async function open(file, how, times){
  const ctx=await browser.newContext(); const p=await ctx.newPage();
  const seen={loads:0, hits:0, logged:[], rpc:[], errors:[]};
  p.on('pageerror',e=>seen.errors.push(e.message));
  p.on('framenavigated',f=>{ if(f===p.mainFrame()) seen.loads++; });
  await p.exposeFunction('__sb',async(...a)=>{ seen.rpc.push(JSON.stringify(a)); return be.handle(...a); });
  await p.route('**/js/vendor/supabase.js*',r=>r.fulfill({contentType:'application/javascript',body:MOCK}));
  await p.route('**/fonts.googleapis.com/**',r=>r.abort());
  await p.route('**/rest/v1/rpc/log_client_error',r=>{ seen.logged.push(r.request().postData()||''); r.fulfill({status:200,body:'null',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}}); });
  if(file) await p.route('**/js/'+file+'*',r=>{ seen.hits++; if(seen.hits>times) return r.fallback(); return how==='cut'?r.fulfill({contentType:'application/javascript',body:'(function(){ var a = {'}):r.abort(); });
  await p.goto(ORIGIN+'/#/welcome').catch(()=>{});
  await p.waitForTimeout(2500);
  return {p,ctx,seen};
}
const welcome=p=>p.evaluate(()=>!!document.querySelector('.wl-hero'));
const broken=p=>p.evaluate(()=>/did not load completely/.test(document.body.innerText)&&!!document.querySelector('#app button'));
/* one failure: the automatic reload is enough */
for(const [f,how] of [['views-public.js','abort'],['catalog.js','abort'],['views-public.js','cut'],['main.js','abort']]){
  const {p,ctx,seen}=await open(f,how,1);
  t(f+' ('+how+') missing once: the page reloads by itself and works',await welcome(p)&&seen.hits===2,seen);
  await ctx.close();
}
/* failing every time: one reload only, then the button */
for(const f of ['views-public.js','core.js']){
  const {p,ctx,seen}=await open(f,'abort',99);
  t(f+' always missing: Reload button after exactly one automatic try',await broken(p)&&seen.hits===2,seen);
  t(f+' always missing: recorded once for Health, with the file name',seen.logged.length===1&&seen.logged[0].includes('A site file did not load: '+f.replace('.js','')),seen.logged);
  await ctx.close();
}
/* optional files may be blocked */
for(const f of ['consent.js','attribution.js','report.js','feedback.js','certs.js']){
  const {p,ctx,seen}=await open(f,'abort',99);
  t(f+' blocked: the site still opens, no reload',await welcome(p)&&seen.hits===1,seen);
  await ctx.close();
}
/* the e-mail link scanner message is dropped, a real error is still recorded */
{
  const {p,ctx,seen}=await open(null);
  await p.waitForFunction(()=>window.APP&&APP.backend&&APP.backend.ready,null,{timeout:15000});
  await p.evaluate(()=>{ Promise.reject('Object Not Found Matching Id:2, MethodName:update, ParamCount:4'); Promise.reject(new Error('real_test_error')); });
  await p.waitForTimeout(1500);
  const sent=seen.rpc.filter(c=>c.includes('log_client_error'));
  t('scanner message not recorded, real error recorded',sent.some(c=>c.includes('real_test_error'))&&!sent.some(c=>c.includes('Object Not Found')),sent);
  await ctx.close();
}
await browser.close(); console.log(fails?fails+' FAILED':'all passed'); process.exit(fails?1:0);
