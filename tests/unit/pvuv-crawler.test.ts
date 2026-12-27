import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest, type NextFetchEvent } from "next/server";
import { isCrawlerPageRequest, reportCrawlerHitToPvuv } from "../../src/lib/pvuv-crawler";
import { proxy } from "../../src/proxy";

const CHROME_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

test("isCrawlerPageRequest matches AI and search crawler UAs on pages", () => {
  const uas = [
    "Mozilla/5.0 (compatible; ChatGPT-User/1.0)",
    "Mozilla/5.0 (compatible; OAI-SearchBot/1.0)",
    "Mozilla/5.0 (compatible; GPTBot/1.0)",
    "PerplexityBot/1.0",
    "ClaudeBot/1.0",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0)",
  ];
  for (const ua of uas) {
    assert.equal(isCrawlerPageRequest({ method: "GET", ua, path: "/templates/leaderboard" }), true, ua);
  }
});

test("isCrawlerPageRequest excludes normal Chrome UA, non-page methods and asset paths", () => {
  assert.equal(isCrawlerPageRequest({ method: "GET", ua: CHROME_UA, path: "/templates" }), false);
  assert.equal(isCrawlerPageRequest({ method: "POST", ua: "Googlebot", path: "/templates" }), false);
  for (const path of ["/logo.jpg", "/styles.css", "/app.js", "/favicon.ico", "/api/track", "/_next/data/page.json"]) {
    assert.equal(isCrawlerPageRequest({ method: "GET", ua: "Googlebot", path }), false, path);
  }
});

test("isCrawlerPageRequest includes sitemap.xml, robots.txt, llms.txt, html and extensionless paths", () => {
  for (const path of ["/sitemap.xml", "/robots.txt", "/llms.txt", "/index.html", "/templates"]) {
    assert.equal(isCrawlerPageRequest({ method: "HEAD", ua: "Googlebot", path }), true, path);
  }
});

test("reportCrawlerHitToPvuv skips fetch when env is missing or empty", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response("ok");
  }) as typeof fetch;

  try {
    delete process.env.PVUV_SITE;
    delete process.env.PVUV_INGEST_TOKEN;
    await reportCrawlerHitToPvuv({ ua: "Googlebot", path: "/" });

    process.env.PVUV_SITE = "62yAovfi";
    process.env.PVUV_INGEST_TOKEN = "";
    await reportCrawlerHitToPvuv({ ua: "Googlebot", path: "/" });

    delete process.env.PVUV_INGEST_TOKEN;
    process.env.PVUV_SITE = "";
    process.env.PVUV_INGEST_TOKEN = "token";
    await reportCrawlerHitToPvuv({ ua: "Googlebot", path: "/" });
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.PVUV_SITE;
    delete process.env.PVUV_INGEST_TOKEN;
  }
});

test("reportCrawlerHitToPvuv posts expected payload and swallows fetch rejection", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  process.env.PVUV_SITE = "62yAovfi";
  process.env.PVUV_INGEST_TOKEN = "secret-token";

  try {
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return new Response("ok");
    }) as typeof fetch;
    await reportCrawlerHitToPvuv({ ua: "ChatGPT-User", path: "/templates", ip: "1.2.3.4" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.pvuv.ai/v1/sites/62yAovfi/crawler_hits");
    assert.equal((calls[0].init?.headers as Record<string, string>).Authorization, "Bearer secret-token");
    const body = JSON.parse(String(calls[0].init?.body));
    assert.equal(body.hits[0].ua, "ChatGPT-User");
    assert.equal(body.hits[0].path, "/templates");
    assert.equal(body.hits[0].ip, "1.2.3.4");
    assert.equal(typeof body.hits[0].ts, "number");
    assert.equal("status" in body.hits[0], false);

    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    await assert.doesNotReject(reportCrawlerHitToPvuv({ ua: "Googlebot", path: "/" }));
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.PVUV_SITE;
    delete process.env.PVUV_INGEST_TOKEN;
  }
});

test("proxy reports crawler hits via waitUntil on public pages and never runs session on them", async () => {
  const originalFetch = globalThis.fetch;
  const originalSite = process.env.PVUV_SITE;
  const originalToken = process.env.PVUV_INGEST_TOKEN;
  const promises: Promise<unknown>[] = [];
  const event = {
    waitUntil(p: Promise<unknown>) {
      promises.push(p);
    },
  } as unknown as NextFetchEvent;
  let fetched = 0;
  globalThis.fetch = (async () => {
    fetched++;
    return new Response("ok");
  }) as typeof fetch;

  try {
    process.env.PVUV_SITE = "62yAovfi";
    process.env.PVUV_INGEST_TOKEN = "secret-token";

    const publicRes = await proxy(
      new NextRequest("https://example.com/templates", { headers: { "user-agent": "Googlebot", "x-forwarded-for": "5.6.7.8, 1.1.1.1" } }),
      event,
    );
    assert.equal(publicRes.status, 200);
    assert.equal(promises.length, 1);
    await Promise.all(promises);
    assert.equal(fetched, 1);

    promises.length = 0;
    const chromeRes = await proxy(
      new NextRequest("https://example.com/templates", { headers: { "user-agent": CHROME_UA } }),
      event,
    );
    assert.equal(chromeRes.status, 200);
    assert.equal(promises.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalSite === undefined) delete process.env.PVUV_SITE;
    else process.env.PVUV_SITE = originalSite;
    if (originalToken === undefined) delete process.env.PVUV_INGEST_TOKEN;
    else process.env.PVUV_INGEST_TOKEN = originalToken;
  }
});
