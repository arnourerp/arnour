// SEO listing pages: /sap-jobs/<country>, /sap-jobs/<area>, /sap-jobs/<country>/<area>, /sap-jobs/<country>/<city>
// Generated from the live open jobs (the same public feed as /job/<id>), pure functions so the test suite can run them in Node.
// A page exists only with MIN_JOBS or more indexable jobs; below that it answers 404 and is not linked or listed in the sitemap.
import { SITE, esc, cut, ldJson, jobIndexable, employerName, regionFor } from './seo.mjs';
import { PRODUCTS, MODULES } from './modnames.mjs';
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

/* major cities with their own page; `match` = the city names (lower case) that belong to it, `note` = said on the page */
export const CITIES = [
  { slug: 'dubai', country: 'uae', name: 'Dubai', match: ['dubai'] },
  { slug: 'abu-dhabi', country: 'uae', name: 'Abu Dhabi', match: ['abu dhabi'] },
  { slug: 'riyadh', country: 'saudi-arabia', name: 'Riyadh', match: ['riyadh'] },
  { slug: 'cairo', country: 'egypt', name: 'Cairo', match: ['cairo', 'new cairo', 'giza', 'nasr city', 'maadi', '6th of october'], note: 'Includes jobs in Giza.' }
];
const cityKey = (j) => String(j.city || '').trim().toLowerCase();
export const jobInCity = (job, city) => city.match.indexOf(cityKey(job)) >= 0;
const cityForJob = (job, country) => CITIES.find((c) => c.country === country.slug && jobInCity(job, c));

const countryOf = (slug) => COUNTRIES.find((c) => c.slug === slug);
const areaOf = (slug) => AREAS.find((a) => a.slug === slug);
export const countryShort = (c) => c.short || c.name;

/* does this job require the area? */
export function jobInArea(job, area) {
  if (area.role && job.roleType === area.role) return true;
  return (Array.isArray(job.requires) ? job.requires : []).some((r) => r && !r.nice && ((area.mods && area.mods.indexOf(r.moduleId) >= 0) || (area.prods && area.prods.indexOf(r.productId) >= 0)));
}

/* "/sap-jobs/egypt/fico" -> { country, area, city } (any may be null); null when the path is not one of ours */
export function parsePath(pathname) {
  const m = String(pathname || '').match(/^\/sap-jobs\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?\/?$/);
  if (!m) return null;
  const a = m[1], b = m[2];
  if (!b) { const c = countryOf(a), ar = areaOf(a); return c ? { country: c, area: null, city: null } : ar ? { country: null, area: ar, city: null } : null; }
  const c = countryOf(a), ar = areaOf(b);
  if (!c) return null;
  if (ar) return { country: c, area: ar, city: null };
  const ci = CITIES.find((x) => x.slug === b && x.country === c.slug);
  return ci ? { country: c, area: null, city: ci } : null;
}
export const pagePath = (country, area, city) => '/sap-jobs/' + [country && country.slug, area && area.slug, city && city.slug].filter(Boolean).join('/');

const inSpec = (j, spec) => (!spec.country || j.country === spec.country.id) && (!spec.area || jobInArea(j, spec.area)) && (!spec.city || jobInCity(j, spec.city));
const newest = (a, b) => (Number(b.postedTs) || 0) - (Number(a.postedTs) || 0);
const lastPosted = (list) => new Date(Math.max.apply(null, list.map((j) => Number(j.postedTs) || 0)) || Date.now());

/* the indexable jobs for one page, newest first */
export function selectJobs(jobs, companies, spec) {
  return (jobs || []).filter((j) => jobIndexable(j, companies) && inSpec(j, spec)).sort(newest);
}

/* every page that has enough jobs: [{ country, area, city, path, count, lastmod }] */
export function availablePages(jobs, companies) {
  const idx = (jobs || []).filter((j) => jobIndexable(j, companies));
  const out = [];
  const add = (country, area, city) => {
    const hit = idx.filter((j) => inSpec(j, { country, area, city }));
    if (hit.length >= MIN_JOBS) out.push({ country, area, city, path: pagePath(country, area, city), count: hit.length, lastmod: lastPosted(hit).toISOString().slice(0, 10) });
  };
  COUNTRIES.forEach((c) => add(c, null, null));
  CITIES.forEach((ci) => add(countryOf(ci.country), null, ci));
  AREAS.forEach((a) => add(null, a, null));
  COUNTRIES.forEach((c) => AREAS.forEach((a) => add(c, a, null)));
  return out;
}

const top = (items, n) => { const m = {}; items.forEach((x) => { if (x) m[x] = (m[x] || 0) + 1; }); return Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1)).slice(0, n).map((k) => [k, m[k]]); };

