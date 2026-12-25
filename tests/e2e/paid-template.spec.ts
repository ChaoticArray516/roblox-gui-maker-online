import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { PAID_TEMPLATES } from "../../src/lib/paid-template-catalog";

function postPreviewLines(slug: string): string[] {
  const client = readFileSync(join(process.cwd(), "private", "templates", slug, "client.luau"), "utf-8");
  return client
    .split(/\r?\n/)
    .slice(25)
    .map((l) => l.trim())
    .filter((l) => l.length >= 24);
}

const SLUG = "job-horror-shift-monitor";
const PATH = `/templates/${SLUG}`;
const SECRET_LINE = 'local Players = game:GetService("Players")';
const FIRST_PREVIEW_LINE = "-- Job Horror Shift Monitor (T08) - Client LocalScript UI";

test.describe("T08 paid template vertical slice", () => {
  test("1. detail page SSR/DOM exposes preview metadata and hides full client code", async ({ page, request }) => {
    const rawHtml = await (await request.get(PATH)).text();
    expect(rawHtml).not.toContain(SECRET_LINE);
    expect(rawHtml).not.toContain("Open in Web Editor");

    const response = await page.goto(PATH);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Job Shift Monitor & Anomaly Checklist UI/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /One-time \$7\.99/
    );
    await expect(page.locator("h1")).toHaveText("Job Shift Monitor & Anomaly Checklist UI");
    await expect(page.getByText("$7.99 one-time", { exact: true })).toBeVisible();
    await expect(page.getByText("$7.99").first()).toBeVisible();

    const dom = await page.content();
    expect(dom).not.toContain(SECRET_LINE);
    expect(dom).not.toContain("Open in Web Editor");
    await expect(page.getByText(/Preview only — Copy Code copies these 25 lines only/)).toBeVisible();
    await expect(page.getByText(/25 lines/).first()).toBeVisible();
    expect(dom).toContain(FIRST_PREVIEW_LINE);
    await expect(page.getByRole("button", { name: /Open in Web Editor/i })).toHaveCount(0);
  });

  test("2. anonymous download API returns status 200 and 401 UNAUTHORIZED for downloads", async ({ request }) => {
    const statusRes = await request.get(`/api/templates/${SLUG}/download?format=status`);
    expect(statusRes.status()).toBe(200);
    const status = await statusRes.json();
    expect(status.access).toBe("unauthenticated");
    expect(status.owned).toBe(false);

    for (const suffix of ["", "?format=luau", "?format=json", "?format=zip"]) {
      const res = await request.get(`/api/templates/${SLUG}/download${suffix}`);
      expect(res.status(), suffix || "default").toBe(401);
      expect((await res.json()).code).toBe("UNAUTHORIZED");
    }
  });

  test("3. /editor?template=T08 client-redirects to paid detail page", async ({ page }) => {
    await page.goto(`/editor?template=${SLUG}`);
    await page.waitForURL(`**${PATH}`, { timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe(PATH);
  });

  test("4. /templates Price filter Paid shows all 15 paid templates incl. T08 and Free hides it", async ({ page }) => {
    await page.goto("/templates");
    const priceSelect = page.locator("#filter-price");
    const t08Link = page.locator(`a[href="${PATH}"]`);

    await priceSelect.selectOption("paid");
    await expect(t08Link.first()).toBeVisible();
    await expect(page.getByText("15 templates", { exact: true })).toBeVisible();

    await priceSelect.selectOption("free");
    await expect(t08Link).toHaveCount(0);
  });

  test("5. ?checkout=success never shows Owned for unauthenticated visitor after polling", async ({ page }) => {
    await page.goto(`${PATH}?checkout=success`);
    await expect(page.getByText("Checking purchase status…")).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText("Owned", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Get the full Luau template" })).toBeVisible();
  });

  test("6. desktop and 390px screenshots, no horizontal overflow, record console errors", async ({ page }, testInfo) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PATH);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("t08-desktop.png"), fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("t08-mobile-390.png"), fullPage: true });

    await testInfo.attach("console-errors.json", {
      body: JSON.stringify(consoleErrors, null, 2),
      contentType: "application/json",
    });
    console.log("T08 console errors:", JSON.stringify(consoleErrors));
  });
});

test.describe("All 15 paid templates contract", () => {
  test("SSR HTML, price, preview image, source leak, and anonymous 401 downloads", async ({ request }) => {
    test.setTimeout(180_000);
    for (const item of PAID_TEMPLATES) {
      const path = `/templates/${item.slug}`;
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      const html = (await res.text()).replace(/<!-- -->/g, "");
      expect(html.match(/<h1[\s>]/g)?.length ?? 0, `${path} h1 count`).toBe(1);

      const priceText = `$${(item.standardPriceCents / 100).toFixed(2)} one-time`;
      expect(html, `${path} price`).toContain(priceText);
      expect(html, `${path} catalog price`).toContain(`$${(item.standardPriceCents / 100).toFixed(2)}`);

      const imgMatch = html.match(/\/templates\/[^"'\s&]*\.jpg/);
      expect(imgMatch, `${path} preview image ref`).toBeTruthy();
      const imgRes = await request.get(imgMatch![0]);
      expect(imgRes.status(), `${path} preview image`).toBe(200);
      expect(imgRes.headers()["content-type"]).toContain("image/");

      for (const line of postPreviewLines(item.slug)) {
        expect(html.includes(line), `${path} leaked client.luau line: ${line.slice(0, 50)}`).toBe(false);
      }
      expect(html).not.toContain("Open in Web Editor");

      for (const suffix of ["", "?format=json", "?format=zip"]) {
        const dl = await request.get(`/api/templates/${item.slug}/download${suffix}`);
        expect(dl.status(), `${item.slug}${suffix}`).toBe(401);
        expect((await dl.json()).code).toBe("UNAUTHORIZED");
      }
    }
  });

  test("Browser visits all 15 paid pages with one H1, loaded preview image and zero console errors", async ({ page }) => {
    test.setTimeout(240_000);
    const allErrors: string[] = [];
    for (const item of PAID_TEMPLATES) {
      const path = `/templates/${item.slug}`;
      const pageErrors: string[] = [];
      const onConsole = (msg: { type(): string; text(): string }) => {
        if (msg.type() === "error") pageErrors.push(msg.text());
      };
      const onPageError = (err: Error) => pageErrors.push(`pageerror: ${err.message}`);
      page.on("console", onConsole);
      page.on("pageerror", onPageError);

      const res = await page.goto(path, { waitUntil: "networkidle" });
      expect(res?.status(), path).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      const previewImg = page.locator('main img[src*="templates"]').first();
      await expect(previewImg).toBeVisible();
      expect(await previewImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);

      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      if (pageErrors.length) allErrors.push(`${item.slug}: ${pageErrors.join(" | ")}`);
    }
    expect(allErrors).toEqual([]);
  });
});
