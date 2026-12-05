// SEO listing pages: /sap-jobs/<country>, /sap-jobs/<area>, /sap-jobs/<country>/<area>
// Generated from the live open jobs (the same public feed as /job/<id>), pure functions so the test suite can run them in Node.
// A page exists only with MIN_JOBS or more indexable jobs; below that it answers 404 and is not linked or listed in the sitemap.
import { SITE, esc, cut, ldJson, jobIndexable, employerName, regionFor } from './seo.mjs';
export { regionFor };

export const MIN_JOBS = 5;
export const MAX_LIST = 150;

/* countries (the id is the job's `country` value) */
export const COUNTRIES = [
  { slug: 'egypt', id: 'eg', name: 'Egypt' },
  { slug: 'uae', id: 'ae', name: 'the UAE', short: 'UAE' },
  { slug: 'saudi-arabia', id: 'sa', name: 'Saudi Arabia' }
];

/* SAP areas: `mods` = module ids, `prods` = product ids, `role` = a role type that also counts. Only REQUIRED rows count (not nice-to-have). */
export const AREAS = [
  { slug: 's4hana', label: 'S/4HANA', prods: ['s4onprem', 's4public'] },
  { slug: 'fico', label: 'FICO', mods: ['fi', 'co'] },
  { slug: 'abap', label: 'ABAP', mods: ['abap'] },
  { slug: 'sd', label: 'SD', mods: ['sd'] },
  { slug: 'mm', label: 'MM', mods: ['mm'] },
  { slug: 'pp', label: 'PP', mods: ['pp'] },
  { slug: 'ewm', label: 'EWM', mods: ['ewm'] },
  { slug: 'fiori', label: 'Fiori and UI5', mods: ['fioriui5'] },
  { slug: 'integration', label: 'integration', mods: ['integration'] },
  { slug: 'basis', label: 'Basis', mods: ['basis'], role: 'basis' },
  { slug: 'btp', label: 'BTP', prods: ['btp'] },
  { slug: 'successfactors', label: 'SuccessFactors', prods: ['successfactors'] },
  { slug: 'ariba', label: 'Ariba', prods: ['ariba'] },
  { slug: 'data-analytics', label: 'data and analytics', prods: ['data'] }
];

const countryOf = (slug) => COUNTRIES.find((c) => c.slug === slug);
const areaOf = (slug) => AREAS.find((a) => a.slug === slug);
export const countryShort = (c) => c.short || c.name;

/* does this job require the area? */
export function jobInArea(job, area) {
  if (area.role && job.roleType === area.role) return true;
  return (Array.isArray(job.requires) ? job.requires : []).some((r) => r && !r.nice && ((area.mods && area.mods.indexOf(r.moduleId) >= 0) || (area.prods && area.prods.indexOf(r.productId) >= 0)));
}

/* "/sap-jobs/egypt/fico" -> { country, area } (either may be null); null when the path is not one of ours */
export function parsePath(pathname) {
  const m = String(pathname || '').match(/^\/sap-jobs\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?\/?$/);
  if (!m) return null;
  const a = m[1], b = m[2];
  if (!b) { const c = countryOf(a), ar = areaOf(a); return c ? { country: c, area: null } : ar ? { country: null, area: ar } : null; }
  const c = countryOf(a), ar = areaOf(b);
  return c && ar ? { country: c, area: ar } : null;
}
export const pagePath = (country, area) => '/sap-jobs/' + [country && country.slug, area && area.slug].filter(Boolean).join('/');

/* the indexable jobs for one page, newest first */
export function selectJobs(jobs, companies, spec) {
  return (jobs || []).filter((j) => jobIndexable(j, companies) && (!spec.country || j.country === spec.country.id) && (!spec.area || jobInArea(j, spec.area)))
    .sort((a, b) => (Number(b.postedTs) || 0) - (Number(a.postedTs) || 0));
}

