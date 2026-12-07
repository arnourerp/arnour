/* Release 66: the daily link checker (netlify/functions/job-link-check.js): what counts as live / gone / unknown on each site, and the safety rules around it */
import {createRequire} from 'module';
const require=createRequire(import.meta.url);
const ROOT=process.env.ARNOUR_ROOT;
const fn=require(ROOT+'/netlify/functions/job-link-check.js'), run=fn._run;
let fails=0; const t=(n,ok,x)=>{ if(!ok){fails++;console.log('FAIL',n,JSON.stringify(x).slice(0,400));} else console.log('ok  ',n); };

/* the pretend web: url -> {status, text, location} ; anything else is a network error */
let WEB={}, hits=[];
const get=async(u)=>{ hits.push(u); const w=WEB[u]; if(!w) return {status:0,location:'',text:'',error:'network'}; return {status:w.status,location:w.location||'',text:w.text||''}; };
let calls=[];
const mkRpc=(due)=>async(secret,f,args)=>{ calls.push([f,args,secret]); if(f==='linkcheck_due') return due; if(f==='linkcheck_report') return {closed:0,reopened:0,held:0}; return null; };
const setup=(web,due)=>{ WEB=web; hits=[]; calls=[]; run.setDeps({get,rpc:mkRpc(due||[]),sleep:async()=>{}}); };
const big=(extra)=>'<html><body>'+'<p>Job description text for the role.</p>'.repeat(200)+(extra||'')+'</body></html>';
const one=async(url,status,web)=>{ setup(web||{}); return run.checkOne({id:'x-1',url,status:status||'open'},{}); };

/* ---- Cognizant and Capgemini: 404 = gone; a real page with an apply button = live ---- */
let u='https://careers.cognizant.com/global-en/jobs/00069774421/sap-fico/';
let r=await one(u,'open',{[u]:{status:200,text:big('<a>Apply now</a>')}}); t('Cognizant live page',r.result==='live'&&r.host==='careers.cognizant.com',r);
r=await one(u,'open',{[u]:{status:404,text:'Not found'}}); t('Cognizant 404 is gone',r.result==='gone'&&r.http==='404',r);
r=await one(u,'open',{[u]:{status:200,text:'<html>tiny</html>'}}); t('Cognizant tiny 200 page is unknown, not live',r.result==='unknown',r);
r=await one(u,'open',{[u]:{status:503,text:''}}); t('a 503 is unknown (site error)',r.result==='unknown'&&/site error/.test(r.note),r);
r=await one(u,'open',{[u]:{status:403,text:''}}); t('a 403 is unknown (refused)',r.result==='unknown'&&/refused/.test(r.note),r);
r=await one(u,'open',{}); t('no answer at all is unknown',r.result==='unknown'&&r.http==='error',r);
u='https://www.capgemini.com/jobs/561792-en_US+sap_btp'; r=await one(u,'open',{[u]:{status:404}}); t('Capgemini 404 is gone',r.result==='gone',r);

/* ---- careers-page.com (also subdomains such as ithr-tech-consulting-fze.careers-page.com) ---- */
u='https://ithr-tech-consulting-fze.careers-page.com/jobs/08237c2c-57f2-473b-a07a-dc53c577d5af';
r=await one(u,'open',{[u]:{status:200,text:'<h1>SAP ABAP</h1> Apply for Position'}}); t('careers-page live: "Apply for Position"',r.result==='live',r);
r=await one(u,'open',{[u]:{status:404,text:'Manatal'}}); t('careers-page 404 is gone',r.result==='gone',r);
r=await one(u,'open',{[u]:{status:200,text:'<h1>Welcome</h1>'}}); t('careers-page 200 without the apply button is unknown',r.result==='unknown',r);
u='https://www.careers-page.com/duncan-ross-management-consultancies/job/3W776WXW'; r=await one(u,'open',{[u]:{status:404}}); t('www.careers-page.com is the same site',r.result==='gone'&&r.host==='www.careers-page.com',r);

