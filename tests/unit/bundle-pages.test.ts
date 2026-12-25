import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement, isValidElement, type ReactNode } from "react";

mock.module("next/link", {
  defaultExport: (props: { href?: string; children?: ReactNode }) => createElement("a", { href: props.href }, props.children),
});
mock.module("next/image", {
  defaultExport: (props: { src?: string; alt?: string }) => createElement("img", { src: props.src, alt: props.alt }),
});
mock.module("@/components/ui/button", {
  namedExports: { buttonVariants: () => "button" },
});

import { BUNDLE_CONFIG, PAID_TEMPLATES, TIER_CONFIG, resolvePaidProduct } from "../../src/lib/paid-template-catalog";
import sitemap from "../../src/app/sitemap";
import type { TemplateStatusPayload } from "../../src/components/templates/PaidTemplateExperience";

const pageSource = readFileSync("src/app/bundles/[slug]/page.tsx", "utf8");
const panelSource = readFileSync("src/components/templates/BundlePurchasePanel.tsx", "utf8");
const hubSource = readFileSync("src/app/templates/page.tsx", "utf8");

function walk(node: ReactNode, visit: (el: ReactNode & { type?: unknown; props?: Record<string, unknown> }) => void) {
  if (!isValidElement(node)) return;
  visit(node as never);
  const children = (node.props as { children?: ReactNode }).children;
  if (Array.isArray(children)) children.forEach((child) => walk(child, visit));
  else walk(children, visit);
}

function status(owned: boolean, proEligible = false): TemplateStatusPayload {
  return { authenticated: true, owned, access: owned ? "owned" : "purchase_required", proEligible };
}

test("bundle SSG params and Server metadata match exact SEO copy and length limits", async () => {
  assert(!pageSource.includes('"use client"'));
  const { generateStaticParams, generateMetadata } = await import("../../src/app/bundles/[slug]/page");
  assert.deepEqual(generateStaticParams(), [{ slug: "simulation-3-pack" }, { slug: "all-templates" }]);

  const expected = {
    "simulation-3-pack": [
      "Roblox GUI 3-Template Bundle — $24.99 Once",
      "Three Roblox GUI templates in one bundle for $24.99, one-time. Preview each free, then download the full Luau. No subscription or Pro unlock.",
    ],
    "all-templates": [
      "All 15 Roblox GUI Templates Bundle — $79.99",
      "All 15 Roblox GUI templates in one one-time $79.99 bundle. Preview every template free, then download the full Luau. No subscription required.",
    ],
  } as const;

  for (const [slug, [title, description]] of Object.entries(expected)) {
    const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
    assert.equal(meta.title, title);
    assert.equal(meta.description, description);
    assert(title.length <= 45);
    assert(description.length >= 140 && description.length <= 155);
    assert.deepEqual(meta.alternates, { canonical: `/bundles/${slug}` });
    assert.equal((meta.openGraph as { title?: string })?.title, title);
    assert.equal((meta.twitter as { title?: string })?.title, title);
  }
});

test("bundle pages expose one H1, Product Offer JSON-LD from catalog, preview links and no source", async () => {
  const { default: BundlePage } = await import("../../src/app/bundles/[slug]/page");
  for (const slug of Object.keys(BUNDLE_CONFIG)) {
    const tree = await BundlePage({ params: Promise.resolve({ slug }) });
    let h1Count = 0;
    const hrefs: string[] = [];
    let jsonLd: { offers?: { price?: string } } | undefined;
    walk(tree, (el) => {
      if (el.type === "h1") h1Count += 1;
      const props = el.props as { href?: string; type?: string; dangerouslySetInnerHTML?: { __html: string } } | undefined;
      if (props?.href) hrefs.push(props.href);
      if (props?.type === "application/ld+json" && props.dangerouslySetInnerHTML) {
        jsonLd = JSON.parse(props.dangerouslySetInnerHTML.__html);
      }
    });
    assert.equal(h1Count, 1);
    const standard = resolvePaidProduct({ kind: "bundle", bundleSlug: slug, isPro: false });
    assert.equal(jsonLd?.offers?.price, ((standard?.priceCents ?? 0) / 100).toFixed(2));
    for (const itemSlug of BUNDLE_CONFIG[slug as keyof typeof BUNDLE_CONFIG].templateSlugs) {
      assert(hrefs.includes(`/templates/${itemSlug}`));
    }
    const panelNodes: unknown[] = [];
    walk(tree, (el) => {
      const props = el.props as Record<string, unknown> | undefined;
      if (props?.bundleSlug === slug && props.templateSlugs) panelNodes.push(props);
    });
    assert.equal(panelNodes.length, 1);
  }
  assert(!pageSource.includes("format=json"));
  assert(!pageSource.includes("readFileSync"));
  assert(!pageSource.includes("client.luau"));
  assert(!pageSource.includes("preview.luau"));
});

