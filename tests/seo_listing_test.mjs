/* SEO listing pages (/sap-jobs/<country>, /<area>, /<country>/<area>): rules, 5-job minimum, links, JSON-LD, sitemap rows, privacy (no browser needed) */
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const ROOT = process.env.ARNOUR_ROOT || path.resolve(process.cwd(), '..');
let fails = 0; const t = (n, ok, x) => { if (!ok) { fails++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('ok  ', n); };
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const lib = await imp('netlify/edge-lib/seo.mjs');
const sp = await imp('netlify/edge-lib/seopages.mjs');
const fn = await imp('netlify/edge-functions/sap-jobs-pages.js');
const smap = await imp('netlify/edge-functions/sitemap.js');
const tpl = fs.readFileSync(path.join(ROOT, 'sap-jobs/index.html'), 'utf8');
const NOW = Date.now();

const cos = [{ id: 'co-board', name: 'Jobs on Arnour' }];
let n = 0;
const J = (o) => Object.assign({ id: 'x-' + (++n), status: 'open', sample: false, confidential: false, title: 'SAP FICO Consultant', country: 'eg', city: 'Cairo', employmentType: 'Full-time', level: 'Senior', external: true, extEmployer: 'DXC Technology', postedTs: NOW - n * 1000, requires: [{ productId: 's4onprem', moduleId: 'fi' }] }, o);
const many = (k, o) => Array.from({ length: k }, () => J(o));
const jobs = [].concat(many(6, {}), many(5, { country: 'ae', city: 'Dubai', title: 'SAP ABAP Developer', requires: [{ productId: 's4onprem', moduleId: 'abap' }] }), many(3, { country: 'sa', city: 'Riyadh' }),
  [J({ title: 'Closed FICO', status: 'closed' }), J({ title: 'Secret FICO', confidential: true }), J({ title: 'Sample FICO', sample: true }), J({ title: 'Nice only', requires: [{ productId: 's4onprem', moduleId: 'sd', nice: true }] })]);

/* ---- paths ---- */
t('parse: country', sp.parsePath('/sap-jobs/egypt').country.id === 'eg' && !sp.parsePath('/sap-jobs/egypt').area);
t('parse: area', sp.parsePath('/sap-jobs/fico').area.slug === 'fico' && !sp.parsePath('/sap-jobs/fico').country);
t('parse: country + area, trailing slash', sp.parsePath('/sap-jobs/uae/abap/').country.id === 'ae' && sp.parsePath('/sap-jobs/uae/abap/').area.slug === 'abap');
t('parse: unknown and wrong order rejected', !sp.parsePath('/sap-jobs/mars') && !sp.parsePath('/sap-jobs/fico/egypt') && !sp.parsePath('/sap-jobs/egypt/fico/x') && !sp.parsePath('/other'));

/* ---- selection ---- */
const egFico = sp.selectJobs(jobs, cos, sp.parsePath('/sap-jobs/egypt/fico'));
t('select: only open, public, indexable jobs of that country and area', egFico.length === 7 || egFico.length === 6, egFico.length);
t('select: closed, confidential, sample never listed', !egFico.some((j) => /Closed|Secret|Sample/.test(j.title)));
t('select: nice-to-have does not count', !sp.selectJobs(jobs, cos, sp.parsePath('/sap-jobs/sd')).length);
t('select: newest first', egFico.every((j, i) => !i || egFico[i - 1].postedTs >= j.postedTs));

/* ---- availability (5-job minimum) ---- */
const av = sp.availablePages(jobs, cos), paths = av.map((p) => p.path);
t('available: egypt and uae country pages', paths.includes('/sap-jobs/egypt') && paths.includes('/sap-jobs/uae'), paths);
t('available: saudi has only 3, so no page', !paths.includes('/sap-jobs/saudi-arabia') && !paths.some((p) => p.includes('saudi')));
t('available: area and combo pages', paths.includes('/sap-jobs/fico') && paths.includes('/sap-jobs/egypt/fico') && paths.includes('/sap-jobs/uae/abap') && !paths.includes('/sap-jobs/sd'));
t('available: lastmod is a date', av.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.lastmod)));

