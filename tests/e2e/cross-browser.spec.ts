import { test } from "@playwright/test";
import { createPageErrorMonitor, expectPublicPage, mockBrowserSupabase } from "./support";

const routes = [
  "/",
  "/templates",
  "/templates/rpg-inventory",
  "/templates/fps-hud",
  "/templates/shop-ui",
  "/templates/leaderboard",
  "/pricing",
  "/editor",
  "/faq",
  "/use-cases/tycoon-ui",
  "/auth/login",
];

for (const route of routes) {
  test(`${route} renders across the browser matrix`, async ({ page }) => {
    const monitor = createPageErrorMonitor(page);
    await mockBrowserSupabase(page);
    await expectPublicPage(page, route);
    await monitor.assertClean(`Cross-browser errors for ${route}`);
  });
}
