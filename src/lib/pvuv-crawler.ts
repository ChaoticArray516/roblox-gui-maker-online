export const PVUV_CRAWLER_UA_REGEX = /chatgpt-user|oai-searchbot|gptbot|perplexity-user|perplexitybot|claude-user|claude-searchbot|claudebot|bingbot|googlebot|applebot|duckduckbot|duckassistbot|yandexbot|meta-externalagent|bytespider/i;

const NON_PAGE_EXTENSION_REGEX = /\.(?!(?:html?|txt|xml|md)$)[a-z0-9]{1,8}$/i;

export function isCrawlerPageRequest(input: { method: string; ua: string; path: string }): boolean {
  const method = input.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") return false;
  if (!PVUV_CRAWLER_UA_REGEX.test(input.ua)) return false;
  if (input.path.startsWith("/api/") || input.path.startsWith("/_")) return false;
  return !NON_PAGE_EXTENSION_REGEX.test(input.path);
}

export async function reportCrawlerHitToPvuv(input: { ua: string; path: string; ip?: string }): Promise<void> {
  const site = process.env.PVUV_SITE;
  const token = process.env.PVUV_INGEST_TOKEN;
  if (!site || !token) return;

  try {
    await fetch(`https://api.pvuv.ai/v1/sites/${site}/crawler_hits`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        hits: [{ ua: input.ua, path: input.path, ...(input.ip ? { ip: input.ip } : {}), ts: Date.now() }],
      }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});
  } catch {}
}