export function pageTitle(spec) {
  const a = spec.area, c = spec.country;
  if (spec.city) return 'SAP jobs in ' + spec.city.name;
  if (a && c) return 'SAP ' + a.label + ' jobs in ' + c.name;
  if (c) return 'SAP jobs in ' + c.name;
  return 'SAP ' + a.label + ' jobs in the Middle East';
}

const TAGLINE = 'The SAP-only job site for the Middle East';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
const shortDate = (ts) => { const d = new Date(Number(ts) || 0); return ts ? d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()].slice(0, 3) : ''; };
const WEEK = 7 * 86400000;
const MAX_TAGS = 4;
/* names that the site's short form would cut off with "…" */
export const TAG_OVERRIDES = { trm: 'Treasury', basis: 'Basis', wfm: 'Time & Attendance', wfa: 'Workforce Analytics', cig: 'Ariba CIG', drc: 'e-Invoicing (DRC)', datamigration: 'Data Migration', fsm: 'Field Service', isbanking: 'IS-Banking', iseco: 'IS-EC&O', islifesciences: 'IS-Life Sciences', ailaunchpad: 'AI Launchpad', dox: 'Document AI',
  'qualtrics-cx': 'Qualtrics CX', 'qualtrics-ex': 'Qualtrics EX', 'qualtrics-admin': 'Qualtrics Admin', 'bn-procurement': 'Network: Procurement', 'bn-supplychain': 'Network: Supply Chain', 'bn-assets': 'Network: Assets' };
const upperFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/* short names of what a job requires (not the nice-to-haves): modules, or the product when it stands alone */
export function jobTags(job) {
  const out = [];
  (Array.isArray(job.requires) ? job.requires : []).forEach((r) => {
    if (!r || r.nice) return;
    const t = r.moduleId && r.moduleId !== '*' ? TAG_OVERRIDES[r.moduleId] || MODULES[r.moduleId] : PRODUCTS[r.productId];
    if (t && out.indexOf(t) < 0) out.push(t);
  });
  return out;
}

