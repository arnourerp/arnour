// Which bot is this? Returns a short group name for the counter bot:<group>, or '' for a person.
// Keep the labels in js/admin.js (BOT_INFO) in step with these groups.
const GROUPS = [
  ['chatgpt-search', /OAI-SearchBot/i],
  ['chatgpt-user', /ChatGPT-User/i],
  ['openai-training', /GPTBot/i],
  ['openai-ads', /OAI-AdsBot/i],
  ['claude', /ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai|Claude-Web/i],
  ['perplexity', /PerplexityBot|Perplexity-User/i],
  ['google-ads', /AdsBot-Google|Mediapartners-Google/i],
  ['google', /Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google/i],
  ['bing', /bingbot|BingPreview|adidxbot/i],
  ['ahrefs', /AhrefsBot|AhrefsSiteAudit/i],
  ['seo-tools', /SemrushBot|MJ12bot|DotBot|DataForSeoBot|BLEXBot|SERankingBot|serpstatbot/i],
  ['link-preview', /facebookexternalhit|LinkedInBot|Twitterbot|^WhatsApp\/|TelegramBot|Slackbot|Discordbot|redditbot|SkypeUriPreview/i],
  ['ai-training', /CCBot|Bytespider|meta-externalagent|meta-externalfetcher|Amazonbot|Applebot|cohere-ai|Diffbot|PetalBot/i],
  /* anything else that calls itself a bot; "Cubot" is an Android phone maker, not a bot */
  ['other-bots', /(?<!cu)bot[\/;:\s)\-_,.+]|(?<!cu)bot$|crawler|spider|crawling|Slurp|HeadlessChrome/i]
];
export function botGroup(ua) {
  const s = String(ua || '');
  if (!s) return '';
  for (const [group, re] of GROUPS) if (re.test(s)) return group;
  return '';
}
export const BOT_GROUPS = GROUPS.map((g) => g[0]);
