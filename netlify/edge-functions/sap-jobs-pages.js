// Listing pages: /sap-jobs/<country>, /<area>, /<country>/<area>, /<country>/<city>  (the static /sap-jobs/ page stays as it is).
// Built live from the open, public jobs; a page exists only with 5 or more jobs, otherwise 404 (see edge-lib/seopages.mjs).
import { loadFeeds } from '../edge-lib/seo.mjs';
import { browseHtml, parsePath, selectJobs, availablePages, buildListing, landingPage, MIN_JOBS } from '../edge-lib/seopages.mjs';

const NOT_FOUND = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page not found | Arnour</title></head><body style="font-family:Inter,system-ui,sans-serif;max-width:640px;margin:60px auto;padding:0 20px;line-height:1.6"><h1>No open jobs here right now</h1><p>This page lists SAP jobs only while there are enough of them. <a href="/sap-jobs/">See all SAP jobs</a> or <a href="/">go to Arnour</a>.</p></body></html>';
const nf = () => new Response(NOT_FOUND, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate', 'netlify-cdn-cache-control': 'public, s-maxage=120' } });

export default async (request, context) => {
  const url = new URL(request.url);
  if (/^\/sap-jobs\/?$/.test(url.pathname)) { // the static landing page, plus live links to every listing page that exists
    const res = await context.next();
    try {
      const html = await res.clone().text();
      if (!html.includes('<!--arnour-browse-->')) return res;
      const { jobs, companies } = await loadFeeds();
      const extra = jobs && companies ? browseHtml(availablePages(jobs, companies)) : '';
      const h = new Headers(res.headers); h.delete('content-length');
      return new Response(html.replace('<!--arnour-browse-->', () => extra), { status: res.status, headers: h });
    } catch (e) { return res; }
  }
  const spec = parsePath(url.pathname);
  if (!spec) return nf();

  let template;
  try {
    const r = await fetch(url.origin + '/sap-jobs/', { headers: { 'x-arnour-shell': '1' } });
    template = r.ok ? await r.text() : null;
  } catch (e) { template = null; }
  if (!template) return Response.redirect(url.origin + '/sap-jobs/', 302);

  try {
    const { jobs, companies } = await loadFeeds();
    if (!jobs || !companies) return Response.redirect(url.origin + '/sap-jobs/', 302); // database unreachable: never show a wrong 404
    const list = selectJobs(jobs, companies, spec);
    if (list.length < MIN_JOBS) return nf();
    const page = buildListing(spec, list, companies, availablePages(jobs, companies));
    page.robots = null;
    return new Response(landingPage(template, page), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate', 'netlify-cdn-cache-control': 'public, s-maxage=300, stale-while-revalidate=3600' }
    });
  } catch (e) { return Response.redirect(url.origin + '/sap-jobs/', 302); }
};

export const config = { path: ['/sap-jobs/*'] };
