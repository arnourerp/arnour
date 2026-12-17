// /sap-jobs-dashboard/: the static dashboard page plus a readable market summary built from the live public jobs
// (see edge-lib/market.mjs). If the database does not answer, the page is served exactly as it is.
import { rpc } from '../edge-lib/seo.mjs';
import { summarize, addSummary } from '../edge-lib/market.mjs';

export default async (request, context) => {
  const res = await context.next();
  if (request.method !== 'GET' || res.status !== 200 || !/^text\/html/i.test(res.headers.get('content-type') || '')) return res;
  try {
    const html = await res.clone().text();
    if (!html.includes('<!--arnour-summary-->')) return res;
    const [jobs, catalog] = await Promise.all([rpc('list_jobs_light'), rpc('get_catalog')]);
    if (!Array.isArray(jobs) || !jobs.length || !catalog) return res;
    const out = addSummary(html, summarize(jobs, catalog));
    const h = new Headers(res.headers);
    h.delete('content-length'); h.delete('etag');
    h.set('cache-control', 'public, max-age=0, must-revalidate');
    h.set('netlify-cdn-cache-control', 'public, s-maxage=600, stale-while-revalidate=3600');
    return new Response(out, { status: 200, headers: h });
  } catch (e) { return res; }
};

export const config = { path: ['/sap-jobs-dashboard', '/sap-jobs-dashboard/'], onError: 'bypass' };
