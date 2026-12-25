import { test, expect } from "@playwright/test";
import { createPageErrorMonitor, mockBrowserSupabase } from "./support";

const TITLE = "Free Roblox GUI Maker & UI Builder Online";
const DESCRIPTION =
  "Build Roblox game UI free with our drag-and-drop Roblox GUI maker. Generate editable Luau with AI, remix 13 free templates, and export. No login.";
const H1 = "Roblox GUI Maker — Build Game UI Visually & Export Clean Luau";
const SUBTITLE =
  "Use this free Roblox UI maker to compose game interfaces on a drag-and-drop canvas, generate editable Luau from plain English, or remix any of our 13 free templates and paste straight into Roblox Studio.";

const B_H2S = [
  "Why Choose This Roblox GUI Maker",
  "From Prompt to Playable UI in Three Steps",
  "Free Roblox GUI Maker with 50 Monthly AI Credits",
  "Roblox UI Maker for Every Game Genre",
  "Clean Luau Export — No Lock-In",
];

const BANNED =
  /premium template|marketplace template|\$9\.99 one-time|exporting requires purchase|full commercial usage rights|open soon|warmly welcome|delve|leverage|seamless|robust|fast-paced/i;

function countMatches(text: string, needle: string) {
  return (text.toLowerCase().match(new RegExp(needle, "g")) ?? []).length;
}

test("homepage TDK, social metadata and FAQ JSON-LD share exact sources", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  // Next 16: root layout title.template does not apply to the root page in the same segment.
  await expect(page).toHaveTitle(TITLE);
  expect(TITLE.length).toBe(41);
  expect(DESCRIPTION.length).toBe(145);

  const metaDescription = await page.locator('meta[name="description"]').getAttribute("content");
  const ogDescription = await page.locator('meta[property="og:description"]').getAttribute("content");
  const twitterDescription = await page.locator('meta[name="twitter:description"]').getAttribute("content");
  expect(metaDescription).toBe(DESCRIPTION);
  expect(ogDescription).toBe(DESCRIPTION);
  expect(twitterDescription).toBe(DESCRIPTION);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", TITLE);
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", TITLE);

  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  const ogUrl = await page.locator('meta[property="og:url"]').getAttribute("content");
  expect(canonical).toBe("https://roblox-gui-maker.online");
  expect(ogUrl).toBe(canonical);

  const scriptText = await page.locator("script#home-jsonld").textContent();
  const schema = JSON.parse(scriptText ?? "{}") as {
    "@graph": Record<string, unknown>[];
  };
  expect(schema["@graph"].map((node) => node["@type"])).toEqual([
    "WebSite",
    "Organization",
    "SoftwareApplication",
    "FAQPage",
  ]);
  const serialized = JSON.stringify(schema);
  for (const banned of ["aggregateRating", "SearchAction", "HowTo"]) {
    expect(serialized).not.toContain(banned);
  }

  const faqSection = page.locator("main section", {
    has: page.getByRole("heading", { name: "Frequently asked questions", exact: true }),
  });
  const domQuestions: string[] = [];
  const domAnswers: string[] = [];
  for (const details of await faqSection.locator("details").all()) {
    domQuestions.push((await details.locator("summary").textContent()) ?? "");
    domAnswers.push((await details.locator("p").textContent()) ?? "");
  }
  const faqNode = schema["@graph"][3] as {
    mainEntity: { name: string; acceptedAnswer: { text: string } }[];
  };
  expect(domQuestions).toHaveLength(8);
  expect(faqNode.mainEntity.map((item) => item.name)).toEqual(domQuestions);
  expect(faqNode.mainEntity.map((item) => item.acceptedAnswer.text)).toEqual(domAnswers);

  const mainText = (await page.locator("main").textContent()) ?? "";
  expect(mainText).not.toContain("$9.99");
  expect(mainText).not.toMatch(/premium|marketplace/i);
  expect(BANNED.test(mainText)).toBe(false);
});

