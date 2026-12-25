import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { PAID_TEMPLATES } from "../../src/lib/paid-template-catalog";

const SIM_TITLE = "Roblox GUI 3-Template Bundle — $24.99 Once";
const SIM_META = "Three Roblox GUI templates in one bundle for $24.99, one-time. Preview each free, then download the full Luau. No subscription or Pro unlock.";
const ALL_TITLE = "All 15 Roblox GUI Templates Bundle — $79.99";

test.describe("Bundle landing pages", () => {
  test("SSG pages render exact metadata, one H1, JSON-LD price, preview links and checkout URLs", async ({ page, request }) => {
    const cases = [
      { slug: "simulation-3-pack", title: SIM_TITLE, meta: SIM_META, price: "24.99", count: 3 },
      { slug: "all-templates", title: ALL_TITLE, meta: "All 15 Roblox GUI templates in one one-time $79.99 bundle. Preview every template free, then download the full Luau. No subscription required.", price: "79.99", count: 15 },
    ];
    const secretSamples = PAID_TEMPLATES.flatMap((p) =>
      readFileSync(join(process.cwd(), "private", "templates", p.slug, "client.luau"), "utf-8")
        .split(/\r?\n/).slice(25).map((l) => l.trim()).filter((l) => l.length >= 30).slice(0, 5),
    );
    for (const item of cases) {
      const rawRes = await request.get(`/bundles/${item.slug}`);
      expect(rawRes.status()).toBe(200);
      const rawHtml = await rawRes.text();
      for (const line of secretSamples) expect(rawHtml.includes(line)).toBe(false);
      const res = await page.goto(`/bundles/${item.slug}`);
      expect(res?.status()).toBe(200);
      await expect(page).toHaveTitle(`${item.title} | Roblox GUI Maker`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", item.meta);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/bundles/${item.slug}$`));
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toHaveText(item.title);
      await expect(page.getByRole("link", { name: new RegExp(`Buy Bundle · \\$${item.price}`) })).toHaveAttribute(
        "href",
        `/api/checkout?itemType=bundle&bundleSlug=${item.slug}`,
      );
      const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
      expect(JSON.parse(ld ?? "{}").offers.price).toBe(item.price);
      await expect(page.locator(`a[href^="/templates/"]`).filter({ hasText: /Preview/ })).toHaveCount(item.count);
      await expect(page.getByText("30% discount").first()).toBeVisible();
    }
  });

  test("checkout=success polls entitlements in one request per attempt up to 5 times and never unlocks from query alone", async ({ page }) => {
    let entitlementsCalls = 0;
    let jsonFormatRequests = 0;
    page.on("request", (req) => { if (req.url().includes("format=json")) jsonFormatRequests += 1; });
    await page.route("**/api/templates/entitlements*", async (route) => {
      entitlementsCalls += 1;
      const slugs = ["steal-egg-raid-kit", "anime-gacha-rng-ui", "limited-restock-store"];
      const items = Object.fromEntries(slugs.map((slug) => [slug, { authenticated: true, owned: false, access: "purchase_required", proEligible: false }]));
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ authenticated: true, proEligible: false, items }) });
    });
    await page.goto("/bundles/simulation-3-pack?checkout=success");
    await expect(page.getByText("Checking purchase status…")).toBeHidden({ timeout: 20_000 });
    expect(entitlementsCalls).toBe(5);
    await expect(page.getByText("Owned", { exact: true })).toHaveCount(0);
    await expect(page.getByText("0/3 owned", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Buy Bundle/ })).toBeVisible();
    expect(jsonFormatRequests).toBe(0);
  });

  test("Pro pricing, partial ownership and full ownership states", async ({ page }) => {
    let mode: "pro-partial" | "all" = "pro-partial";
    await page.route("**/api/templates/entitlements*", async (route) => {
      const slugs = ["steal-egg-raid-kit", "anime-gacha-rng-ui", "limited-restock-store"];
      const items = Object.fromEntries(slugs.map((slug, index) => {
        const owned = mode === "all" || index === 0;
        return [slug, { authenticated: true, owned, access: owned ? "owned" : "purchase_required", proEligible: !owned }];
      }));
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ authenticated: true, proEligible: mode !== "all", items }) });
    });
    await page.goto("/bundles/simulation-3-pack");
    const bundlePanel = page.locator('section[aria-labelledby="bundle-access-heading"]');
    await expect(bundlePanel.getByText("1/3 owned", { exact: true })).toBeVisible();
    await expect(bundlePanel.getByText("已拥有1/3，请逐款购买剩余模板避免重复收费", { exact: true })).toBeVisible();
    await expect(bundlePanel.getByRole("link", { name: /Buy Bundle/ })).toHaveCount(0);
    await expect(bundlePanel.locator('a[href="/templates/anime-gacha-rng-ui"]')).toBeVisible();
    await expect(bundlePanel.locator('a[href="/templates/limited-restock-store"]')).toBeVisible();
    mode = "all";
    await page.getByRole("button", { name: "Retry status" }).count().then(async (count) => {
      if (count) await page.getByRole("button", { name: "Retry status" }).click();
    });
    await page.reload();
    await expect(page.getByText("Owned", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download ZIP" })).toHaveCount(3);
    await expect(page.getByRole("link", { name: /Buy Bundle/ })).toHaveCount(0);
  });

  test("/templates links to both bundles and sitemap lists all bundle after paid singles", async ({ page, request }) => {
    await page.goto("/templates");
    await expect(page.locator('a[href="/bundles/simulation-3-pack"]')).toBeVisible();
    await expect(page.locator('a[href="/bundles/all-templates"]')).toBeVisible();
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml.indexOf("/bundles/simulation-3-pack")).toBeLessThan(xml.indexOf("/bundles/all-templates"));
    for (const item of PAID_TEMPLATES) expect(xml).toContain(`/templates/${item.slug}`);
    expect(xml).toContain("/bundles/simulation-3-pack");
    expect(xml).toContain("/bundles/all-templates");
  });
});
