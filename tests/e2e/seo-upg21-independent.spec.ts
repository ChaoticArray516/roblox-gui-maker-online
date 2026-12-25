import { test, expect } from "@playwright/test";
import { expectPublicPage, mockBrowserSupabase } from "./support";

const SCRIPT_TITLE = "Roblox GUI Script Generator | Free Luau | Roblox GUI Maker";
const SCRIPT_DESCRIPTION = "Turn a plain-text prompt into editable Roblox GUI Luau. Describe a UI, refine it on the canvas, then export a LocalScript or Client+Server bundle.";
const PLUGIN_TITLE = "Roblox Studio Plugin (Coming Soon) | Roblox GUI Maker";
const PLUGIN_DESCRIPTION = "The Roblox GUI Maker Studio plugin is coming soon. Import saved projects into StarterGui after approval, or use the free browser editor today.";
const FIGMA_TITLE = "Figma to Roblox UI Converter (Coming Soon) | Roblox GUI Maker";
const FIGMA_DESCRIPTION = "A Figma to Roblox UI converter is in development. See the planned workflow and current limits, and build or import a GUI the free way today.";

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

test("script generator has scoped metadata, nine H2 sections and source-matched FAQ", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/script-generator");
  await expect(page).toHaveTitle(SCRIPT_TITLE);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", SCRIPT_DESCRIPTION);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox GUI Script Generator: Free Luau Code Export");
  await expect(page.locator("main h2")).toHaveCount(9);
  await expect(page.getByRole("heading", { name: "Use a Roblox script GUI template instead of starting from a blank prompt" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What changes between a LocalScript and a Client+Server export" })).toBeVisible();

  const main = page.locator("main");
  await expect(main).not.toContainText(/premium|\$9\.99|purchase|Marketplace template|warmly welcome|delve|leverage|seamless|robust|fast-paced/i);
  for (const [name, href] of [
    ["Roblox GUI templates", "/templates"],
    ["Roblox GUI maker", "/"],
    ["Roblox GUI maker vs other tools", "/compare"],
    ["Roblox GUI docs", "/docs"],
    ["Roblox GUI editor", "/editor"],
  ] as const) {
    await expect(main.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }

  const jsonLd = JSON.parse(await page.locator("#script-generator-jsonld").textContent() ?? "{}") as {
    "@graph"?: Array<Record<string, unknown>>;
  };
  const faq = jsonLd["@graph"]?.find((node) => node["@type"] === "FAQPage");
  expect(faq?.["@id"]).toBe("https://roblox-gui-maker.online/script-generator#faq");
  const schemaQuestions = (faq?.["mainEntity"] as Array<{ name: string }>).map((item) => item.name);
  expect(schemaQuestions).toHaveLength(5);
  const visibleQuestions = (await page.locator("main h3 button").allTextContents()).map((text) => text.trim());
  expect(schemaQuestions).toEqual(visibleQuestions);

  const paragraphs = await main.locator("p").evaluateAll((elements) =>
    elements
      .filter((element) => !element.closest('[data-slot="accordion"]') && !element.closest("pre"))
      .map((element) => element.textContent ?? ""),
  );
  expect(wordCount(paragraphs.join(" "))).toBeLessThanOrEqual(700);
});

test("plugin page describes future availability and offers current free workflows", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/plugin");
  await expect(page).toHaveTitle(PLUGIN_TITLE);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", PLUGIN_DESCRIPTION);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox Studio Plugin (Coming Soon)");
  const main = page.locator("main");
  await expect(main).toContainText("The plugin is not yet available. This page describes what it will do once it passes Roblox Creator Marketplace review.");
  await expect(main.getByRole("heading", { name: "What you can do today without the plugin" })).toBeVisible();
  await expect(main.getByRole("heading", { level: 1 })).not.toContainText("One-Click");
  await expect(main.getByRole("link", { name: "Join Plugin Waitlist" })).toHaveAttribute("href", /^mailto:/);
  await expect(main.getByRole("link", { name: "Roblox GUI templates", exact: true })).toHaveAttribute("href", "/templates");
  await expect(main.getByRole("link", { name: "Roblox GUI script generator", exact: true })).toHaveAttribute("href", "/script-generator");
  await expect(main.getByRole("link", { name: "Figma to Roblox converter (coming soon)", exact: true })).toHaveAttribute("href", "/figma-to-roblox");
  await expect(main.getByRole("link", { name: "Open the Web Editor" })).toHaveAttribute("href", "/editor");
  expect(wordCount(await main.innerText())).toBeGreaterThanOrEqual(400);
  expect(wordCount(await main.innerText())).toBeLessThanOrEqual(480);

  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = scripts.flatMap((text) => {
    const data = JSON.parse(text) as { "@graph"?: Array<{ "@type": string }> };
    return (data["@graph"] ?? []).map((node) => node["@type"]);
  });
  expect(types).not.toContain("FAQPage");
  expect(types).not.toContain("Product");
  expect(types).not.toContain("HowTo");
});

test("Figma converter separates planned conversion from the editor available today", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/figma-to-roblox");
  await expect(page).toHaveTitle(FIGMA_TITLE);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", FIGMA_DESCRIPTION);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Figma to Roblox UI Converter (Coming Soon)");
  const main = page.locator("main");
  await expect(main).toContainText("The converter is not yet available. This page shows the planned workflow and what exists today.");
  await expect(main.locator("h2")).toHaveCount(4);
  await expect(main.getByRole("heading", { name: "What you can do in the browser editor today" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Join Converter Waitlist" })).toHaveAttribute("href", /^mailto:/);
  await expect(main.getByRole("link", { name: "Roblox GUI templates", exact: true })).toHaveAttribute("href", "/templates");
  await expect(main.getByRole("link", { name: "Roblox GUI script generator", exact: true })).toHaveAttribute("href", "/script-generator");
  await expect(main.getByRole("link", { name: "Roblox Studio plugin (coming soon)", exact: true })).toHaveAttribute("href", "/plugin");
  await expect(main.getByRole("link", { name: "Open the Editor" })).toHaveAttribute("href", "/editor");
  expect(wordCount(await main.innerText())).toBeGreaterThanOrEqual(450);
  expect(wordCount(await main.innerText())).toBeLessThanOrEqual(520);

  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = scripts.flatMap((text) => {
    const data = JSON.parse(text) as { "@graph"?: Array<{ "@type": string }> };
    return (data["@graph"] ?? []).map((node) => node["@type"]);
  });
  expect(types.filter((type) => type === "HowTo")).toHaveLength(1);
  expect(types).not.toContain("FAQPage");
  expect(types).not.toContain("Product");
});
