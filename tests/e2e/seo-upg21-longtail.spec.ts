import { test, expect } from "@playwright/test";
import { expectPublicPage, mockBrowserSupabase } from "./support";

const BLOGS = [
  {
    slug: "how-to-create-roblox-gui",
    title: "Roblox GUI Tutorial: Build Your First Menu",
    headings: ["Before you start", "Building the frame hierarchy", "Adding layout", "Testing on phone", "Exporting", "FAQ"],
    links: ["/templates", "/blog/roblox-menu-script-tutorial"],
  },
  {
    slug: "roblox-menu-script-tutorial",
    title: "How to Write a Roblox Menu Script in Luau",
    headings: [],
    links: ["/templates/main-menu", "/templates/settings"],
  },
  {
    slug: "roblox-gui-scaling-problems",
    title: "Fix Roblox GUI Scaling on Phones and Tablets",
    headings: [],
    links: ["/guides/fix-gui-scaling", "/blog/how-to-create-roblox-gui"],
  },
] as const;

for (const spec of BLOGS) {
  test(`${spec.slug} renders links and source-matched FAQ schema`, async ({ page }) => {
    await mockBrowserSupabase(page);
    await expectPublicPage(page, `/blog/${spec.slug}`);
    await expect(page).toHaveTitle(`${spec.title} | Roblox GUI Maker`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(spec.title);
    const main = page.locator("main");
    for (const heading of spec.headings) {
      await expect(main.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    }
    for (const href of spec.links) {
      await expect(main.locator(`a[href="${href}"]`).first()).toBeVisible();
    }

    const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    const nodes = scripts.flatMap((text) => {
      const data = JSON.parse(text) as { "@graph"?: Array<Record<string, unknown>> };
      return data["@graph"] ?? [];
    });
    const faq = nodes.find((node) => node["@type"] === "FAQPage");
    const schemaQuestions = (faq?.mainEntity as Array<{ name: string }>).map((item) => item.name);
    const visibleQuestions = (await main.locator("h3 button").allTextContents()).map((text) => text.trim());
    expect(schemaQuestions.length).toBeGreaterThanOrEqual(4);
    expect(schemaQuestions).toEqual(visibleQuestions);
    const breadcrumbs = nodes.filter((node) => node["@type"] === "BreadcrumbList");
    expect(breadcrumbs).toHaveLength(1);
    expect(JSON.stringify(breadcrumbs[0])).toContain(spec.title);
    expect(JSON.stringify(breadcrumbs[0])).not.toContain('"name":"FAQ"');
  });
}

test("plugin and Figma docs carry Coming Soon metadata and planned status", async ({ page }) => {
  const readTechArticle = async () => {
    const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    const nodes = scripts.flatMap((text) => {
      const data = JSON.parse(text) as { "@graph"?: Array<Record<string, unknown>> };
      return data["@graph"] ?? [];
    });
    return nodes.find((node) => node["@type"] === "TechArticle");
  };
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/docs/plugin-guide");
  await expect(page).toHaveTitle("Plugin Guide (Coming Soon) | Roblox GUI Maker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plugin Guide (Coming Soon)");
  await expect(page.locator("main")).toContainText("You will install");
  const pluginArticle = await readTechArticle();
  expect(pluginArticle?.url).toBe("https://roblox-gui-maker.online/docs/plugin-guide");
  expect(pluginArticle?.["@id"]).toBe("https://roblox-gui-maker.online/docs/plugin-guide#techarticle");
  expect(pluginArticle?.dateModified).toBe("2026-12-25");

  await expectPublicPage(page, "/docs/figma-import-guide");
  await expect(page).toHaveTitle("Figma Import Guide (Coming Soon) | Roblox GUI Maker");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Figma Import Guide (Coming Soon)");
  await expect(page.locator("main").getByText("Planned", { exact: true })).toBeVisible();
  await expect(page.locator("main")).toContainText("You will paste");
  await expect(page.locator("main")).toContainText("convert the layout and upload assets automatically");
  const figmaArticle = await readTechArticle();
  expect(figmaArticle?.url).toBe("https://roblox-gui-maker.online/docs/figma-import-guide");
  expect(figmaArticle?.["@id"]).toBe("https://roblox-gui-maker.online/docs/figma-import-guide#techarticle");
  expect(figmaArticle?.dateModified).toBe("2026-12-25");
});

for (const [slug, heading] of [
  ["best-roblox-gui-makers", "What each tool charges, free vs paid"],
  ["roblox-gui-maker-vs-bloxsmith", "Template pricing compared"],
] as const) {
  test(`${slug} explains free templates and current Pro benefits`, async ({ page }) => {
    await mockBrowserSupabase(page);
    await expectPublicPage(page, `/compare/${slug}`);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(main).toContainText("All 13 Roblox GUI Maker templates are free.");
    await expect(main).toContainText("Everything in Free");
    await expect(main).toContainText(/unlimited AI generations/i);
    await expect(main).toContainText(/priority email support/i);
  });
}
