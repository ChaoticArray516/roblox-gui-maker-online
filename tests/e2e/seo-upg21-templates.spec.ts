import { test, expect } from "@playwright/test";
import { expectPublicPage, mockBrowserSupabase } from "./support";

const SPECS = [
  {
    slug: "settings",
    title: "Roblox Settings Menu Template | Free GUI",
    meta: "Free Roblox settings menu template with volume sliders, mute and fullscreen toggles, and DataStore saving. Open in the browser editor and export Luau.",
    h1: "Roblox Settings Menu Template",
    headings: ["Volume sliders and display controls that actually bind", "Where this settings panel hooks into your menu script", "Saving settings across sessions with DataStore", "Mobile and fullscreen scaling"],
    links: [["Roblox GUI templates", "/templates"], ["Roblox menu script tutorial", "/blog/roblox-menu-script-tutorial"], ["fix Roblox GUI scaling", "/guides/fix-gui-scaling"], ["Roblox GUI maker", "/"]],
  },
  {
    slug: "loading-screen",
    title: "Roblox Loading Screen Template | Free GUI",
    meta: "Free Roblox loading screen template with an animated progress bar, rotating tips, and a fade-out overlay. Open in the editor and export clean Luau.",
    h1: "Roblox Loading Screen Template",
    headings: ["Wiring the progress bar to ContentProvider", "Loading screen design details that keep players in the game", "Saying what is loading: tips, percentages and status text", "Covering every screen size on join"],
    links: [["Roblox GUI templates", "/templates"], ["how to create a Roblox GUI", "/blog/how-to-create-roblox-gui"], ["Roblox GUI maker", "/"], ["Roblox GUI scaling guide", "/guides/fix-gui-scaling"]],
  },
  {
    slug: "simulator-hud",
    title: "Roblox Simulator HUD Template | Free UI",
    meta: "Free Roblox simulator HUD template with a click button, coin counters, rebirth badge, and pet counter that stay readable on any small phone screen.",
    h1: "Roblox Simulator HUD Template",
    headings: ["What a simulator HUD needs on screen at once", "Why click feedback must feel instant before the server answers", "Rebirth badge and pet counter layout", "Customizing the template in the browser editor"],
    links: [["simulator HUD design guide", "/use-cases/simulator-hud"], ["Roblox GUI templates", "/templates"], ["Roblox GUI maker", "/"], ["Roblox shop GUI tutorial", "/blog/roblox-shop-gui-tutorial"]],
  },
  {
    slug: "health-bar",
    title: "Roblox Health Bar Template | Free UI",
    meta: "Free Roblox health bar template with a tweened fill, damage flash, and a low-health pulse. Works with any Roblox humanoid and scales on mobile screens.",
    h1: "Roblox Health Bar Template",
    headings: ["Hooking the bar to Humanoid.HealthChanged", "Damage flash and low-health pulse without extra scripts", "Scaling the bar for phone screens"],
    links: [["Roblox GUI templates", "/templates"], ["Roblox HUD GUI tutorial", "/blog/roblox-hud-gui-tutorial"], ["Roblox GUI maker", "/"]],
  },
  {
    slug: "daily-rewards",
    title: "Roblox Daily Rewards GUI Template | Free",
    meta: "Free Roblox daily rewards GUI template with a claim button, 7-day streak track, and DataStore saving. Open it in the browser editor and export Luau.",
    h1: "Roblox Daily Rewards GUI Template",
    headings: ["A claim button that resets every 24 hours", "Streak multipliers and where they live in the script", "Saving claimed state with DataStore", "Daily rewards pacing for simulators and tycoons"],
    links: [["Roblox GUI templates", "/templates"], ["roblox menu script tutorial", "/blog/roblox-menu-script-tutorial"], ["roblox shop GUI tutorial", "/blog/roblox-shop-gui-tutorial"], ["Roblox GUI maker", "/"]],
  },
  {
    slug: "main-menu",
    title: "Roblox Main Menu GUI Template | Free",
    meta: "Free Roblox main menu GUI template with Play, Settings and Store buttons, a gradient background, and mobile auto-fit. Export clean Luau in one click.",
    h1: "Roblox Main Menu GUI Template",
    headings: ["Wiring the Play button to your match-start logic", "Button colors, fonts and the gradient background", "Main menu layout on phones and tablets"],
    links: [["Roblox GUI templates", "/templates"], ["roblox menu script tutorial", "/blog/roblox-menu-script-tutorial"], ["Roblox settings menu template", "/templates/settings"], ["Roblox GUI maker", "/"]],
  },
] as const;