test("bundle prices, checkout URL contract and panel source boundaries are catalog-driven", () => {
  assert.equal(TIER_CONFIG.track.standardPriceCents, 2499);
  assert.equal(TIER_CONFIG.track.proPriceCents, 1749);
  assert.equal(TIER_CONFIG.all.standardPriceCents, 7999);
  assert.equal(TIER_CONFIG.all.proPriceCents, 5599);
  assert.equal(BUNDLE_CONFIG["simulation-3-pack"].templateSlugs.length, 3);
  assert.equal(BUNDLE_CONFIG["all-templates"].templateSlugs.length, 15);
  assert.equal(BUNDLE_CONFIG["simulation-3-pack"].templateSlugs[0], "steal-egg-raid-kit");
  assert(panelSource.includes("/api/templates/entitlements?slugs="));
  assert(!panelSource.includes("format=status"));
  assert(!panelSource.includes("Promise.all"));
  assert(panelSource.includes("请逐款购买剩余模板避免重复收费"));
  assert(!panelSource.includes("format=json"));
  assert(!panelSource.includes("format=zip`") || panelSource.includes("format=zip"));
  assert(panelSource.includes("/api/checkout?itemType=bundle&bundleSlug=${bundleSlug}"));
  assert(panelSource.includes("window.location.search"));
  assert(panelSource.includes("get(\"checkout\") === \"success\""));
  assert(panelSource.includes("maxAttempts: checkoutSuccess ? 5 : 1"));
  assert(panelSource.includes("intervalMs: 1500"));
  assert(panelSource.includes("ownedCount}/{templateSlugs.length} owned"));
});

test("entitlements fetch makes one request per batch and partial ownership exposes only remaining singles", async () => {
  const { fetchBundleEntitlements, getBundleOfferState } = await import("../../src/components/templates/BundlePurchasePanel");
  const requested: string[] = [];
  const slugs = ["steal-egg-raid-kit", "anime-gacha-rng-ui", "limited-restock-store"];
  const batch = await fetchBundleEntitlements(slugs, async (url) => {
    requested.push(url);
    return new Response(JSON.stringify({
      authenticated: true,
      proEligible: true,
      items: Object.fromEntries(slugs.map((slug, index) => [slug, { ...status(index === 0), proEligible: undefined }])),
    }), { status: 200, headers: { "content-type": "application/json" } });
  });
  assert.equal(requested.length, 1);
  assert.equal(requested[0], `/api/templates/entitlements?slugs=${slugs.join(",")}`);
  assert.equal(batch.length, 3);
  assert.equal(batch[0].proEligible, true, "top-level proEligible backfills item status");

  const partial = getBundleOfferState(batch, slugs);
  assert.equal(partial.ownedCount, 1);
  assert.equal(partial.allOwned, false);
  assert.equal(partial.canBuyBundle, false);
  assert.deepEqual(partial.remainingSlugs, slugs.slice(1));
  const zeroOwnedBatch = batch.map((item) => ({ ...item, owned: false }));
  const noneOwned = getBundleOfferState(zeroOwnedBatch, slugs, { loading: false, error: null });
  assert.equal(noneOwned.canBuyBundle, true);
  assert.equal(getBundleOfferState(zeroOwnedBatch, slugs, { loading: true, error: null }).canBuyBundle, false);
  assert.equal(getBundleOfferState(zeroOwnedBatch, slugs, { loading: false, error: "network failed" }).canBuyBundle, false);
  assert.equal(getBundleOfferState(batch, slugs, { loading: false, error: null }).canBuyBundle, false);
  assert(panelSource.includes("{ loading, error }"));
});

test("checkout success polling checks up to 5 times at 1.5s and never unlocks on query alone", async () => {
  const { pollBundleStatuses } = await import("../../src/components/templates/BundlePurchasePanel");
  const intervals: number[] = [];
  let calls = 0;
  const result = await pollBundleStatuses(
    async () => { calls += 1; return [status(false), status(false)]; },
    { maxAttempts: 5, intervalMs: 1500, sleep: async (ms) => { intervals.push(ms); } },
  );
  assert.equal(calls, 5);
  assert.deepEqual(intervals, [1500, 1500, 1500, 1500]);
  assert.equal(result.every((item) => item.owned), false);

  calls = 0;
  await pollBundleStatuses(
    async () => {
      calls += 1;
      return [status(true), status(calls === 3)];
    },
    { maxAttempts: 5, intervalMs: 1500, sleep: async () => {} },
  );
  assert.equal(calls, 3);
});

test("templates hub adds both bundle links and sitemap places all bundle after 15 paid singles", () => {
  assert(hubSource.includes('href="/bundles/simulation-3-pack"'));
  assert(hubSource.includes('href="/bundles/all-templates"'));
  assert(hubSource.includes("export const metadata: Metadata = {"));
  assert(hubSource.includes("title: OG.title"));
  const urls = sitemap().map((entry) => entry.url);
  const simIndex = urls.findIndex((url) => url.endsWith("/bundles/simulation-3-pack"));
  const allIndex = urls.findIndex((url) => url.endsWith("/bundles/all-templates"));
  assert(simIndex > -1 && allIndex > simIndex);
  for (const paid of PAID_TEMPLATES) {
    const idx = urls.findIndex((url) => url.endsWith(`/templates/${paid.slug}`));
    assert(idx > -1 && idx < allIndex, `${paid.slug} must precede all-templates`);
  }
});
