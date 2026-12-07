/* Daily link check for imported roles (release 66). Called by job-link-check-cron.js (every 15 minutes).
   What it does: asks the database which imported roles are due (not checked in the last 20 hours), opens each apply link on the career site, decides
   "live", "gone" or "unknown", and sends the answers back (linkcheck_report). The database does the closing and reopening and keeps the safety rules
   (gone on two checks in a row on different days, at most 12 closes per 24 hours, roles closed by hand are never reopened).
   Safety here:
   - Only sites in the list below are checked, the address is always one of that site's own addresses, https only, never a pasted or redirected address.
   - "gone" only when the site gives a clear signal that was seen on real removed roles (a 404, a missing "Apply now" button, absent from the site's own list).
     Anything else (blocked, 403, 429, 5xx, timeout, strange page, a site not in the list) is "unknown" and changes nothing.
   - "live" on a site where a 200 page could also be an empty shell is only reported as "live" for roles that are open; it never reopens a closed role.
   - If 6 or more roles of one site look gone in one run and none look live, they are held as "unknown" (the site probably changed, not 6 roles at once).
   Needs Netlify setting FEED_WORKER_SECRET (the same one as the Job feed daily check). Without it the cron does nothing. */
const SB_URL = process.env.SUPABASE_URL || 'https://refardkcseixbcaauabo.supabase.co';
const SB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_6ycFGEqbq9RAc1Fi1163Hg_JY7DqefQ'; /* public key, same as config.js */
const UA = 'ArnourBot/1.0 (+https://arnour.com)';
const BATCH = 12, WAIT_MS = 7000, RUN_MS = 21000, GAP_MS = 250, MAX_TEXT = 900000;
const PWC_LIST = 'https://www.pwc.com/m1/en/careers/experienced-jobs.html';

const defaultRpc = async (secret, fn, args) => {
  const body = Object.assign({ p_secret: secret }, args || {});
  const r = await fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB_KEY, authorization: 'Bearer ' + SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let data = null; try { data = await r.json(); } catch (e) { data = null; }
  if (!r.ok) { const e = new Error(String((data && (data.message || data.hint)) || 'service')); e.status = r.status; throw e; }
  return data;
};
/* one web read: never follows a redirect (it is reported), reads at most MAX_TEXT characters, never throws */
const defaultGet = async (url, opts) => {
  opts = opts || {};
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), opts.wait || WAIT_MS);
  try {
    const r = await fetch(url, { redirect: 'manual', signal: ctl.signal, headers: { 'user-agent': UA, accept: opts.accept || 'text/html,application/json;q=0.9,*/*;q=0.5', 'accept-language': 'en' } });
    const out = { status: r.status, location: r.headers.get('location') || '', text: '' };
    if (r.status === 200) { const t = await r.text(); out.text = t.length > MAX_TEXT ? t.slice(0, MAX_TEXT) : t; }
    return out;
  } catch (e) { return { status: 0, location: '', text: '', error: (e && e.name === 'AbortError') ? 'timeout' : 'network' }; } finally { clearTimeout(timer); }
};
let rpcImpl = defaultRpc, getImpl = defaultGet, sleepImpl = (ms) => new Promise((r) => setTimeout(r, ms)), nowImpl = () => Date.now();

const parseUrl = (u) => { try { const x = new URL(String(u || '').trim()); return (x.protocol === 'https:' && !x.username && !x.password) ? x : null; } catch (e) { return null; } };
const hostIs = (host, base) => host === base || host.endsWith('.' + base);
const res = (result, http, note, strong) => ({ result, http: String(http == null ? '' : http), note: note || '', strong: !!strong });
const unknown = (http, note) => res('unknown', http, note, false);
/* a page that came back with a status we cannot read a signal from */
const odd = (r) => r.error ? unknown(r.error === 'timeout' ? 'timeout' : 'error', 'site did not answer') : unknown(r.status, r.status === 403 || r.status === 429 ? 'site refused the check' : r.status >= 500 ? 'site error' : r.status >= 300 && r.status < 400 ? 'redirect to ' + String(r.location).slice(0, 80) : 'unexpected answer');