for (const spec of SPECS) {
  test(`${spec.slug} renders its upgraded content and matching FAQ schema`, async ({ page }) => {
    await mockBrowserSupabase(page);
    await expectPublicPage(page, `/templates/${spec.slug}`);
    await expect(page).toHaveTitle(`${spec.title} | Roblox GUI Maker`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", spec.meta);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(spec.h1);
    const main = page.locator("main");
    for (const heading of spec.headings) {
      await expect(main.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    }
    for (const [name, href] of spec.links) {
      await expect(main.getByRole("link", { name, exact: true }).first()).toHaveAttribute("href", href);
    }
    await expect(main.getByRole("link", { name: "Open in Web Editor", exact: true })).toHaveCount(2);
    if (spec.slug === "main-menu") {
      await expect(main.getByRole("link", { name: "Studio plugin (coming soon)", exact: true })).toHaveAttribute("href", "/plugin");
    }

    const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    const nodes = scripts.flatMap((text) => {
      const data = JSON.parse(text) as { "@graph"?: Array<Record<string, unknown>> };
      return data["@graph"] ?? [];
    });
    const faq = nodes.find((node) => node["@type"] === "FAQPage");
    const schemaQuestions = (faq?.mainEntity as Array<{ name: string }>).map((item) => item.name);
    const visibleQuestions = (await main.locator("h3 button").allTextContents()).map((text) => text.trim());
    expect(schemaQuestions).toHaveLength(5);
    expect(schemaQuestions).toEqual(visibleQuestions);
  });
}

test("simulator use case renders four focused sections and existing HowTo only", async ({ page }) => {
  await mockBrowserSupabase(page);
  await expectPublicPage(page, "/use-cases/simulator-hud");
  await expect(page).toHaveTitle("Roblox Simulator UI Layout Guide | Free | Roblox GUI Maker");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "How to lay out a Roblox simulator HUD: thumb-zone click button, instant counters, rebirth badge, and a pet strip that reads on a phone screen.",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roblox Simulator UI Layout Guide");
  const main = page.locator("main");
  await expect(main.locator("h2")).toHaveCount(4);
  await expect(main).toContainText("This guide is free, and every template it uses is free too.");
  await expect(main).not.toContainText("monetization lever");
  await expect(main.getByRole("link", { name: "Open the Simulator HUD template", exact: true })).toHaveCount(2);
  await expect(main.getByRole("link", { name: "Open the Simulator HUD template", exact: true }).first()).toHaveAttribute("href", "/editor?template=simulator-hud");
  await expect(main.getByRole("link", { name: "Browse Roblox templates", exact: true }).first()).toHaveAttribute("href", "/templates");
  for (const [name, href] of [
    ["Simulator HUD template", "/templates/simulator-hud"],
    ["Roblox templates", "/templates"],
    ["fix Roblox GUI scaling", "/guides/fix-gui-scaling"],
    ["Roblox GUI maker", "/"],
  ] as const) {
    await expect(main.getByRole("link", { name, exact: true }).first()).toHaveAttribute("href", href);
  }

  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = scripts.flatMap((text) => {
    const data = JSON.parse(text) as { "@graph"?: Array<{ "@type": string }> };
    return (data["@graph"] ?? []).map((node) => node["@type"]);
  });
  expect(types.filter((type) => type === "HowTo")).toHaveLength(1);
  expect(types).not.toContain("FAQPage");
});
