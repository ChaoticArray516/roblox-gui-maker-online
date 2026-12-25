import { test, expect } from "@playwright/test";
import { expectPublicPage, mockBrowserSupabase } from "./support";

test("blog hub renders four content groups and working contextual links", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/blog");
  await expect(page).toHaveTitle("Roblox GUI Tutorials & Blog | Roblox GUI Maker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox GUI Tutorials & Blog");
  const main = page.locator("main");
  await expect(main.locator("h2")).toHaveCount(4);
  for (const heading of [
    "Start here: build a Roblox GUI from scratch",
    "Templates and UI kits, with code you can read",
    "Scaling, layout and things that break on phones",
    "Figma, plugins and what is still coming",
  ]) {
    await expect(main.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await expect(main.locator("h3")).toHaveCount(3);
  await expect(main.getByRole("link", { name: "Try Editor Free", exact: true })).toHaveCount(2);
  for (const [name, href] of [
    ["how to create a Roblox GUI", "/blog/how-to-create-roblox-gui"],
    ["free Roblox GUI templates", "/templates"],
    ["Roblox GUI scaling problems", "/blog/roblox-gui-scaling-problems"],
    ["Roblox GUI guides", "/guides"],
  ] as const) {
    await expect(main.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
  await expect(main).toContainText(/Planned|Coming soon/);
});

test("guides hub renders four sections and does not invent paid tiers", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/guides");
  await expect(page).toHaveTitle("Roblox GUI Guides & Tutorials | Roblox GUI Maker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox GUI Guides & Tutorials");
  const main = page.locator("main");
  await expect(main.locator("h2")).toHaveCount(4);
  await expect(main.getByRole("link", { name: "Open the Editor", exact: true })).toHaveCount(2);
  for (const [name, href] of [
    ["How to Fix Roblox GUI Scaling", "/guides/fix-gui-scaling"],
    ["UIListLayout & UIGridLayout Explained", "/guides/uilistlayout-uigridlayout"],
    ["How to Make a Draggable GUI", "/guides/draggable-gui"],
    ["Roblox GUI templates", "/templates"],
  ] as const) {
    await expect(main.getByRole("link", { name, exact: true }).first()).toHaveAttribute("href", href);
  }
  await expect(main).not.toContainText(/Pro\b|\$\d|paid/i);
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const nodes = scripts.flatMap((text) => {
    const data = JSON.parse(text) as { "@graph"?: Array<Record<string, unknown>> };
    return data["@graph"] ?? [];
  });
  const collection = nodes.find((node) => node["@type"] === "CollectionPage");
  expect(collection?.["@id"]).toBe("https://roblox-gui-maker.online/guides#collection");
  expect(collection?.name).toBe("Roblox GUI Guides & Tutorials");
});

test("docs hub shows planned integrations and a source-matched TechArticle", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/docs");
  await expect(page).toHaveTitle("Roblox GUI Maker Docs | Roblox GUI Maker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox GUI Maker Docs");
  const main = page.locator("main");
  await expect(main.getByText("Planned", { exact: true })).toHaveCount(2);
  await expect(main).not.toContainText("Install and use the Roblox Studio plugin.");
  await expect(main).not.toContainText("Convert Figma designs to Roblox GUI objects.");
  await expect(main.getByRole("link", { name: "Open Editor", exact: true })).toHaveCount(2);
  await expect(main.getByRole("link", { name: "Roblox GUI Maker blog", exact: true })).toHaveAttribute("href", "/blog");
  for (const heading of [
    "Editor basics: canvas, layers, properties and export",
    "What each export option gives you",
    "Template development: how a template is structured",
    "Plugin and Figma import: current status",
  ]) {
    await expect(main.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }

  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const nodes = scripts.flatMap((text) => {
    const data = JSON.parse(text) as { "@graph"?: Array<Record<string, unknown>> };
    return data["@graph"] ?? [];
  });
  const article = nodes.find((node) => node["@type"] === "TechArticle");
  expect(article?.headline).toBe("Roblox GUI Maker Docs");
  expect(article?.description).toBe(await main.locator("header p").first().innerText());
});

test("compare hub has six H2 sections and one CollectionPage", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/compare");
  await expect(page).toHaveTitle("Roblox GUI Maker vs Other UI Tools | Roblox GUI Maker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox GUI Maker Comparisons");
  const main = page.locator("main");
  await expect(main.locator("h2")).toHaveCount(6);
  await expect(main.getByRole("heading", { name: "What we compare, and what we leave out" })).toBeVisible();
  await expect(main.getByRole("heading", { name: "Free tiers, code export and trying the tools yourself" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Try Editor Free", exact: true })).toHaveCount(2);
  await expect(main).toContainText("Everything in Free");
  await expect(main).toContainText("Unlimited AI generations");
  await expect(main).toContainText("Priority email support");
  await expect(main).not.toContainText(/\$9\.99|premium|purchase/i);
  await expect(main.getByRole("link", { name: "Roblox GUI templates", exact: true })).toHaveAttribute("href", "/templates");

  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const nodes: Array<Record<string, unknown>> = scripts.flatMap((text): Array<Record<string, unknown>> => {
    const data = JSON.parse(text) as Record<string, unknown>;
    const graph = data["@graph"];
    return Array.isArray(graph) ? graph as Array<Record<string, unknown>> : [data];
  });
  const collections = nodes.filter((node) => node["@type"] === "CollectionPage");
  expect(collections).toHaveLength(1);
  expect(collections[0]["@id"]).toBe("https://roblox-gui-maker.online/compare#collection");
});
