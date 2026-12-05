// Clean entry URLs: /job/<id>, /company/<id> and /partner/<id>.
// Search engines and social sites get a real page (title, text, JobPosting data). People get the normal app,
// opened on its usual #/ route with no redirect, and any ?utm_… / gclid in the link is kept.
import { availablePages, jobPageLinks, pagePath, COUNTRIES } from '../edge-lib/seopages.mjs';
import { SITE, loadFeeds, jobIndexable, jobPostingLd, jobMeta, jobFallbackHtml, partnerIndexable, partnerMeta, partnerLd, partnerFallbackHtml, buildPage, esc, cut } from '../edge-lib/seo.mjs';

const DEFAULT_TITLE = 'Arnour — SAP Jobs in the Middle East, Matched by Module';
const DEFAULT_DESC = 'Find SAP jobs that match your modules. The SAP-only job site for the Middle East: browse free, add your skills and see how well each job fits you.';
/* Company pages stay out of search results until real employers (not the Jobs on Arnour board) have public pages. */
const INDEX_COMPANIES = false;

export default async (request, context) => {
  const url = new URL(request.url);
  const m = url.pathname.match(/^\/(job|company|partner)\/([A-Za-z0-9_-]{1,40})\/?$/);
  if (!m) return Response.redirect(url.origin + '/', 302);
  const kind = m[1], id = m[2];
  const hashTarget = url.origin + '/' + url.search + '#/' + kind + '/' + id;

  let shell;
  try {
    const r = await fetch(url.origin + '/', { headers: { 'x-arnour-shell': '1' } });
    shell = r.ok ? await r.text() : null;
  } catch (e) { shell = null; }
  if (!shell) return Response.redirect(hashTarget, 302); // could not load the app page: send the visitor to the normal address

  const canonicalSelf = SITE + '/' + kind + '/' + id;
  let page = { title: DEFAULT_TITLE, desc: DEFAULT_DESC, canonical: SITE + '/', robots: 'noindex,follow', ld: [], fallback: null, path: url.pathname };
  try {
    const { jobs, companies, partners } = await loadFeeds();
    if (kind === 'partner') {
      /* only partners that show their name get a real page; confidential, sample or unknown ones stay out of search */
      const p = (partners || []).find((x) => x.id === id);
      if (p && partnerIndexable(p)) {
        const meta = partnerMeta(p);
        page = { title: meta.title, desc: meta.desc, canonical: canonicalSelf, robots: null, ld: [partnerLd(p)], fallback: partnerFallbackHtml(p), path: url.pathname };
      }
    } else if (kind === 'job' && jobs && companies) {
      const j = jobs.find((x) => x.id === id);
      if (j && jobIndexable(j, companies)) {
        const meta = jobMeta(j, companies);
        /* links back to the country / area listing pages that exist, and a breadcrumb for them */
        const links = jobPageLinks(j, availablePages(jobs, companies));
        const co = COUNTRIES.find((x) => x.id === j.country);
        const crumbs = [['Arnour', SITE + '/'], ['SAP jobs', SITE + '/sap-jobs/']].concat(co && links.some((l) => l.path === pagePath(co)) ? [[co.short || co.name, SITE + pagePath(co)]] : []).concat([[j.title, canonicalSelf]]);
        const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] })) };
        page = { title: meta.title, desc: meta.desc, canonical: canonicalSelf, robots: null, ld: [jobPostingLd(j, companies), bc], fallback: jobFallbackHtml(j, companies, links), path: url.pathname };
      } else if (!j || j.status === 'closed') {
        /* a job that is closed, removed or not public: search engines get a real "gone" answer (410) instead of a page that looks empty (soft 404);
           people still get the app, which shows the job when they are allowed to see it */
        page.status = j ? 410 : 404;
      }
    } else if (kind === 'company' && companies) {
      const c = companies.find((x) => x.id === id);
      if (c && c.name) {
        page = {
          title: c.name + (c.industry && !c.anon ? ' — ' + cut(c.industry, 60) : '') + ' | Arnour',
          desc: cut((c.anon ? 'Company details are private until an introduction is accepted. ' : '') + (c.about || c.description || 'Hiring SAP talent on Arnour, the talent network for the SAP ecosystem.'), 200),
          canonical: INDEX_COMPANIES && !c.anon ? canonicalSelf : SITE + '/', robots: INDEX_COMPANIES && !c.anon ? null : 'noindex,follow', ld: [], fallback: null, path: url.pathname
        };
      }
    }
  } catch (e) { /* any failure: serve the plain app page, not indexed */ }

  return new Response(buildPage(shell, page), {
    status: page.status || 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, must-revalidate',
      'netlify-cdn-cache-control': page.status ? 'public, s-maxage=60' : 'public, s-maxage=300, stale-while-revalidate=3600'
    }
  });
};

export const config = { path: ['/job/*', '/company/*', '/partner/*'] };
