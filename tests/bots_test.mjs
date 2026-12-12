/* Bots that name themselves: grouping, the edge function (counts and marks; people untouched) and the database side of the counter */
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const ROOT = process.env.ARNOUR_ROOT || path.resolve(process.cwd(), '..');
let fails = 0; const t = (n, ok, x) => { if (!ok) { fails++; console.log('FAIL', n, x !== undefined ? JSON.stringify(x).slice(0, 400) : ''); } else console.log('ok  ', n); };
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const lib = await imp('netlify/edge-lib/bots.mjs');
const fn = await imp('netlify/edge-functions/bots.js');
const match = new RegExp(fn.config.header['user-agent']);

const M = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) ';
const bots = [
  [M + 'Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot', 'chatgpt-search'],
  ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'chatgpt-user'],
  ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot', 'openai-training'],
  ['Mozilla/5.0 (compatible; OAI-AdsBot/1.0; +https://openai.com/adsbot)', 'openai-ads'],
  ['Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'claude'],
  ['Mozilla/5.0 (compatible; Claude-User/1.0)', 'claude'],
  ['anthropic-ai', 'claude'],
  ['Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', 'perplexity'],
  ['AdsBot-Google (+http://www.google.com/adsbot.html)', 'google-ads'],
  ['Mediapartners-Google', 'google-ads'],
  ['Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.8127.107 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'google'],
  ['Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)', 'google'],
  ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/136.0.0.0 Safari/537.36', 'bing'],
  [M + 'Chrome/116.0.1938.76 Safari/537.36 BingPreview/1.0b', 'bing'],
  ['Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)', 'ahrefs'],
  ['Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)', 'seo-tools'],
  ['Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)', 'seo-tools'],
  ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'link-preview'],
  ['LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)', 'link-preview'],
  ['WhatsApp/2.23.20.0 A', 'link-preview'],
  ['CCBot/2.0 (https://commoncrawl.org/faq/)', 'ai-training'],
  ['Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)', 'ai-training'],
  ['meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)', 'ai-training'],
  ['cohere-ai', 'ai-training'],
  ['SomeNewBot/0.1 (+https://example.com)', 'other-bots'],
  ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/156.0.8078.80 Safari/537.36', 'other-bots']
];
for (const [ua, want] of bots) t('bot: ' + want + ' — ' + ua.slice(-60), lib.botGroup(ua) === want && match.test(ua), [lib.botGroup(ua), match.test(ua)]);

const people = [
  M + 'Chrome/159.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 13; CUBOT KINGKONG 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; Android 11; CUBOT_X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30',
  'Mozilla/5.0 (Linux; Android 13; SM-G991B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36 Instagram 350.0.0',
  ''
];
for (const ua of people) t('person, not a bot: ' + (ua.slice(-60) || '(no name)'), lib.botGroup(ua) === '', lib.botGroup(ua));

/* ---- the edge function ---- */
const calls = []; let dbDown = false;
globalThis.fetch = async (url, o) => { calls.push([String(url), o && o.body]); if (dbDown) throw new Error('down'); return new Response(null, { status: 204 }); };
const PAGE = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>x</title></head><body><header>h</header></body></html>';
const run = async (ua, o = {}) => {
  let passed = 0; const waits = [];
  const req = new Request('https://arnour.com' + (o.path || '/job/x-1'), { method: o.method || 'GET', headers: ua ? { 'user-agent': ua } : {} });
  const res = await fn.default(req, { next: async () => { passed++; return new Response(o.status === 301 ? null : (o.body || PAGE), { status: o.status || 200, headers: { 'content-type': o.type || 'text/html; charset=utf-8', etag: '"a"', 'netlify-cdn-cache-control': 'public, s-maxage=300' } }); }, waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  return { res, passed };
};
let r = await run(people[0]);
t('a person passes through untouched: no answer of its own, nothing counted', r.res === undefined && r.passed === 0 && calls.length === 0);
r = await run(bots[0][0]);
const html = await r.res.text();
t('a bot gets the same page with the mark first in <head>', html === PAGE.replace('<head>', '<head>' + fn.MARK), html);
t('…and one count: bot:chatgpt-search', calls.length === 1 && /rpc\/track_usage$/.test(calls[0][0]) && JSON.parse(calls[0][1]).p_name === 'bot:chatgpt-search', calls);
t('…not kept in any cache', r.res.headers.get('cache-control') === 'private, no-store' && !r.res.headers.get('etag') && !r.res.headers.get('netlify-cdn-cache-control'));
calls.length = 0;
r = await run(bots[0][0], { status: 410 });
t('a gone job (410) keeps its status and is counted', r.res.status === 410 && calls.length === 1);
calls.length = 0;
r = await run(bots[0][0], { status: 301 });
t('a redirect is not counted', r.res.status === 301 && calls.length === 0);
r = await run(bots[0][0], { type: 'application/json', body: '{}' });
t('something that is not a page is not counted or changed', (await r.res.text()) === '{}' && calls.length === 0);
r = await run(bots[0][0], { method: 'HEAD' });
t('a HEAD request passes through', r.res === undefined && calls.length === 0);
dbDown = true;
r = await run(bots[14][0]);
t('the database not answering does not break the page', r.res.status === 200 && (await r.res.text()).includes('<title>x</title>'));
t('the function steps aside if it fails', fn.config.onError === 'bypass');

/* every group has a plain name in the admin, and every counter name is one the database accepts */
const admin = fs.readFileSync(path.join(ROOT, 'js/admin.js'), 'utf8');
for (const g of lib.BOT_GROUPS) t('group ' + g + ' has a label and a valid counter name', new RegExp("(^|[\\s{])'?" + g + "'?: \\[", 'm').test(admin) && /^[a-z0-9_:-]{1,40}$/.test('bot:' + g));
console.log(fails ? fails + ' FAILURES' : 'all bot checks passed'); process.exit(fails ? 1 : 0);
