// The readable market summary on /sap-jobs-dashboard/: the same counts as the dashboard's charts, written out as text
// and small tables, so people without JavaScript, search engines and AI tools can read and quote the numbers.
// Same job set as the dashboard's live read: open, not confidential, not a sample. Only REQUIRED skills count (not nice-to-have).
import { esc, ldJson, SITE } from './seo.mjs';

export const COUNTRY = { eg: 'Egypt', ae: 'UAE', sa: 'Saudi Arabia', in: 'India', pk: 'Pakistan', bh: 'Bahrain', om: 'Oman', tn: 'Tunisia', jo: 'Jordan' };
export const ROLE = { functional: 'Functional', technical: 'Technical', delivery: 'Delivery & project management', basis: 'Basis, Cloud & Security', junior: 'Junior', support: 'Support & AMS', architect: 'Architect', keyuser: 'Key user' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DIRECT = 'Posted directly on Arnour';

/* module labels, merged across ECC and S/4HANA by name (kept in step with the dashboard page's LBL and modLabel) */
const LBL = { 's4onprem.abap': 'ABAP', 'ecc.abap': 'ABAP', 's4onprem.fioriui5': 'Fiori / UI5', 's4onprem.basis': 'Basis', 'ecc.basis': 'Basis', 'data.datamigration': 'Data Migration',
  'data.bistories': 'SAC · BI & Stories', 'data.planning': 'SAC · Planning', 'btp.integration': 'Integration Suite', 'industry.publicsector': 'Public Sector', 's4onprem.ps': 'PS', 's4onprem.pm': 'PM',
  's4onprem.hcm': 'HCM', 's4onprem.cs': 'Service (CS)', 'ecc.cs': 'Service (CS)', 's4onprem.trm': 'Treasury', 'ecc.trm': 'Treasury', 's4public.trm': 'Treasury', 's4onprem.po': 'PO / PI', 'ecc.po': 'PO / PI',
  's4onprem.groupreporting': 'Group Reporting', 's4public.groupreporting': 'Group Reporting', 's4onprem.cfin': 'Central Finance', 's4public.cfin': 'Central Finance' };

export function catalogNames(catalog) {
  const P = {}, M = {};
  ((catalog && catalog.products) || []).forEach((p) => {
    P[p.id] = p.short || p.name || p.id;
    (p.modules || []).forEach((m) => { M[p.id + '.' + m.id] = m.name || m.id; });
  });
  return { P, M };
}
export function modLabel(p, m, M) {
  const key = p + '.' + m; if (LBL[key]) return LBL[key];
  let n = M[key]; if (!n) return m;
  if (p === 's4public') { const a = /\(([A-Z/]{2,})\)/.exec(n); if (a) return a[1]; }
  n = n.replace(/^SAP\s+/, ''); const i = n.indexOf(' ('); if (i > 0) n = n.slice(0, i);
  return n;
}
const contractOf = (t) => /contract|freelance|consult/i.test(t || '') ? 'Contract or freelance' : /full/i.test(t || '') ? 'Full-time' : 'Not stated';

export const publicJob = (x) => !!(x && x.id && x.status === 'open' && !x.confidential && !x.sample);

function tally(list, valsOf) {
  const m = new Map();
  list.forEach((j) => new Set(valsOf(j)).forEach((v) => { if (v) m.set(v, (m.get(v) || 0) + 1); }));
  return [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

export function summarize(jobs, catalog, now = Date.now()) {
  const { P, M } = catalogNames(catalog);
  const list = (jobs || []).filter(publicJob);
  const reqs = (j) => (j.requires || []).filter((q) => q && !q.nice && q.productId);
  const n = list.length;
  const d = new Date(now + 4 * 3600000); /* the date in Dubai */
  return {
    n, date: d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(), iso: d.toISOString().slice(0, 10),
    named: tally(list, (j) => [j.extEmployer ? String(j.extEmployer).trim() : DIRECT]).filter((e) => e[0] !== DIRECT).length,
    countries: tally(list, (j) => [COUNTRY[j.country] || 'Other']),
    products: tally(list, (j) => reqs(j).map((q) => P[q.productId] || q.productId)),
    modules: tally(list, (j) => reqs(j).filter((q) => q.moduleId && q.moduleId !== '*').map((q) => modLabel(q.productId, q.moduleId, M))),
    roles: tally(list, (j) => [ROLE[j.roleType] || 'Not stated']),
    contract: tally(list, (j) => [contractOf(j.employmentType)]),
    remote: list.filter((j) => j.remote).length
  };
}

const pct = (k, n) => (n ? Math.round((k * 100) / n) : 0) + '%';
const listWords = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

function table(caption, head, rows, n) {
  return '<div class="ms-t"><table><caption>' + esc(caption) + '</caption><thead><tr><th scope="col">' + esc(head) + '</th><th scope="col">Jobs</th><th scope="col">Share</th></tr></thead><tbody>' +
    rows.map((r) => '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + r[1] + '</td><td>' + pct(r[1], n) + '</td></tr>').join('') + '</tbody></table></div>';
}

/* the sentences an AI tool or a reader can quote */
export function sentences(s) {
  const out = [];
  const c = s.countries.slice(0, 3).map((x) => x[0] + ' ' + x[1]);
  out.push('On ' + s.date + ', Arnour tracks ' + s.n + ' open SAP jobs in the Middle East' + (s.named ? ' from ' + s.named + ' named employers' : '') + (c.length ? ': ' + listWords(c) + '.' : '.'));
  if (s.products.length) out.push('The most requested SAP products are ' + listWords(s.products.slice(0, 3).map((x) => x[0] + ' (' + x[1] + ' jobs)')) + '.');
  if (s.modules.length) out.push('The most requested modules and skills are ' + listWords(s.modules.slice(0, 5).map((x) => x[0] + ' (' + x[1] + ')')) + '.');
  const role = s.roles.filter((r) => r[0] !== 'Not stated')[0];
  if (role) out.push(pct(role[1], s.n) + ' of the jobs are ' + role[0].toLowerCase() + ' roles.');
  const ct = s.contract.find((x) => x[0] === 'Contract or freelance');
  out.push((ct ? pct(ct[1], s.n) + ' are contract or freelance' : 'None are contract or freelance') + ', and ' + s.remote + ' ' + (s.remote === 1 ? 'is' : 'are') + ' remote.');
  return out;
}

export function summaryHtml(s) {
  if (!s || s.n < 1) return '';
  return '<section class="ms" id="market-summary" aria-labelledby="msh"><hr class="gl" />' +
    '<h2 id="msh">SAP job market summary, Middle East</h2>' +
    '<p class="ms-date">Updated ' + esc(s.date) + ' from the live job list</p>' +
    '<p class="ms-lead">' + sentences(s).map(esc).join(' ') + '</p>' +
    '<div class="ms-grid">' +
    table('Open SAP jobs by country', 'Country', s.countries, s.n) +
    table('Most requested SAP products', 'Product', s.products.slice(0, 8), s.n) +
    table('Most requested modules and skills', 'Module or skill', s.modules.slice(0, 10), s.n) +
    table('Jobs by role type', 'Role type', s.roles, s.n) +
    table('Full-time or contract', 'Type', s.contract, s.n) +
    '</div>' +
    '<p class="ms-note">These are the open SAP jobs Arnour tracks, mostly from employers’ own career pages and from companies posting on Arnour. It is a large sample of the market, not every SAP job in the region. A job counts under every product and module it requires; nice-to-have skills are not counted. ' +
    'Browse them by country: <a href="/sap-jobs/egypt">Egypt</a> · <a href="/sap-jobs/uae">UAE</a> · <a href="/sap-jobs/saudi-arabia">Saudi Arabia</a> · <a href="/sap-jobs/">all SAP job lists</a>.</p>' +
    '</section>';
}

export function datasetLd(s) {
  return { '@context': 'https://schema.org', '@type': 'Dataset', name: 'SAP job market in the Middle East — open SAP jobs tracked by Arnour',
    description: sentences(s).join(' '), url: SITE + '/sap-jobs-dashboard/', dateModified: s.iso, isAccessibleForFree: true,
    creator: { '@type': 'Organization', name: 'Arnour', url: SITE + '/' }, spatialCoverage: 'Egypt, United Arab Emirates, Saudi Arabia',
    variableMeasured: ['Open SAP jobs by country', 'by SAP product', 'by SAP module', 'by role type', 'full-time or contract'] };
}

export const SUMMARY_CSS = '<style>.ms{margin-top:16px;background:#fff;border:1px solid var(--line);border-radius:12px;padding:20px}.ms h2{font:700 21px/1.3 var(--head);color:var(--ink);margin:8px 0 2px}' +
  '.ms-date{color:var(--muted);font-size:13px;margin:0 0 10px}.ms-lead{font-size:15px;color:var(--text);margin:0 0 14px}.ms-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}' +
  '.ms-t table{width:100%;border-collapse:collapse;font-size:14px}.ms-t caption{text-align:left;font:600 15px var(--head);color:var(--ink);padding-bottom:6px}' +
  '.ms-t th,.ms-t td{padding:5px 6px;border-bottom:1px solid var(--line);text-align:left}.ms-t td{text-align:right;font-variant-numeric:tabular-nums}.ms-t thead th{color:var(--muted);font-weight:500;font-size:12px}.ms-t thead th+th{text-align:right}' +
  '.ms .gl{width:56px;height:2px;background:var(--gold-line);border:0;margin:0 0 10px}.ms-note{color:var(--muted);font-size:13px;margin:14px 0 0}</style>';

/* put the summary into the dashboard page: before "How we count", plus its data block in <head> */
export function addSummary(page, s) {
  const block = summaryHtml(s);
  if (!block || !page.includes('<!--arnour-summary-->')) return page;
  return page.replace('<!--arnour-summary-->', () => block)
    .replace('</head>', () => SUMMARY_CSS + '<script type="application/ld+json">' + ldJson(datasetLd(s)) + '</script>\n</head>');
}