/* ---------- the sites we can read a clear signal from ---------- */
/* Cognizant, Capgemini: a removed role answers 404; a live page answers 200 with an apply button / apply text */
async function statusSite(url) {
  const r = await getImpl(url);
  if (r.status === 404) return res('gone', 404, 'page not found', true);
  if (r.status === 200) return /apply/i.test(r.text) && r.text.length > 3000 ? res('live', 200, '', true) : unknown(200, 'page is empty or odd');
  return odd(r);
}
/* careers-page.com (ITHR, Duncan & Ross, ...): a removed role answers 404; a live page says "Apply for Position" */
async function careersPage(url) {
  const r = await getImpl(url);
  if (r.status === 404) return res('gone', 404, 'page not found', true);
  if (r.status === 200) return /Apply for Position/i.test(r.text) ? res('live', 200, '', true) : unknown(200, 'no apply button seen');
  return odd(r);
}
/* alfanar: the page always opens (200); a live role has an "Apply now" button, a removed one does not */
async function alfanar(url) {
  const r = await getImpl(url);
  if (r.status !== 200) return r.status === 404 ? res('gone', 404, 'page not found', true) : odd(r);
  if (/Apply now/i.test(r.text)) return res('live', 200, '', true);
  return (r.text.length > 5000 && /alfanar/i.test(r.text)) ? res('gone', 200, 'no apply button', true) : unknown(200, 'page is empty or odd');
}
/* Workday (DXC, KBR, Valeo, ...): the site's own data address answers 404 for a removed role */
async function workday(url, x) {
  const m = x.pathname.match(/^\/(?:[a-z]{2}-[A-Z]{2}\/)?([^/]+)\/job\/(.+)$/);
  const tenant = x.hostname.split('.')[0];
  if (!m || !/^[a-z0-9-]+$/i.test(tenant)) return unknown('', 'link not understood');
  const api = 'https://' + x.hostname + '/wday/cxs/' + tenant + '/' + m[1] + '/job/' + m[2];
  const r = await getImpl(api, { accept: 'application/json' });
  if (r.status === 404) return res('gone', 404, 'job not found', true);
  if (r.status === 200) return /"jobPostingInfo"/.test(r.text) ? res('live', 200, '', true) : unknown(200, 'answer not understood');
  return odd(r);
}
/* IBM: a removed role sends the visitor to the "closed job" page; a live page is 200 (it can look empty, so it never reopens a role) */
async function ibm(url) {
  const r = await getImpl(url);
  if (r.status >= 300 && r.status < 400) return /closedjob/i.test(r.location) ? res('gone', r.status, 'sent to the closed-job page', true) : odd(r);
  if (r.status === 200) return res('live', 200, '', false);
  return odd(r);
}
/* sites where only a 404 is trusted as "gone" (a 200 can be an empty shell, so it never reopens a role) */
async function status404(url) {
  const r = await getImpl(url);
  if (r.status === 404) return res('gone', 404, 'page not found', true);
  if (r.status === 200) return res('live', 200, '', false);
  return odd(r);
}
/* PwC: the job list page carries every open requisition; the role is live when its number is in the list, gone when the list looks healthy and it is not */
async function pwc(url, x, ctx) {
  const id = x.searchParams.get('wdjobreqid') || '';
  if (!/^[A-Za-z0-9]{3,20}$/.test(id)) return unknown('', 'link not understood');
  if (!ctx.pwc) {
    const r = await getImpl(PWC_LIST);
    const ids = new Set(); const re = /"jobreqid"\s*:\s*"([^"]{1,30})"/g; let m;
    if (r.status === 200) while ((m = re.exec(r.text))) ids.add(m[1]);
    ctx.pwc = { status: r.status, ids, err: r.error };
  }
  const L = ctx.pwc;
  if (L.ids.has(id)) return res('live', 200, '', true);
  if (L.status === 200 && L.ids.size >= 50) return res('gone', 200, 'not in the job list', true);
  return L.err ? unknown('error', 'site did not answer') : unknown(L.status, 'job list looked wrong');
}

