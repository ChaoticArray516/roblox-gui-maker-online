import { test } from "@playwright/test";
import { createPageErrorMonitor, expectPublicPage, mockBrowserSupabase } from "./support";

test("all sitemap routes render without browser runtime errors", async ({ page }) => {
  test.setTimeout(240_000);
  const monitor = createPageErrorMonitor(page);
  await mockBrowserSupabase(page);

  const response = await page.request.get("/sitemap.xml");
  const xml = await response.text();
  const routes = [...xml.matchAll(/<loc>https:\/\/roblox-gui-maker\.online([^<]*)<\/loc>/g)].map((match) => match[1] || "/");

  if (routes.length < 63) throw new Error(`Expected at least 63 sitemap routes, received ${routes.length}`);
  if (new Set(routes).size !== routes.length) throw new Error("Sitemap routes must be unique");
  for (const required of ["/", "/templates"]) {
    if (!routes.includes(required)) throw new Error(`Sitemap must include ${required}`);
  }

  for (const route of routes) {
    await expectPublicPage(page, route);
    await monitor.assertClean(`Browser errors for ${route}`);
  }
});
