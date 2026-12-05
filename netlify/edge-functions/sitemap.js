// Dynamic sitemap: the static pages from sitemap.xml plus the country / SAP-area listing pages that have enough jobs and every open, public job and every named SI/Partner.
// If the database cannot be reached, the static sitemap is served unchanged.
import { loadFeeds, sitemapXml } from '../edge-lib/seo.mjs';
import { availablePages } from '../edge-lib/seopages.mjs';

export default async (request, context) => {
  const staticRes = await context.next();
  try {
    const { jobs, companies, partners } = await loadFeeds();
    if (!jobs || !companies) return staticRes;
    const xml = sitemapXml(await staticRes.clone().text(), jobs, companies, partners, availablePages(jobs, companies));
    return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate', 'netlify-cdn-cache-control': 'public, s-maxage=600, stale-while-revalidate=3600' } });
  } catch (e) { return staticRes; }
};

export const config = { path: '/sitemap.xml' };
