import { test, expect } from "@playwright/test";
import { createPageErrorMonitor, expectPublicPage } from "./support";

for (const route of ["/", "/templates", "/pricing", "/editor", "/editor?project=missing-project"]) {
  test(`missing Supabase public config does not crash ${route}`, async ({ page }) => {
    const monitor = createPageErrorMonitor(page);
    await expectPublicPage(page, route);
    await monitor.assertClean(`Missing Supabase config for ${route}`);
  });
}

test("missing Supabase config preserves the pending-save fallback", async ({ page }) => {
  const monitor = createPageErrorMonitor(page);
  await page.addInitScript(() => {
    sessionStorage.setItem("pending_save_v1", "1");
  });
  await expectPublicPage(page, "/editor");
  await monitor.assertClean("Missing Supabase config pending save");
});

test("missing Supabase config returns JSON 503 for Pro checkout", async ({ request }) => {
  const response = await request.get("/api/checkout?productId=prod_test_pro_monthly");
  expect(response.status()).toBe(503);
  expect(response.headers()["content-type"]).toContain("application/json");
});

for (const route of ["/auth/login", "/auth/signup"]) {
  test(`missing Supabase config shows a recoverable auth error on ${route}`, async ({ page }) => {
    const monitor = createPageErrorMonitor(page);
    await expectPublicPage(page, route);
    await page.locator('input[type="email"]').fill("qa@example.com");
    await page.locator('input[type="password"]').fill("not-a-real-password");
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText("Authentication is unavailable in this environment. Please try again later.")).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeEnabled();
    await monitor.assertClean(`Auth fallback for ${route}`);
  });
}