/* ---- page ---- */
const spec = sp.parsePath('/sap-jobs/egypt/fico'), list = sp.selectJobs(jobs, cos, spec), page = sp.buildListing(spec, list, cos, av);
t('page: h1/title/description carry the real count', page.h1 === 'SAP FICO jobs in Egypt' && page.title.includes(list.length + ' open jobs') && page.desc.includes(String(list.length)) && page.desc.length <= 200, [page.title, page.desc]);
t('page: every job is a plain link to /job/<id>', list.every((j) => page.main.includes('href="/job/' + j.id + '"')));
t('page: related links only to pages that exist', (() => { const hrefs = [...page.main.matchAll(/href="(\/sap-jobs\/[^"]*)"/g)].map((m) => m[1]); return hrefs.every((h) => h === '/sap-jobs/' || paths.includes(h)); })());
t('page: no private data (no ids of hidden jobs, no emails)', !/Secret|Sample FICO|@/.test(page.main));
t('page: JSON-LD CollectionPage + BreadcrumbList', page.ld.some((x) => x['@type'] === 'CollectionPage' && x.mainEntity.itemListElement.length === list.length) && page.ld.some((x) => x['@type'] === 'BreadcrumbList' && x.itemListElement.length === 4));
const html = sp.landingPage(tpl, page);
t('html: title, canonical, one description, one JSON-LD set', html.includes('<title>' + page.title) && html.includes('<link rel="canonical" href="https://arnour.com/sap-jobs/egypt/fico" />') && (html.match(/<title>/g) || []).length === 1 && [...html.matchAll(/ld\+json">(.*?)<\/script>/gs)].length === 2);
t('html: header, footer and stamped css kept', html.includes('class="lp-head"') && html.includes('class="lp-foot"') && /landing\.css\?v=[a-f0-9]{10}/.test(html));
t('html: template text replaced', !html.includes('Browse the live job board'));
const big = sp.buildListing(sp.parsePath('/sap-jobs/egypt'), many(200, {}), cos, av);
t('page: long lists are capped, with a link to the app', (big.main.match(/href="\/job\//g) || []).length === sp.MAX_LIST && big.main.includes('See all 200 jobs'));
t('browse block lists existing pages only', (() => { const b = sp.browseHtml(av); return b.includes('/sap-jobs/fico') && b.includes('/sap-jobs/uae/abap') && !b.includes('saudi'); })());

/* ---- job page links ---- */
const links = sp.jobPageLinks(jobs[0], av);
t('job page links: country and area pages that exist', links.some((l) => l.path === '/sap-jobs/egypt') && links.some((l) => l.path === '/sap-jobs/egypt/fico'), links);
t('job page links: none for a country with no page', !sp.jobPageLinks(J({ country: 'sa' }), av).some((l) => l.path.includes('saudi')));
t('job fallback shows the links', lib.jobFallbackHtml(jobs[0], cos, links).includes('href="/sap-jobs/egypt/fico"'));

/* ---- region in the JobPosting ---- */
t('JobPosting: addressRegion for known cities only', lib.jobPostingLd(J({ city: 'Dubai', country: 'ae' }), cos).jobLocation.address.addressRegion === 'Dubai' && !('addressRegion' in lib.jobPostingLd(J({ city: 'Nowhereville' }), cos).jobLocation.address));

/* ---- sitemap ---- */
const sx = lib.sitemapXml('<urlset><url><loc>https://arnour.com/</loc></url></urlset>', jobs, cos, [], av);
t('sitemap: listing pages included with lastmod', sx.includes('<loc>https://arnour.com/sap-jobs/egypt/fico</loc><lastmod>') && !sx.includes('saudi'));

/* ---- the edge function, with a fake network ---- */
const realFetch = globalThis.fetch;
const feed = (fn_) => async (u, o) => { const s = String(u); if (s.includes('/rest/v1/rpc/list_jobs')) return new Response(JSON.stringify(fn_ === 'down' ? { error: 1 } : jobs), { status: fn_ === 'down' ? 500 : 200 }); if (s.includes('list_companies')) return new Response(JSON.stringify(cos), { status: 200 }); if (s.includes('list_partners')) return new Response('[]', { status: 200 }); if (s.endsWith('/sap-jobs/')) return new Response(tpl, { status: 200 }); return new Response('', { status: 404 }); };
const call = async (p, f) => { globalThis.fetch = feed(f); try { return await fn.default(new Request('https://arnour.com' + p), { next: async () => new Response(tpl, { status: 200, headers: { 'content-type': 'text/html' } }) }); } finally { globalThis.fetch = realFetch; } };
const okRes = await call('/sap-jobs/egypt/fico');
const okTxt = await okRes.text();
t('edge: good page answers 200 with the listing', okRes.status === 200 && okTxt.includes('<h1>SAP FICO jobs in Egypt</h1>') && !/noindex/.test(okTxt));
t('edge: thin page (3 jobs) answers 404 noindex', await (async () => { const r = await call('/sap-jobs/saudi-arabia'); return r.status === 404 && (await r.text()).includes('noindex'); })());
t('edge: unknown path answers 404', (await call('/sap-jobs/mars')).status === 404);
t('edge: /sap-jobs/ stays the static page, with live links added', await (async () => { const r = await call('/sap-jobs/'); const h = await r.text(); return r.status === 200 && h.includes('Browse SAP jobs by country') && h.includes('/sap-jobs/uae/abap') && !h.includes('<!--arnour-browse-->'); })());
t('edge: database down never gives a wrong 404', await (async () => { const r = await call('/sap-jobs/egypt', 'down'); return r.status === 302 || r.status === 200; })());
t('home and /sap-jobs/ static pages link to the country pages', fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('href="/sap-jobs/egypt"') && tpl.includes('href="/sap-jobs/saudi-arabia"') && tpl.includes('<!--arnour-browse-->'));
console.log(fails ? 'FAILS ' + fails : 'ALL PASSED');
process.exit(fails ? 1 : 0);