test("SSR HTML without JavaScript keeps hero, long-form sections, links and keyword budget", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.locator("h1")).toHaveText(H1);
  await expect(page.getByText(SUBTITLE, { exact: true })).toBeVisible();
  const hero = page.locator("main > section").first();
  await expect(hero.getByRole("link", { name: "Start Building Free", exact: true })).toHaveAttribute(
    "href",
    "/editor",
  );
  await expect(
    hero.getByRole("link", { name: "Browse 13 Free Templates", exact: true }),
  ).toHaveAttribute("href", "/templates");
  await expect(hero.getByText("Free · No login required · 50 free credits")).toBeVisible();

  const h2s = await page.locator("main section h2").allTextContents();
  for (const h2 of B_H2S) expect(h2s).toContain(h2);

  const expectedLinks: [string, string][] = [
    ["Roblox GUI script generator", "/script-generator"],
    ["GUI scaling guide", "/guides/fix-gui-scaling"],
    ["pricing page", "/pricing"],
    ["free Roblox shop UI template", "/templates/shop-ui"],
    ["free Roblox inventory GUI template", "/templates/rpg-inventory"],
  ];
  for (const [label, href] of expectedLinks) {
    await expect(page.locator("main").getByRole("link", { name: label, exact: true }).first()).toHaveAttribute("href", href);
  }

  const showcase = page.locator("main figure img");
  await expect(showcase).toHaveCount(3);
  for (const img of await showcase.all()) {
    await expect(img).toHaveAttribute("loading", "lazy");
    await expect(img).toHaveAttribute("width", /.+/);
    await expect(img).toHaveAttribute("height", /.+/);
    await expect(img).toHaveAttribute("sizes", /.+/);
  }

  const scopedTexts: string[] = [];
  scopedTexts.push((await hero.locator(":scope > div").first().textContent()) ?? "");
  for (const h2 of B_H2S) {
    const section = page.locator("main section", { has: page.getByRole("heading", { name: h2, exact: true }) });
    scopedTexts.push((await section.textContent()) ?? "");
  }
  const faqSection = page.locator("main section", {
    has: page.getByRole("heading", { name: "Frequently asked questions", exact: true }),
  });
  scopedTexts.push((await faqSection.textContent()) ?? "");
  const scoped = scopedTexts.join("\n");
  expect(countMatches(scoped, "roblox gui maker")).toBe(8);
  expect(countMatches(scoped, "roblox ui maker")).toBe(3);

  const cardSection = page.locator("main section", {
    has: page.getByRole("heading", { name: "13 Free Roblox GUI Templates & Examples Ready to Remix", exact: true }),
  });
  const cardItems = cardSection.locator("ul li").filter({ has: page.locator('a[href^="/editor?template="]') });
  await expect(cardItems).toHaveCount(8);
  for (const card of await cardItems.all()) {
    const cardText = (await card.textContent()) ?? "";
    expect(cardText).toContain("Free");
    expect(countMatches(cardText, "roblox gui maker")).toBe(0);
    expect(countMatches(cardText, "roblox ui maker")).toBe(0);
    const editorHref = await card.locator('a[href^="/editor?template="]').getAttribute("href");
    const slug = editorHref?.split("template=")[1];
    await expect(card.locator(`a[href="/templates/${slug}"]`).first()).toBeVisible();
    await expect(card.getByRole("link", { name: "View template", exact: true })).toHaveAttribute("href", `/templates/${slug}`);
    await expect(card.getByRole("link", { name: /Open in editor/ })).toHaveAttribute("href", `/editor?template=${slug}`);
  }

  await expect(page.getByRole("link", { name: "Tycoon UI" })).toHaveAttribute("href", "/use-cases/tycoon-ui");
  await expect(page.getByText("Yes (13 free)", { exact: true })).toBeVisible();

  const finalCta = page.locator("main section", {
    has: page.getByRole("heading", { name: "Start building your Roblox GUI for free", exact: true }),
  });
  await expect(finalCta.getByText("Free drag-and-drop editor, 13 free templates, clean Luau export, and 50 monthly AI credits.", { exact: true })).toBeVisible();
  await expect(finalCta.getByRole("link", { name: "Start Building Free", exact: true })).toHaveAttribute("href", "/editor");
  await expect(finalCta.getByRole("link", { name: "View Pricing", exact: true })).toHaveAttribute("href", "/pricing");
  await expect(finalCta.getByRole("link", { name: "Browse All 13 Free Templates", exact: true })).toHaveAttribute("href", "/templates");

  await context.close();
});

test("tool island selects a free template and hands a trimmed prompt to the editor", async ({ page }) => {
  const monitor = createPageErrorMonitor(page);
  await mockBrowserSupabase(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByText("1. Pick a free template", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(6);
  await page.getByRole("radio", { name: "Shop UI", exact: true }).click();
  await page.locator("textarea").first().fill("  neon shop UI with countdown  ");
  await page.getByRole("button", { name: "Start Creating Free", exact: true }).click();

  await expect(page).toHaveURL(/\/editor\?template=shop-ui$/);
  await page.getByRole("button", { name: "AI", exact: true }).first().click();
  await expect(page.locator("#ai-prompt")).toHaveValue("neon shop UI with countdown");
  const stored = await page.evaluate(() => sessionStorage.getItem("homepage_ai_prompt"));
  expect(stored).toBeNull();

  await monitor.assertClean("Homepage tool island to editor flow");
});