/* every page that has enough jobs: [{ country, area, path, count, lastmod }] */
export function availablePages(jobs, companies) {
  const idx = (jobs || []).filter((j) => jobIndexable(j, companies));
  const out = [];
  const add = (country, area) => {
    const hit = idx.filter((j) => (!country || j.country === country.id) && (!area || jobInArea(j, area)));
    if (hit.length >= MIN_JOBS) out.push({ country, area, path: pagePath(country, area), count: hit.length, lastmod: new Date(Math.max.apply(null, hit.map((j) => Number(j.postedTs) || 0)) || Date.now()).toISOString().slice(0, 10) });
  };
  COUNTRIES.forEach((c) => add(c, null));
  AREAS.forEach((a) => add(null, a));
  COUNTRIES.forEach((c) => AREAS.forEach((a) => add(c, a)));
  return out;
}

const places = (j) => [j.city, j.country && String(j.country).toUpperCase()].filter(Boolean).join(', ');
const top = (items, n) => { const m = {}; items.forEach((x) => { if (x) m[x] = (m[x] || 0) + 1; }); return Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1)).slice(0, n).map((k) => [k, m[k]]); };

export function pageTitle(spec) {
  const a = spec.area, c = spec.country;
  if (a && c) return 'SAP ' + a.label + ' jobs in ' + c.name;
  if (c) return 'SAP jobs in ' + c.name;
  return 'SAP ' + a.label + ' jobs in the Middle East';
}

