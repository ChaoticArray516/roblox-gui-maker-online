import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createPageErrorMonitor, expectPublicPage, mockBrowserSupabase } from "./support";

test("anonymous editor supports device preview and real Luau/JSON downloads", async ({ page }) => {
  const monitor = createPageErrorMonitor(page);
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor?template=fps-hud");

  await page.getByRole("button", { name: "Mobile", exact: true }).click();

  await expect(page.getByText("Free · No watermark", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByText("Export Options · Free", { exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem")).toHaveCount(7);
  await page.getByRole("button", { name: "Export", exact: true }).click();

  const luauDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Luau", exact: true }).click();
  const luauDownload = await luauDownloadPromise;
  const luau = await readFile((await luauDownload.path())!, "utf8");
  expect(luau).toContain("ScreenGui");

  const jsonDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON", exact: true }).click();
  const jsonDownload = await jsonDownloadPromise;
  const project = JSON.parse(await readFile((await jsonDownload.path())!, "utf8")) as { gui?: { elements?: unknown[] } };
  expect(Array.isArray(project.gui?.elements)).toBe(true);

  await monitor.assertClean("Anonymous editor download flow");
});

test("sidebar free template card loads the selected template onto the canvas", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor");

  const sidebar = page.getByRole("complementary").first();
  await sidebar.getByRole("link", { name: "FPS HUD", exact: true }).click();
  await page.waitForURL("**/editor?template=fps-hud");

  await page.getByRole("button", { name: "Hierarchy", exact: true }).click();
  await expect(page.getByText("AmmoCounter", { exact: true })).toBeVisible();
  await expect(page.getByText("HealthBar", { exact: true })).toBeVisible();
});

test("save falls back to a local JSON download when logged out", async ({ page }) => {
  const monitor = createPageErrorMonitor(page);
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor?template=main-menu");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project", exact: true }).click();
  const download = await downloadPromise;
  const project = JSON.parse(await readFile((await download.path())!, "utf8")) as { gui?: { elements?: unknown[] } };
  expect(Array.isArray(project.gui?.elements)).toBe(true);
  const toast = page.getByRole("status");
  await expect(toast).toContainText("Local backup downloaded. Log in to save to the cloud — your edits will auto-save when you return.");
  await expect(toast.getByRole("link", { name: "Log in to save" })).toHaveAttribute(
    "href",
    "/auth/login?next=%2Feditor%3Ftemplate%3Dmain-menu",
  );

  await monitor.assertClean("Anonymous save fallback");
});

test("editor metadata and visible FAQ use the same four questions as JSON-LD", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor");

  await expect(page).toHaveTitle("Roblox UI Builder & Visual GUI Editor | Roblox GUI Maker");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Build Roblox UI on a free drag-and-drop canvas, generate Luau with AI, and export clean scripts for Studio. No login required; sign in to save projects.",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Roblox UI Builder — Visual Drag-and-Drop GUI Editor",
  );
  await expect(page.getByRole("heading", { name: "Editor questions", exact: true })).toBeVisible();

  const schemaText = await page.locator("#editor-jsonld").textContent();
  const jsonLd = JSON.parse(schemaText ?? "{}") as { "@graph"?: Array<Record<string, unknown>> };
  const schema = jsonLd["@graph"] ?? [];
  const faqNode = schema.find((node) => node["@type"] === "FAQPage");
  const questions = faqNode?.mainEntity as Array<{ name: string }>;
  expect(questions).toHaveLength(4);
  for (const question of questions) {
    await expect(page.getByText(question.name, { exact: true })).toBeVisible();
  }
});

test("anonymous onboarding explains demo mode and login benefits", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor?template=fps-hud");

  const onboarding = page.getByLabel("Getting started");
  await expect(onboarding).toContainText("no login required");
  await expect(onboarding).toContainText("50 free AI credits/month");
  await onboarding.getByRole("button", { name: "Describe your UI", exact: true }).click();

  await expect(page.locator("#ai-prompt")).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
  await expect(page.getByText(/Demo mode \(no login required, free Luau export\)/)).toBeVisible();
});

test("free credits use the API upgrade URL and explain the 402 state", async ({ page }) => {
  const session = JSON.stringify({
    access_token: "test-access-token",
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: "free-user", aud: "authenticated", role: "authenticated" },
  });
  await page.context().addCookies([{
    name: "sb-127-auth-token",
    value: `base64-${Buffer.from(session).toString("base64url")}`,
    url: "http://127.0.0.1:3100",
  }]);
  await page.route(/\/auth\/v1\/user/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { id: "free-user" } }),
    });
  });
  await page.route(/\/rest\/v1\/profiles/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ credits_remaining: 3, plan: "Free" }),
    });
  });
  await page.route("**/api/ai/generate", async (route) => {
    await route.fulfill({
      status: 402,
      contentType: "application/json",
      body: JSON.stringify({ error: "No credits remaining", remaining: 0, upgradeUrl: "/pricing?from=credits" }),
    });
  });
  await expectPublicPage(page, "/editor?template=fps-hud");
  await page.getByRole("button", { name: "AI", exact: true }).click();

  await expect(page.getByText(/3 of 50 AI credits left this month/)).toBeVisible();
  await page.locator("#ai-prompt").fill("A tactical FPS HUD");
  await page.getByRole("button", { name: /Generate (my first )?GUI/ }).click();

  await expect(page.getByText("You've used all 50 monthly AI credits", { exact: true })).toBeVisible();
  await expect(page.getByText(/still edit on the canvas and export clean Luau for free/)).toBeVisible();
  const upgradeCard = page.getByText("You've used all 50 monthly AI credits", { exact: true }).locator("..");
  await expect(upgradeCard.getByRole("link", { name: "View Pro plans", exact: true })).toHaveAttribute(
    "href",
    "/pricing?from=credits",
  );
});