/* ---- alfanar: always 200; the apply button decides ---- */
u='https://jobs.alfanar.com/alfanar/job/Riyadh-SAP-Integration-Consultant/1449338533/';
r=await one(u,'open',{[u]:{status:200,text:big('<button>Apply now</button> alfanar')}}); t('alfanar with "Apply now" is live',r.result==='live',r);
r=await one(u,'open',{[u]:{status:200,text:big('alfanar careers')}}); t('alfanar real page without "Apply now" is gone',r.result==='gone'&&r.http==='200',r);
r=await one(u,'open',{[u]:{status:200,text:'<html>loading</html>'}}); t('alfanar tiny page is unknown, not gone',r.result==='unknown',r);
r=await one(u,'open',{[u]:{status:200,text:big('other site entirely')}}); t('a big page that is not alfanar is unknown',r.result==='unknown',r);

/* ---- Workday (DXC, KBR, Valeo ...): the data address ---- */
u='https://dxctechnology.wd1.myworkdayjobs.com/en-US/DXCJobs/job/TUN---ARIANA/SAP-AI-Technical-Consultant_51589137';
const api='https://dxctechnology.wd1.myworkdayjobs.com/wday/cxs/dxctechnology/DXCJobs/job/TUN---ARIANA/SAP-AI-Technical-Consultant_51589137';
r=await one(u,'open',{[api]:{status:200,text:'{"jobPostingInfo":{"id":"x"}}'}}); t('Workday live: asks the data address, not the page',r.result==='live'&&hits[0]===api,[r,hits]);
r=await one(u,'open',{[api]:{status:404,text:'{"errorCode":"S21"}'}}); t('Workday 404 is gone',r.result==='gone',r);
r=await one(u,'open',{[api]:{status:200,text:'{"x":1}'}}); t('Workday 200 with a strange answer is unknown',r.result==='unknown',r);
u='https://dxctechnology.wd1.myworkdayjobs.com/en-US/DXCJobs/job/SAP-Analytics-Cloud--SAC--Planning-Consultant_51594257';
r=await one(u,'open',{'https://dxctechnology.wd1.myworkdayjobs.com/wday/cxs/dxctechnology/DXCJobs/job/SAP-Analytics-Cloud--SAC--Planning-Consultant_51594257':{status:200,text:'{"jobPostingInfo":{}}'}}); t('a Workday link without a location folder works too',r.result==='live',r);
u='https://valeo.wd3.myworkdayjobs.com/en-US/valeo_jobs/job/Cairo/Junior-SAP-ABAP-Developer--Valeo-Service_REQ2026081958';
r=await one(u,'open',{'https://valeo.wd3.myworkdayjobs.com/wday/cxs/valeo/valeo_jobs/job/Cairo/Junior-SAP-ABAP-Developer--Valeo-Service_REQ2026081958':{status:404}}); t('another company on Workday uses its own tenant name',r.result==='gone',r);
r=await one('https://dxctechnology.wd1.myworkdayjobs.com/en-US/DXCJobs','open',{}); t('a Workday link that is not a job is unknown',r.result==='unknown',r);

/* ---- IBM: sent to the closed-job page = gone; 200 = live (never reopens) ---- */
u='https://careers.ibm.com/en_US/careers/JobDetail?jobId=145454';
r=await one(u,'open',{[u]:{status:302,location:'/en_US/closedjob'}}); t('IBM sent to the closed-job page is gone',r.result==='gone',r);
r=await one(u,'open',{[u]:{status:302,location:'/en_US/login'}}); t('IBM sent somewhere else is unknown',r.result==='unknown'&&/redirect/.test(r.note),r);
r=await one(u,'open',{[u]:{status:200,text:'<html></html>'}}); t('IBM 200 is live for an open role',r.result==='live',r);
r=await one(u,'closed',{[u]:{status:200,text:'<html></html>'}}); t('IBM 200 does NOT reopen a closed role (a live page can look empty)',r.result==='unknown'&&/not certain/.test(r.note),r);

/* ---- 404-only sites ---- */
u='https://careers.mullerssolutions.com/careers/sac-sr-consulant'; r=await one(u,'open',{[u]:{status:404}}); t('Müller\'s 404 is gone',r.result==='gone',r);
r=await one(u,'open',{[u]:{status:200,text:'<html>shell</html>'}}); t('Müller\'s 200 is live for an open role',r.result==='live',r);
r=await one(u,'closed',{[u]:{status:200,text:'<html>shell</html>'}}); t('Müller\'s 200 never reopens a closed role',r.result==='unknown',r);

