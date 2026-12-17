/* Dashboard market summary (server text), llms.txt and the About FAQ */
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const ROOT = process.env.ARNOUR_ROOT || path.resolve(process.cwd(), '..');
let fails = 0; const t = (n, ok, x) => { if (!ok) { fails++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('ok  ', n); };
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const M = await imp('netlify/edge-lib/market.mjs');
const fn = await imp('netlify/edge-functions/sap-jobs-dashboard.js');

const jobs = []; const mk = (c, r, ty, rem, e, req, extra = {}) => jobs.push(Object.assign({ id: 'x' + jobs.length, status: 'open', country: c, roleType: r, employmentType: ty, remote: rem, extEmployer: e,
  requires: req.map((s) => { const nice = s[0] === '~'; const [p, m] = s.replace('~', '').split('.'); return { productId: p, moduleId: m, nice }; }) }, extra));
for (let i = 0; i < 6; i++) mk('eg', 'functional', 'Full-time', false, 'PwC Middle East', ['s4onprem.fi', 'ecc.fi', 's4onprem.co']);
for (let i = 0; i < 3; i++) mk('ae', 'technical', 'Contract', i === 0, 'ITHR', ['s4onprem.abap', 'ecc.abap', '~btp.integration']);
mk('sa', 'delivery', '', false, null, ['s4onprem.*']);
mk('eg', 'functional', 'Full-time', false, 'Hidden', ['s4onprem.fi'], { confidential: true });
mk('eg', 'functional', 'Full-time', false, 'Closed', ['s4onprem.fi'], { status: 'closed' });
mk('eg', 'functional', 'Full-time', false, 'Sample', ['s4onprem.fi'], { sample: true });
const cat = { products: [{ id: 's4onprem', short: 'S/4HANA Private Cloud / On-Prem', modules: [{ id: 'fi', name: 'FI (Financial Accounting)' }, { id: 'co', name: 'CO (Controlling)' }, { id: 'abap', name: 'ABAP Development' }] },
  { id: 'ecc', short: 'ECC 6.0', modules: [{ id: 'fi', name: 'FI (Financial Accounting)' }, { id: 'abap', name: 'ABAP' }] }, { id: 'btp', short: 'BTP', modules: [{ id: 'integration', name: 'Integration Suite (CPI)' }] }] };

const s = M.summarize(jobs, cat, Date.UTC(2026, 11, 17, 21, 0));
t('only open, public, real jobs count', s.n === 10, s.n);
t('date is the Dubai date', s.date === '18 December 2026' && s.iso === '2026-12-18', s.date);
t('countries', JSON.stringify(s.countries) === JSON.stringify([['Egypt', 6], ['UAE', 3], ['Saudi Arabia', 1]]), s.countries);
t('a job counts once per product', JSON.stringify(s.products.slice(0, 2)) === JSON.stringify([['S/4HANA Private Cloud / On-Prem', 10], ['ECC 6.0', 9]]), s.products);
t('ECC and S/4 modules merge by name; nice-to-have and product-only are not counted', JSON.stringify(s.modules) === JSON.stringify([['CO', 6], ['FI', 6], ['ABAP', 3]]), s.modules);
t('contract and remote', JSON.stringify(s.contract) === JSON.stringify([['Full-time', 6], ['Contract or freelance', 3], ['Not stated', 1]]) && s.remote === 1, s.contract);
t('named employers (direct posts not named)', s.named === 2, s.named);
const html = M.summaryHtml(s);
t('summary has the quotable sentence and five tables', /Arnour tracks 10 open SAP jobs/.test(html) && (html.match(/<table>/g) || []).length === 5 && /not every SAP job/.test(html));
t('text is escaped', !/<script/i.test(M.summaryHtml(M.summarize([{ id: 'z', status: 'open', country: 'eg', roleType: 'functional', extEmployer: '<script>x', requires: [{ productId: 'p<b>', moduleId: 'm' }] }], cat))));
t('no jobs: no section', M.summaryHtml(M.summarize([], cat)) === '');

const page = fs.readFileSync(path.join(ROOT, 'sap-jobs-dashboard/index.html'), 'utf8');
t('the dashboard page has the marker before "How we count"', page.indexOf('<!--arnour-summary-->') > 0 && page.indexOf('<!--arnour-summary-->') < page.indexOf('<details class="how">'));
const out = M.addSummary(page, s);
const ld = /<script type="application\/ld\+json">([^<]*)<\/script>\s*<\/head>/.exec(out);
t('summary and Dataset data are added', out.includes('id="market-summary"') && ld && JSON.parse(ld[1])['@type'] === 'Dataset');

/* the edge function */
let down = false;
globalThis.fetch = async (url) => { if (down) throw new Error('down'); const u = String(url); return new Response(JSON.stringify(/list_jobs_light/.test(u) ? jobs : /get_catalog/.test(u) ? cat : null), { status: 200, headers: { 'content-type': 'application/json' } }); };
const ctx = { next: async () => new Response(page, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', etag: '"a"' } }) };
let res = await fn.default(new Request('https://arnour.com/sap-jobs-dashboard/'), ctx); let body = await res.text();
t('the live page gets the summary', res.status === 200 && body.includes('id="market-summary"') && !res.headers.get('etag'));
down = true;
res = await fn.default(new Request('https://arnour.com/sap-jobs-dashboard/'), ctx); body = await res.text();
t('database down: the page is served as it is', res.status === 200 && body === page);
t('the function steps aside on failure', fn.config.onError === 'bypass' && fn.config.path.includes('/sap-jobs-dashboard/'));

/* llms.txt and the About FAQ */
const llms = fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8');
t('llms.txt starts with a title and lists the main pages', /^# Arnour\n/.test(llms) && /\/sap-jobs-dashboard\//.test(llms) && /\/about\//.test(llms));
const about = fs.readFileSync(path.join(ROOT, 'about/index.html'), 'utf8');
const faqLd = [...about.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1])).find((o) => o['@type'] === 'FAQPage');
const shown = (about.match(/<dt>/g) || []).length;
t('About has the FAQ and the same questions in its data', faqLd && faqLd.mainEntity.length === 8 && shown === 8 && faqLd.mainEntity.every((q) => about.includes(q.name.replace(/'/g, '&#x27;')) || about.includes(q.name)));
console.log(fails ? fails + ' FAILURES' : 'all market checks passed'); process.exit(fails ? 1 : 0);
