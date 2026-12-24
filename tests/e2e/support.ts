import { expect, type Page } from "@playwright/test";

export function createPageErrorMonitor(page: Page) {
  let errors: string[] = [];

  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console.error: ${message.text()}`);
  });
  page.on("requestfailed", (request) => {
    errors.push(`requestfailed: ${request.method()} ${request.url()} ${request.failure()?.errorText ?? ""}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(`http ${response.status()}: ${response.url()}`);
    }
  });

  return {
    async assertClean(label: string) {
      await page.waitForTimeout(400);
      expect(errors, label).toEqual([]);
      errors = [];
    },
  };
}

export async function mockBrowserSupabase(page: Page) {
  await page.route(/\/(auth|rest)\/v1\//, async (route) => {
    const url = new URL(route.request().url());
    const body = url.pathname.endsWith("/auth/v1/user") ? { user: null } : [];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

export async function expectPublicPage(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.status(), `HTTP status for ${path}`).toBeLessThan(400);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("h1").first(), `H1 for ${path}`).toBeVisible();
  await expect(page.locator("html"), `Next global error for ${path}`).not.toHaveAttribute("id", "__next_error__");
  await expect(page.locator("[data-fatal-error]"), `Fatal boundary for ${path}`).toHaveCount(0);
}