/* the text and links of one page; `all` = availablePages() for the related links */
export function buildListing(spec, list, companies, all) {
  const h1 = pageTitle(spec), n = list.length;
  const where = spec.country ? ' in ' + spec.country.name : ' across the Middle East';
  const what = spec.area ? 'SAP ' + spec.area.label : 'SAP';
  const last = new Date(Math.max.apply(null, list.map((j) => Number(j.postedTs) || 0)) || Date.now()).toISOString().slice(0, 10);
  const emps = top(list.map((j) => employerName(j, companies)), 5), lv = top(list.map((j) => j.level), 3), ty = top(list.map((j) => j.employmentType), 3), ci = top(list.map((j) => j.city), 3);
  const facts = [
    emps.length ? 'Hiring now: ' + emps.map((e) => e[0] + ' (' + e[1] + ')').join(', ') + '.' : '',
    lv.length ? 'Levels: ' + lv.map((e) => e[0] + ' ' + e[1]).join(', ') + '.' : '',
    ty.length ? 'Job types: ' + ty.map((e) => e[0] + ' ' + e[1]).join(', ') + '.' : '',
    ci.length && !(spec.country && ci.length < 2) ? 'Main cities: ' + ci.map((e) => e[0] + ' ' + e[1]).join(', ') + '.' : ''
  ].filter(Boolean).join(' ');
  const lead = n + ' open ' + what + ' jobs' + where + ' on Arnour, newest first. Latest posting ' + last + '.';
  const title = h1 + ' — ' + n + ' open jobs | Arnour';
  const desc = cut(lead + ' ' + facts, 200);

  const items = list.slice(0, MAX_LIST).map((j) => {
    const emp = employerName(j, companies);
    return '<li><a href="/job/' + esc(j.id) + '">' + esc(j.title) + '</a><span>' + esc([emp, places(j), j.level, j.employmentType].filter(Boolean).join(' · ')) + '</span></li>';
  }).join('');

  const link = (p, label, count) => '<li><a href="' + esc(p) + '">' + esc(label) + '</a> <small>' + count + '</small></li>';
  const rel = [];
  if (spec.country && spec.area) {
    const other = all.filter((p) => p.area && p.area.slug === spec.area.slug && p.country && p.country.slug !== spec.country.slug);
    const same = all.filter((p) => p.country && p.country.slug === spec.country.slug && p.area && p.area.slug !== spec.area.slug);
    rel.push(['All SAP jobs in ' + spec.country.name, '<ul class="lp-chips lp-rel">' + all.filter((p) => p.country && !p.area && p.country.slug === spec.country.slug).map((p) => link(p.path, 'SAP jobs in ' + p.country.name, p.count)).join('') + all.filter((p) => !p.country && p.area && p.area.slug === spec.area.slug).map((p) => link(p.path, 'SAP ' + p.area.label + ' jobs, all countries', p.count)).join('') + '</ul>']);
    if (same.length) rel.push(['Other SAP areas in ' + spec.country.name, '<ul class="lp-chips lp-rel">' + same.map((p) => link(p.path, p.area.label, p.count)).join('') + '</ul>']);
    if (other.length) rel.push(['SAP ' + spec.area.label + ' jobs in other countries', '<ul class="lp-chips lp-rel">' + other.map((p) => link(p.path, countryShort(p.country), p.count)).join('') + '</ul>']);
  } else if (spec.country) {
    const areas = all.filter((p) => p.country && p.country.slug === spec.country.slug && p.area);
    if (areas.length) rel.push(['SAP jobs in ' + spec.country.name + ' by area', '<ul class="lp-chips lp-rel">' + areas.map((p) => link(p.path, p.area.label, p.count)).join('') + '</ul>']);
    const oc = all.filter((p) => p.country && !p.area && p.country.slug !== spec.country.slug);
    if (oc.length) rel.push(['SAP jobs in other countries', '<ul class="lp-chips lp-rel">' + oc.map((p) => link(p.path, countryShort(p.country), p.count)).join('') + '</ul>']);
  } else {
    const cs = all.filter((p) => p.country && p.area && p.area.slug === spec.area.slug);
    if (cs.length) rel.push(['SAP ' + spec.area.label + ' jobs by country', '<ul class="lp-chips lp-rel">' + cs.map((p) => link(p.path, countryShort(p.country), p.count)).join('') + '</ul>']);
    const oa = all.filter((p) => !p.country && p.area && p.area.slug !== spec.area.slug);
    if (oa.length) rel.push(['Other SAP areas', '<ul class="lp-chips lp-rel">' + oa.map((p) => link(p.path, p.area.label, p.count)).join('') + '</ul>']);
  }

  const appLink = spec.country ? '/jobs?country=' + spec.country.id : '/#/jobs';
  const main = '<main class="lp-main">' +
    '<nav class="lp-crumbs" aria-label="Breadcrumb"><a href="/">Arnour</a> › <a href="/sap-jobs/">SAP jobs</a>' + (spec.country ? ' › ' + (spec.area ? '<a href="' + pagePath(spec.country) + '">' + esc(countryShort(spec.country)) + '</a>' : esc(countryShort(spec.country))) : '') + (spec.area ? ' › ' + esc(spec.area.label) : '') + '</nav>' +
    '<section class="lp-hero"><h1>' + esc(h1) + '</h1><p class="lp-lead">' + esc(lead) + '</p>' +
    '<p class="lp-cta"><a class="lp-btn" href="' + esc(appLink) + '">See how each job matches you</a><a class="lp-btn lp-btn-alt" href="/#/register/c">Create your SAP profile</a></p></section>' +
    (facts ? '<section><p class="lp-facts">' + esc(facts) + '</p></section>' : '') +
    '<section><h2>' + esc(n + ' open ' + what + ' jobs' + where) + '</h2><ul class="lp-jobs">' + items + '</ul>' +
    (n > MAX_LIST ? '<p><a href="' + esc(appLink) + '">See all ' + n + ' jobs in the app</a></p>' : '') + '</section>' +
    '<section><h2>How Arnour matches you</h2><p>Every job is tagged by exact SAP product, module and role type. Add your skills to a free profile and Arnour shows how well each job fits you. Your name stays hidden until both sides agree to an introduction.</p></section>' +
    rel.map((r) => '<section><h2>' + esc(r[0]) + '</h2>' + r[1] + '</section>').join('') +
    '</main>';

  const url = SITE + pagePath(spec.country, spec.area);
  const crumbs = [['Arnour', SITE + '/'], ['SAP jobs', SITE + '/sap-jobs/']];
  if (spec.country) crumbs.push([countryShort(spec.country), SITE + pagePath(spec.country)]);
  if (spec.area) crumbs.push([spec.area.label, url]);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, description: desc, isPartOf: { '@type': 'WebSite', name: 'Arnour', url: SITE + '/' }, mainEntity: { '@type': 'ItemList', numberOfItems: n, itemListElement: list.slice(0, 50).map((j, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/job/' + j.id, name: j.title })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] })) }
  ];
  return { title, desc, canonical: url, main, ld, h1, count: n };
}

/* Put one page into the static landing page (its header, footer and style link are reused so the version stamp is always current) */
export function landingPage(template, p) {
  let h = String(template);
  const rep = (re, to) => { h = h.replace(re, () => to); };
  rep(/<title>[\s\S]*?<\/title>/, '<title>' + esc(p.title) + '</title>');
  h = h.replace(/(<meta name="description" content=")[^"]*(")/, (m, a, b) => a + esc(p.desc) + b);
  h = h.replace(/(<link rel="canonical" href=")[^"]*(")/, (m, a, b) => a + esc(p.canonical) + b);
  for (const k of ['og:title', 'twitter:title']) h = h.replace(new RegExp('(<meta (?:property|name)="' + k + '" content=")[^"]*(")'), (m, a, b) => a + esc(p.title) + b);
  for (const k of ['og:description', 'twitter:description']) h = h.replace(new RegExp('(<meta (?:property|name)="' + k + '" content=")[^"]*(")'), (m, a, b) => a + esc(p.desc) + b);
  h = h.replace(/(<meta property="og:url" content=")[^"]*(")/, (m, a, b) => a + esc(p.canonical) + b);
  h = h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  h = h.replace('</head>', () => (p.robots ? '<meta name="robots" content="' + esc(p.robots) + '" />' : '') + p.ld.map((x) => '<script type="application/ld+json">' + ldJson(x) + '</script>').join('') + '</head>');
  h = h.replace(/<main class="lp-main">[\s\S]*<\/main>/, () => p.main);
  return h;
}

/* links back from a job page: breadcrumb data and "More SAP jobs" chips, only to pages that exist */
export function jobPageLinks(job, all) {
  const c = COUNTRIES.find((x) => x.id === job.country);
  const hit = (country, area) => all.find((p) => (p.country || null) === (country || null) && (p.area || null) === (area || null));
  const out = [];
  if (c && hit(c, null)) out.push({ path: pagePath(c), label: 'SAP jobs in ' + c.name });
  AREAS.forEach((a) => { if (jobInArea(job, a)) { if (c && hit(c, a)) out.push({ path: pagePath(c, a), label: 'SAP ' + a.label + ' jobs in ' + c.name }); else if (hit(null, a)) out.push({ path: pagePath(null, a), label: 'SAP ' + a.label + ' jobs' }); } });
  return out.slice(0, 6);
}

/* "by area" links for the /sap-jobs/ landing page: every listing page that exists (area pages and country x area pages) */
export function browseHtml(all) {
  const li = (p, label) => '<li><a href="' + esc(p.path) + '">' + esc(label) + '</a> <small>' + p.count + '</small></li>';
  const areas = all.filter((p) => !p.country && p.area).map((p) => li(p, 'SAP ' + p.area.label)).join('');
  const combos = all.filter((p) => p.country && p.area).map((p) => li(p, p.area.label + ' in ' + countryShort(p.country))).join('');
  return (areas ? '<h3>By SAP area</h3><ul class="lp-chips">' + areas + '</ul>' : '') + (combos ? '<h3>By area and country</h3><ul class="lp-chips">' + combos + '</ul>' : '');
}