/* ---- PwC: the job list ---- */
const LIST='https://www.pwc.com/m1/en/careers/experienced-jobs.html';
const rows=(n)=>Array.from({length:n},(_,i)=>`{"id":"JOB_POSTING-3-${i}","jobreqid":"${i%2?'7'+(10000+i)+'WD':String(13000+i)}","title":"x"}`).join(',');
const listPage='<script>var jsondata = ['+rows(60)+'];</script>';
const pw=(id)=>'https://www.pwc.com/m1/en/careers/experienced-jobs/description.html?wdjobreqid='+id+'&jobtitle=X&sfreqid='+id+'&wdjd=simple';
setup({[LIST]:{status:200,text:listPage}}); r=await run.checkOne({id:'a',url:pw('13002'),status:'open'},{}); t('PwC: the number is in the list = live',r.result==='live',r);
setup({[LIST]:{status:200,text:listPage}}); let ctx={}; r=await run.checkOne({id:'a',url:pw('13181'),status:'open'},ctx); t('PwC: not in a healthy list = gone',r.result==='gone'&&/job list/.test(r.note),r);
await run.checkOne({id:'b',url:pw('13999'),status:'open'},ctx); t('PwC: the list is read once per run, not once per role',hits.filter(h=>h===LIST).length===1,hits);
setup({[LIST]:{status:200,text:'<script>var jsondata = ['+rows(5)+'];</script>'}}); r=await run.checkOne({id:'a',url:pw('13181'),status:'open'},{}); t('PwC: a list with too few jobs is not trusted (unknown)',r.result==='unknown',r);
setup({[LIST]:{status:403}}); r=await run.checkOne({id:'a',url:pw('13181'),status:'open'},{}); t('PwC: list blocked is unknown',r.result==='unknown',r);
setup({}); r=await run.checkOne({id:'a',url:pw('13181'),status:'open'},{}); t('PwC: list not answering is unknown',r.result==='unknown',r);
setup({[LIST]:{status:200,text:listPage}}); r=await run.checkOne({id:'a',url:pw('13002'),status:'closed'},{}); t('PwC: closed role found in the list reopens (clear signal)',r.result==='live',r);
setup({}); r=await run.checkOne({id:'a',url:'https://www.pwc.com/m1/en/careers/experienced-jobs.html',status:'open'},{}); t('PwC: a link without a job number is unknown',r.result==='unknown',r);

/* ---- sites we cannot read, and addresses we never open ---- */
for(const [h,x] of [['https://jobsapi.ceipal.com/APISource/v3/index.html?job_id=1','CEIPAL'],['https://jobs.smartrecruiters.com/X/1-a','SmartRecruiters'],['https://aiqusolutions.com/vacancies/jb:a','AIQU'],['https://www.accenture.com/ae-en/careers/jobdetails?id=R1','Accenture']]){
  setup({}); r=await run.checkOne({id:'a',url:h,status:'open'},{}); t(x+': no check yet, nothing is even opened',r.result==='unknown'&&/no check for this site/.test(r.note)&&hits.length===0,[r,hits]); }
setup({}); r=await run.checkOne({id:'a',url:'http://careers.cognizant.com/x',status:'open'},{}); t('a plain http link is never opened',r.result==='unknown'&&hits.length===0,r);
setup({}); r=await run.checkOne({id:'a',url:'https://user:pw@careers.cognizant.com/x',status:'open'},{}); t('a link with a password in it is never opened',r.result==='unknown'&&hits.length===0,r);
setup({}); r=await run.checkOne({id:'a',url:'https://evilcareers.cognizant.com.attacker.com/x',status:'open'},{}); t('a look-alike host is not the site',r.result==='unknown'&&hits.length===0,r);
setup({}); r=await run.checkOne({id:'a',url:'https://notcareers.cognizant.com/x',status:'open'},{}); t('a host that only ends in the same letters is not the site',r.result==='unknown'&&hits.length===0,r);
setup({}); r=await run.checkOne({id:'a',url:'not a link',status:'open'},{}); t('rubbish is unknown',r.result==='unknown'&&hits.length===0,r);

