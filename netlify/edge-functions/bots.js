// Bots that say who they are: count each page they open (bot:<group>) and mark the page, so the app
// does not count them as visitors and does not record their load errors. Nothing is blocked.
// The name in the request is the only reliable sign: OpenAI's page renderer reports a plain Linux Chrome to the page itself.
import { botGroup } from '../edge-lib/bots.mjs';
import { rpc } from '../edge-lib/seo.mjs';

export const MARK = '<script>window.ARNOUR_BOT=1</script>';

export default async (request, context) => {
  const group = request.method === 'GET' ? botGroup(request.headers.get('user-agent')) : '';
  if (!group) return;                       /* people: the request goes on untouched */
  const res = await context.next();
  if (!/^text\/html/i.test(res.headers.get('content-type') || '')) return res;
  /* redirects (/company → the app) are counted once, on the page they lead to */
  if (res.status >= 300 && res.status < 400) return res;
  const count = rpc('track_usage', { p_name: 'bot:' + group }).catch(() => {});
  if (context.waitUntil) context.waitUntil(count); else await count;
  const html = await res.text();
  const headers = new Headers(res.headers);
  headers.delete('content-length'); headers.delete('etag'); headers.delete('last-modified'); headers.delete('netlify-cdn-cache-control');
  headers.set('cache-control', 'private, no-store');
  return new Response(html.replace(/<head(\s[^>]*)?>/i, (m) => m + MARK), { status: res.status, headers });
};

export const config = {
  path: '/*',
  excludedPath: ['/js/*', '/css/*', '/assets/*', '/.netlify/*', '/*.js', '/*.css', '/*.png', '/*.jpg', '/*.svg', '/*.ico', '/*.xml', '/*.txt', '/*.json', '/*.webmanifest'],
  /* runs only when the request names itself like a bot, so people never pass through it; botGroup() makes the real decision */
  header: { 'user-agent': '([Bb][Oo][Tt]|[Cc]rawl|[Ss]pider|ChatGPT|OAI-|Claude|[Pp]erplexity|GoogleOther|Google-|Mediapartners|facebookexternalhit|meta-external|anthropic|cohere|Preview|^WhatsApp/|Slurp|HeadlessChrome)' },
  onError: 'bypass'
};
