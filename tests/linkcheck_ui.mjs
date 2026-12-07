/* Release 66: Admin > Import jobs > "Daily link check" shows what the daily check sees, and says so plainly when SQL release 66 has not been run */
import {createRequire} from 'module'; import fs from 'fs';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1200,height:900}});
await p.route('**/fonts.googleapis.com/**',r=>r.abort());
const FAKE_BACKEND=`APP.backend=APP.backend||{isAdmin:true,profile:{},rpc:function(fn,a){window.__calls=(window.__calls||[]);window.__calls.push([fn,a]);
 if(fn==='admin_linkcheck'){ if(window.__lc==='fail') return Promise.reject(new Error('function admin_linkcheck does not exist')); return Promise.resolve(window.__lcdata); }
 if(fn==='admin_overview')return Promise.resolve({openReports:0});if(fn==='admin_jobs')return Promise.resolve([]);return Promise.resolve({});}};`;
let f=0; const t=(n,ok,x)=>{console.log(ok?'ok  ':'FAIL',n,ok?'':JSON.stringify(x||'')); if(!ok)f++;};
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:'+(process.env.PORT_DEMO||8124)+'/index.html'); await p.waitForSelector('.hero');
await p.evaluate(FAKE_BACKEND);
await p.evaluate(()=>{ window.__lcdata={total:140,live:96,unknown:31,never:11,waiting:2,lastCheckedAt:new Date(Date.now()-3600*1000).toISOString(),closedToday:3,
  waitingList:[{id:'x-1',title:'SAP FICO Lead',host:'careers.cognizant.com',misses:1},{id:'x-2',title:'ABAP Dev',host:'www.pwc.com',misses:1}],
  cantCheck:[{host:'jobsapi.ceipal.com',n:15,note:'no check for this site yet'},{host:'careers.ibm.com',n:4,note:'looks open but not certain'}],
  recent:[{ts:new Date().toISOString(),kind:'closed',title:'Gone Role',host:'careers.cognizant.com',id:'x-3'},{ts:new Date().toISOString(),kind:'reopened',title:'Back Role',host:'www.pwc.com',id:'x-4'}]}; });
await p.addScriptTag({content:fs.readFileSync(process.env.ARNOUR_DEMO+'/js/report.js','utf8')});
await p.addScriptTag({content:fs.readFileSync(process.env.ARNOUR_DEMO+'/js/admin.js','utf8')});
await p.evaluate(()=>{location.hash='#/admin/import';}); await p.waitForTimeout(700);
const main=()=>p.locator('.adm-main').innerText();
let m=await main();
t('the card is there, below the Close box',/Close jobs that left the career site[\s\S]*Daily link check/.test(m),m);
t('the rule is explained in plain words',/gone on 2 checks in a row[\s\S]*is closed/.test(m)&&/Jobs you close in Jobs are never opened again/.test(m),m);
t('totals line',/140 open imported jobs/.test(m)&&/96 seen on the career site/.test(m)&&/2 gone once/.test(m)&&/31 cannot be checked/.test(m)&&/11 not checked yet/.test(m),m);
t('last check and the daily limit are shown',/Last check/.test(m)&&/3 closed in the last 24 hours \(limit 12\)/.test(m),m);
t('gone-once roles are listed with their site',/Gone once[\s\S]*SAP FICO Lead[\s\S]*careers\.cognizant\.com/.test(m)&&/ABAP Dev/.test(m),m);
t('sites that cannot be checked are listed with counts and reasons',/Cannot be checked[\s\S]*jobsapi\.ceipal\.com: 15 jobs[\s\S]*no check for this site yet/.test(m)&&/careers\.ibm\.com: 4 jobs/.test(m),m);
t('closed and reopened roles are listed',/Closed: Gone Role/.test(m)&&/Reopened: Back Role/.test(m),m);
t('the data was asked for once',await p.evaluate(()=>window.__calls.filter(x=>x[0]==='admin_linkcheck').length)===1);
/* SQL not run yet: a fresh page whose backend refuses admin_linkcheck */
const p2=await b.newPage({viewport:{width:1200,height:900}}); await p2.route('**/fonts.googleapis.com/**',r=>r.abort()); p2.on('pageerror',e=>errs.push(e.message));
await p2.goto('http://localhost:'+(process.env.PORT_DEMO||8124)+'/index.html'); await p2.waitForSelector('.hero');
await p2.evaluate(FAKE_BACKEND); await p2.evaluate(()=>{ window.__lc='fail'; });
await p2.addScriptTag({content:fs.readFileSync(process.env.ARNOUR_DEMO+'/js/report.js','utf8')}); await p2.addScriptTag({content:fs.readFileSync(process.env.ARNOUR_DEMO+'/js/admin.js','utf8')});
await p2.evaluate(()=>{location.hash='#/admin/import';}); await p2.waitForTimeout(700); m=await p2.locator('.adm-main').innerText();
t('SQL 66 not run: plain message, the rest of the page still works',/SQL release 66 has not been run/.test(m)&&/Close jobs that left the career site/.test(m)&&await p2.locator('[data-action=adm-cls-check]').count()===1,m);
console.log(errs.length?'PAGEERR '+errs.join(' | '):'no page errors');
console.log(f?f+' FAILED':'all passed'); await b.close(); process.exit(f||errs.length?1:0);