/* which check belongs to which site (host and every subdomain of it) */
const SITES = [
  { host: 'careers.cognizant.com', run: statusSite },
  { host: 'www.capgemini.com', run: statusSite },
  { host: 'careers-page.com', run: careersPage },
  { host: 'jobs.alfanar.com', run: alfanar },
  { host: 'myworkdayjobs.com', run: workday },
  { host: 'careers.ibm.com', run: ibm },
  { host: 'www.pwc.com', run: pwc },
  { host: 'careers.mullerssolutions.com', run: status404 },
  { host: 'apply.workable.com', run: status404 },
  { host: 'jobs.workable.com', run: status404 },
  { host: 'middleeastjobs.deloitte.com', run: status404 }
];
const siteFor = (host) => SITES.find((s) => hostIs(host, s.host)) || null;

async function checkOne(job, ctx) {
  const x = parseUrl(job.url);
  if (!x) return Object.assign({ id: job.id, host: '' }, unknown('', 'link is not an https address'));
  const host = x.hostname.toLowerCase();
  const site = siteFor(host);
  if (!site) return Object.assign({ id: job.id, host }, unknown('', 'no check for this site yet'));
  let r;
  try { r = await site.run(x.href, x, ctx || {}); } catch (e) { r = unknown('', 'check failed'); }
  /* a role that is closed is only reopened on a clear "it is live" signal */
  if (r.result === 'live' && job.status === 'closed' && !r.strong) r = unknown(r.http, 'looks open but not certain');
  return { id: job.id, host, result: r.result, http: r.http, note: r.note };
}

/* one run: ask what is due, check it (different sites side by side, one site at a time), report the answers */
async function tick(secret, opts) {
  opts = opts || {};
  const due = await rpcImpl(secret, 'linkcheck_due', { p_limit: opts.batch || BATCH });
  if (!Array.isArray(due) || !due.length) return { due: 0 };
  const started = nowImpl(), ctx = {}, groups = {};
  due.forEach((j) => { const x = parseUrl(j.url); const h = x ? x.hostname.toLowerCase() : ''; (groups[h] = groups[h] || []).push(j); });
  const results = [];
  await Promise.all(Object.keys(groups).map(async (h) => {
    for (const job of groups[h]) {
      if (nowImpl() - started > (opts.runMs || RUN_MS)) return;          /* out of time: the rest is due again at the next run */
      results.push(await checkOne(job, ctx));
      await sleepImpl(opts.gap == null ? GAP_MS : opts.gap);
    }
  }));
  /* many "gone" at once on one site and nothing live there: probably the site changed, not the roles */
  const byHost = {};
  results.forEach((r) => { const b = byHost[r.host] = byHost[r.host] || { gone: 0, live: 0 }; if (r.result === 'gone') b.gone++; else if (r.result === 'live') b.live++; });
  results.forEach((r) => { const b = byHost[r.host]; if (r.result === 'gone' && b.gone >= 6 && b.live === 0) { r.result = 'unknown'; r.note = 'held: many roles gone at once on this site'; } });
  if (!results.length) return { due: due.length, checked: 0 };
  const rep = await rpcImpl(secret, 'linkcheck_report', { p_results: results.map((r) => ({ id: r.id, result: r.result, http: r.http, note: r.note, host: r.host })) });
  return { due: due.length, checked: results.length, live: results.filter((r) => r.result === 'live').length, gone: results.filter((r) => r.result === 'gone').length,
           unknown: results.filter((r) => r.result === 'unknown').length, report: rep };
}

/* not a public address: the schedule file calls tick() */
exports.handler = async function () { return { statusCode: 404, body: 'not found' }; };
exports._run = { tick, checkOne, siteFor, SITES,
  setDeps: (d) => { d = d || {}; rpcImpl = d.rpc || defaultRpc; getImpl = d.get || defaultGet; sleepImpl = d.sleep || ((ms) => new Promise((r) => setTimeout(r, ms))); nowImpl = d.now || (() => Date.now()); } };