/* the text and links of one page; `all` = availablePages() for the related links */
export function buildListing(spec, list, companies, all, now = Date.now()) {
  const h1 = pageTitle(spec), n = list.length, c = spec.country, area = spec.area, city = spec.city;
  const where = city ? ' in ' + city.name : c ? ' in ' + c.name : ' across the Middle East';
  const what = area ? 'SAP ' + area.label : 'SAP';
  const last = longDate(lastPosted(list));
  const names = list.map((j) => employerName(j, companies));
  const employers = new Set(names.filter(Boolean)).size;
  const fresh = list.filter((j) => Number(j.postedTs) > now - WEEK).length;
  const inAreas = AREAS.map((a) => ({ a, n: list.filter((j) => jobInArea(j, a)).length })).filter((x) => x.n).sort((x, y) => y.n - x.n);

  /* what Google shows: no exact number in the title or the headings (Google keeps an old copy, so a number there looks stale) */
  const title = h1.replace(' jobs ', ' Jobs ') + ' | Arnour, the SAP-only job site';
  const round = Math.floor(n / 10) * 10;
  const some = !area ? inAreas.filter((x) => x.a.slug !== 's4hana').slice(0, 4).map((x) => x.a.label) : [];
  const desc = cut(TAGLINE + '. ' + (round ? round + '+ open ' : 'Open ') + what + ' jobs' + where + (some.length ? ': ' + some.join(', ') + ' and more' : '') + '. See how each job matches your modules.', 200);
  const lead = n + ' open ' + what + ' jobs' + where + '. Every job is tagged by exact SAP product and module. Latest posting ' + last + '.' + (city && city.note ? ' ' + city.note : '');

  const appLink = c ? '/jobs?country=' + c.id : '/#/jobs';
  const stat = (v, label) => '<li><b>' + v + '</b><span>' + label + '</span></li>';
  const stats = stat(n, n === 1 ? 'open job' : 'open jobs') + (fresh ? stat(fresh, 'new in the last 7 days') : '') + stat(employers, employers === 1 ? 'employer hiring' : 'employers hiring') +
    (!area && inAreas.length ? stat(inAreas.length, 'SAP areas') : '');

  const chip = (p, label, count) => '<li><a href="' + esc(p) + '">' + esc(upperFirst(label)) + ' <small>' + count + '</small></a></li>';
  const chips = (heading, items) => (items.length ? '<section><h2>' + esc(heading) + '</h2><ul class="jl-chips">' + items.join('') + '</ul></section>' : '');
  const areaPages = (country) => all.filter((p) => !p.city && p.area && p.country && p.country.slug === country.slug);
  const countryPages = all.filter((p) => p.country && !p.area && !p.city);
  const cityPages = all.filter((p) => p.city);

  /* the main way on: SAP area buttons (only to pages that exist) */
  let pick = '';
  if (c) {
    const items = areaPages(c).filter((p) => !area || p.area.slug !== area.slug).sort((x, y) => y.count - x.count).map((p) => chip(p.path, p.area.label, p.count));
    pick = chips(area ? 'Other SAP areas in ' + c.name : city ? 'SAP areas in ' + c.name : 'Pick your SAP area', items);
  } else {
    pick = chips('SAP ' + area.label + ' jobs by country', all.filter((p) => !p.city && p.country && p.area && p.area.slug === area.slug).map((p) => chip(p.path, countryShort(p.country), p.count))) +
      chips('Other SAP areas', all.filter((p) => !p.country && p.area && p.area.slug !== area.slug).sort((x, y) => y.count - x.count).map((p) => chip(p.path, p.area.label, p.count)));
  }

  /* two bar lists */
  const bars = (rows) => {
    const max = Math.max.apply(null, rows.map((r) => r[1]).concat(1));
    return '<ul class="jl-bars">' + rows.map((r) => '<li><p>' + (r[2] ? '<a href="' + esc(r[2]) + '">' + esc(r[0]) + '</a>' : '<span>' + esc(r[0]) + '</span>') + '<b>' + r[1] + '</b></p><i><i style="width:' + Math.round((r[1] / max) * 100) + '%"></i></i></li>').join('') + '</ul>';
  };
  let secondHead, rows;
  if (city) { secondHead = 'Job types'; rows = top(list.map((j) => j.employmentType), 4); }
  else if (c) {
    secondHead = 'Where the jobs are';
    const byCity = {};
    let none = 0;
    list.forEach((j) => {
      const known = cityForJob(j, c), label = known ? known.name : String(j.city || '').trim();
      if (!label) { none++; return; }
      if (!byCity[label]) byCity[label] = [label, 0, known && cityPages.some((p) => p.city.slug === known.slug) ? pagePath(c, null, known) : ''];
      byCity[label][1]++;
    });
    rows = Object.values(byCity).sort((x, y) => y[1] - x[1]).slice(0, 5);
    if (none) rows.push(['City not stated', none]);
  } else {
    secondHead = 'Where the jobs are';
    rows = top(list.map((j) => j.country), 6).map((r) => { const k = COUNTRIES.find((x) => x.id === r[0]); const hit = k && all.find((p) => !p.city && p.country === k && p.area === area); return [k ? countryShort(k) : String(r[0]).toUpperCase(), r[1], hit ? hit.path : '']; });
  }
  const dash = '/sap-jobs-dashboard/' + (c ? '?country=' + c.id : '');
  const charts = '<div class="jl-two"><section><h2>Top employers hiring</h2>' + bars(top(names, 6)) + '</section>' +
    '<section><h2>' + secondHead + '</h2>' + bars(rows) +
    '<div class="jl-dash"><p>See which modules and employers are hiring, as interactive charts.</p><a class="lp-btn" href="' + esc(dash) + '">Explore the ' + esc(c ? countryShort(c) + ' ' : 'SAP ') + 'job market</a></div></section></div>';

  const items = list.slice(0, MAX_LIST).map((j, i) => {
    const home = COUNTRIES.find((x) => x.id === j.country);
    const place = j.city || (home ? countryShort(home) : j.country ? String(j.country).toUpperCase() : '');
    const tags = jobTags(j);
    return '<li><div><h3><a href="/job/' + esc(j.id) + '">' + esc(j.title) + '</a></h3><p>' + esc([names[i], place].filter(Boolean).join(' · ')) + '</p></div>' +
      (tags.length ? '<p class="jl-tags">' + tags.slice(0, MAX_TAGS).map((t) => '<span>' + esc(t) + '</span>').join('') + (tags.length > MAX_TAGS ? '<em>+' + (tags.length - MAX_TAGS) + '</em>' : '') + '</p>' : '') +
      '<p>' + esc([shortDate(j.postedTs), j.level, j.employmentType].filter(Boolean).join(' · ')) + '</p></li>';
  }).join('');

  /* links to the neighbouring places, only to pages that exist */
  const place = [];
  const cityChips = cityPages.filter((p) => (!c || p.country === c) && (!city || p.city.slug !== city.slug)).map((p) => chip(p.path, 'SAP jobs in ' + p.city.name, p.count));
  if (!area) place.push(chips('SAP jobs by city', cityChips));
  if (city) place.push(chips('All of ' + countryShort(c), countryPages.filter((p) => p.country === c).map((p) => chip(p.path, 'SAP jobs in ' + p.country.name, p.count))));
  else if (c && area) place.push(chips('More SAP jobs', countryPages.filter((p) => p.country === c).map((p) => chip(p.path, 'SAP jobs in ' + p.country.name, p.count)).concat(all.filter((p) => !p.country && p.area === area).map((p) => chip(p.path, 'SAP ' + p.area.label + ' jobs, all countries', p.count)))) +
    chips('SAP ' + area.label + ' jobs in other countries', all.filter((p) => !p.city && p.country && p.country !== c && p.area === area).map((p) => chip(p.path, countryShort(p.country), p.count))));
  else if (c) place.push(chips('SAP jobs in other countries', countryPages.filter((p) => p.country !== c).map((p) => chip(p.path, 'SAP jobs in ' + p.country.name, p.count))));

  const main = '<main class="lp-main jl">' +
    '<nav class="lp-crumbs" aria-label="Breadcrumb"><a href="/">Arnour</a> › <a href="/sap-jobs/">SAP jobs</a>' + (c ? ' › ' + (area || city ? '<a href="' + pagePath(c) + '">' + esc(countryShort(c)) + '</a>' : esc(countryShort(c))) : '') + (area ? ' › ' + esc(area.label) : '') + (city ? ' › ' + esc(city.name) : '') + '</nav>' +
    '<section class="lp-hero"><p class="jl-kicker">' + TAGLINE + '</p><h1>' + esc(h1) + '</h1><p class="lp-lead">' + esc(lead) + '</p>' +
    '<ul class="jl-stats">' + stats + '</ul>' +
    '<p class="lp-cta"><a class="lp-btn" href="' + esc(appLink) + '">See how each job matches you</a><a class="lp-btn lp-btn-alt" href="/#/register/c">Create your SAP profile</a></p></section>' +
    pick + charts +
    '<section class="jl-latest"><h2>' + esc('Latest ' + what + ' jobs' + where) + '</h2><ul class="jl-cards">' + items + '</ul>' +
    (n > MAX_LIST ? '<p class="jl-more"><a href="' + esc(appLink) + '">See all ' + n + ' jobs in the app</a></p>' : '') + '</section>' +
    '<section class="jl-fit"><div><h2>How well does each job fit you?</h2><p>Add your SAP skills and see a match % on every job. Your name stays hidden until both sides agree to an introduction.</p></div><a class="lp-btn" href="/#/register/c">Create my profile</a></section>' +
    place.join('') +
    '</main>';

  const url = SITE + pagePath(c, area, city);
  const crumbs = [['Arnour', SITE + '/'], ['SAP jobs', SITE + '/sap-jobs/']];
  if (c) crumbs.push([countryShort(c), SITE + pagePath(c)]);
  if (area) crumbs.push([area.label, url]);
  if (city) crumbs.push([city.name, url]);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1, url, description: desc, isPartOf: { '@type': 'WebSite', name: 'Arnour', url: SITE + '/' }, mainEntity: { '@type': 'ItemList', numberOfItems: n, itemListElement: list.slice(0, 50).map((j, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/job/' + j.id, name: j.title })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x[0], item: x[1] })) }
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
  const hit = (country, area) => all.find((p) => !p.city && (p.country || null) === (country || null) && (p.area || null) === (area || null));
  const out = [];
  const ci = c && cityForJob(job, c);
  if (ci && all.some((p) => p.city === ci)) out.push({ path: pagePath(c, null, ci), label: 'SAP jobs in ' + ci.name });
  if (c && hit(c, null)) out.push({ path: pagePath(c), label: 'SAP jobs in ' + c.name });
  AREAS.forEach((a) => { if (jobInArea(job, a)) { if (c && hit(c, a)) out.push({ path: pagePath(c, a), label: 'SAP ' + a.label + ' jobs in ' + c.name }); else if (hit(null, a)) out.push({ path: pagePath(null, a), label: 'SAP ' + a.label + ' jobs' }); } });
  return out.slice(0, 6);
}

/* links for the /sap-jobs/ landing page: every listing page that exists (cities, areas and country x area) */
export function browseHtml(all) {
  const li = (p, label) => '<li><a href="' + esc(p.path) + '">' + esc(label) + '</a> <small>' + p.count + '</small></li>';
  const cities = all.filter((p) => p.city).map((p) => li(p, 'SAP jobs in ' + p.city.name)).join('');
  const areas = all.filter((p) => !p.country && p.area).map((p) => li(p, 'SAP ' + p.area.label)).join('');
  const combos = all.filter((p) => p.country && p.area).map((p) => li(p, p.area.label + ' in ' + countryShort(p.country))).join('');
  return (cities ? '<h3>By city</h3><ul class="lp-chips">' + cities + '</ul>' : '') + (areas ? '<h3>By SAP area</h3><ul class="lp-chips">' + areas + '</ul>' : '') + (combos ? '<h3>By area and country</h3><ul class="lp-chips">' + combos + '</ul>' : '');
}