test("AI generation exposes a labeled four-step progress indicator", async ({ page }) => {
  await mockBrowserSupabase(page);
  await page.route("**/api/ai/generate", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
  });
  await expectPublicPage(page, "/editor");
  await page.getByRole("button", { name: "AI", exact: true }).click();
  await page.locator("#ai-prompt").fill("A clean main menu");
  await page.getByRole("button", { name: /Generate (my first )?GUI/ }).click();

  await expect(page.getByText("Step 1/4", { exact: false })).toBeVisible();
  const progress = page.getByRole("progressbar");
  await expect(progress).toBeVisible();
  await expect(progress).toHaveAttribute("max", "100");
  await expect(progress).toHaveAttribute("aria-label", "AI generation progress");
});

test("cloud save success links directly to My Projects", async ({ page }) => {
  const session = JSON.stringify({
    access_token: "test-access-token",
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: "free-user", aud: "authenticated", role: "authenticated" },
  });
  await page.context().addCookies([{
    name: "sb-127-auth-token",
    value: `base64-${Buffer.from(session).toString("base64url")}`,
    url: "http://127.0.0.1:3100",
  }]);
  await page.route(/\/auth\/v1\/user/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { id: "free-user" } }),
    });
  });
  await page.route(/\/rest\/v1\/projects/, async (route) => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: "project-1" }),
    });
  });
  await expectPublicPage(page, "/editor?template=main-menu");
  await page.getByRole("button", { name: "Save project", exact: true }).click();

  const toast = page.getByRole("status");
  await expect(toast).toContainText("Saved to cloud");
  await expect(toast.getByRole("link", { name: "My Projects", exact: true })).toHaveAttribute(
    "href",
    "/dashboard/projects",
  );
});

test("first live generation reports free usage and successful cloud auto-save", async ({ page }) => {
  const session = JSON.stringify({
    access_token: "test-access-token",
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: "free-user", aud: "authenticated", role: "authenticated" },
  });
  await page.context().addCookies([{
    name: "sb-127-auth-token",
    value: `base64-${Buffer.from(session).toString("base64url")}`,
    url: "http://127.0.0.1:3100",
  }]);
  await page.route(/\/auth\/v1\/user/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { id: "free-user" } }),
    });
  });
  await page.route(/\/rest\/v1\/profiles/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ credits_remaining: 50, plan: "Free" }),
    });
  });
  let savedElements: Array<{ name?: string }> = [];
  await page.route(/\/rest\/v1\/projects/, async (route) => {
    const body = route.request().postDataJSON() as {
      gui_json?: { gui?: { elements?: Array<{ name?: string }> } };
    };
    savedElements = body.gui_json?.gui?.elements ?? [];
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: "project-1" }),
    });
  });
  await page.route("**/api/ai/generate", async (route) => {
    const payload = {
      elements: [{ id: "root", type: "ScreenGui", name: "Generated GUI", parentId: null, properties: {} }],
    };
    await route.fulfill({
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "X-Generation-Id": "generation-1",
        "X-Free-First": "1",
      },
      body: `data: ${JSON.stringify(payload)}\n\ndata: [DONE]\n\n`,
    });
  });
  await expectPublicPage(page, "/editor");
  await page.getByRole("button", { name: "AI", exact: true }).click();
  await page.locator("#ai-prompt").fill("A clean main menu");
  await page.getByRole("button", { name: /Generate (my first )?GUI/ }).click();

  await expect(page.getByText(/Generated 1 element · First live generation free/)).toBeVisible();
  await expect(page.getByText(/· Saved to cloud/)).toBeVisible();
  expect(savedElements).toHaveLength(1);
  expect(savedElements[0]?.name).toBe("Generated GUI");
});

test("Pro onboarding does not describe the Free monthly credit limit", async ({ page }) => {
  const session = JSON.stringify({
    access_token: "test-access-token",
    refresh_token: "test-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: "pro-user", aud: "authenticated", role: "authenticated" },
  });
  await page.context().addCookies([{
    name: "sb-127-auth-token",
    value: `base64-${Buffer.from(session).toString("base64url")}`,
    url: "http://127.0.0.1:3100",
  }]);
  await page.route(/\/auth\/v1\/user/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user: { id: "pro-user" } }),
    });
  });
  await page.route(/\/rest\/v1\/profiles/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ credits_remaining: null, plan: "Pro" }),
    });
  });
  await expectPublicPage(page, "/editor");

  const onboarding = page.getByLabel("Getting started");
  await expect(onboarding).toContainText("Pro plan — unlimited AI generations");
  await expect(onboarding).not.toContainText("50 credits/month");
});
