import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createPageErrorMonitor, expectPublicPage, mockBrowserSupabase } from "./support";

test("anonymous editor supports device preview and real Luau/JSON downloads", async ({ page }) => {
  const monitor = createPageErrorMonitor(page);
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor?template=fps-hud");

  await page.getByRole("button", { name: "Mobile", exact: true }).click();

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

test("save falls back to a local JSON download when logged out", async ({ page }) => {
  const monitor = createPageErrorMonitor(page);
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/editor?template=main-menu");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save project", exact: true }).click();
  const download = await downloadPromise;
  const project = JSON.parse(await readFile((await download.path())!, "utf8")) as { gui?: { elements?: unknown[] } };
  expect(Array.isArray(project.gui?.elements)).toBe(true);

  await monitor.assertClean("Anonymous save fallback");
});