/* ---- one run: ask, check, report ---- */
const T='k'.repeat(48);
const cz=(n)=>'https://careers.cognizant.com/global-en/jobs/'+n+'/sap/';
const web={}; for(let n=1;n<=3;n++) web[cz(n)]={status:200,text:big('Apply now')}; web[cz(4)]={status:404};
setup(web,[1,2,3,4].map(n=>({id:'x-'+n,url:cz(n),status:'open',title:'T'+n,misses:0})).concat([{id:'x-9',url:'https://jobsapi.ceipal.com/x',status:'open',title:'C',misses:0}]));
let out=await run.tick(T);
const rep=calls.find(c=>c[0]==='linkcheck_report');
t('a run asks what is due, then reports one answer per role',calls[0][0]==='linkcheck_due'&&calls[0][2]===T&&rep&&rep[1].p_results.length===5&&rep[2]===T,calls.map(c=>c[0]));
t('the answers are right: 3 live, 1 gone, 1 unknown',out.live===3&&out.gone===1&&out.unknown===1&&rep[1].p_results.find(x=>x.id==='x-4').result==='gone'&&rep[1].p_results.find(x=>x.id==='x-9').result==='unknown',out);
t('only the fields the database wants are sent',Object.keys(rep[1].p_results[0]).sort().join()==='host,http,id,note,result',Object.keys(rep[1].p_results[0]));
setup({},[]); out=await run.tick(T); t('nothing due: nothing is reported',out.due===0&&calls.length===1,[out,calls.length]);

/* many "gone" on one site and nothing live there: held */
const web2={}, due2=[]; for(let n=1;n<=7;n++){ web2[cz(n)]={status:404}; due2.push({id:'x-'+n,url:cz(n),status:'open',title:'T'+n,misses:0}); }
setup(web2,due2); out=await run.tick(T,{batch:12}); let rp=calls.find(c=>c[0]==='linkcheck_report')[1].p_results;
t('6 or more gone on one site with none live are held as unknown',rp.every(x=>x.result==='unknown'&&/held/.test(x.note)),rp);
setup(Object.assign({},web2,{[cz(8)]:{status:200,text:big('Apply now')}}),due2.concat([{id:'x-8',url:cz(8),status:'open',title:'T8',misses:0}])); await run.tick(T);
rp=calls.find(c=>c[0]==='linkcheck_report')[1].p_results; t('but if the site shows other roles live, the gone ones count',rp.filter(x=>x.result==='gone').length===7,rp.map(x=>x.result));
setup({[cz(1)]:{status:404},[cz(2)]:{status:404}},[1,2].map(n=>({id:'x-'+n,url:cz(n),status:'open',title:'T',misses:0}))); await run.tick(T);
rp=calls.find(c=>c[0]==='linkcheck_report')[1].p_results; t('a few gone on a site are reported as gone',rp.filter(x=>x.result==='gone').length===2,rp);

/* time: when the run is out of time the rest waits for the next run */
let clock=0; setup(web,[1,2,3].map(n=>({id:'x-'+n,url:cz(n),status:'open',title:'T',misses:0})));
run.setDeps({get,rpc:mkRpc([1,2,3].map(n=>({id:'x-'+n,url:cz(n),status:'open',title:'T',misses:0}))),sleep:async()=>{clock+=15000;},now:()=>clock});
out=await run.tick(T); t('a run that is out of time reports what it did and leaves the rest',out.checked===2,out);
/* the database or the web failing never throws out of a run in a half-finished way */
run.setDeps({get,rpc:async()=>{throw new Error('service');},sleep:async()=>{}}); let threw=false; try{ await run.tick(T);}catch(e){threw=true;} t('a database error reaches the schedule wrapper (which logs it and carries on)',threw);
/* the public address is closed */
const h=await fn.handler({}); t('the function has no public address that does anything',h.statusCode===404,h);
const cron=require(ROOT+'/netlify/functions/job-link-check-cron.js'); delete process.env.FEED_WORKER_SECRET; const c1=await cron.handler(); t('the schedule does nothing without the secret',c1.body==='off',c1);
console.log(fails?'FAILS '+fails:'ALL OK'); process.exit(fails?1:0);
