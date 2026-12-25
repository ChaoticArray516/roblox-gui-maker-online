import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEMPLATES } from "../../src/lib/templates";
import { TEMPLATE_DETAILS } from "../../src/app/templates/[slug]/data";
import { USE_CASES } from "../../src/app/use-cases/[game-type]/data";

const FORBIDDEN =
  /premium|\$9\.99|purchase|marketplace template|warmly welcome|delve|leverage|seamless|robust|fast-paced/i;
const FORBIDDEN_UC =
  /premium|\$9\.99|purchase|convert|monetization lever|warmly welcome|delve|leverage|seamless|robust|fast-paced/i;

const TEMPLATE_SPECS = [
  {
    slug: "settings",
    title: "Roblox Settings Menu Template | Free GUI",
    meta: "Free Roblox settings menu template with volume sliders, mute and fullscreen toggles, and DataStore saving. Open in the browser editor and export Luau.",
    h1: "Roblox Settings Menu Template",
    headings: [
      "Volume sliders and display controls that actually bind",
      "Where this settings panel hooks into your menu script",
      "Saving settings across sessions with DataStore",
      "Mobile and fullscreen scaling",
    ],
    links: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-menu-script-tutorial", label: "Roblox menu script tutorial" },
      { href: "/guides/fix-gui-scaling", label: "fix Roblox GUI scaling" },
      { href: "/", label: "Roblox GUI maker" },
    ],
  },
  {
    slug: "loading-screen",
    title: "Roblox Loading Screen Template | Free GUI",
    meta: "Free Roblox loading screen template with an animated progress bar, rotating tips, and a fade-out overlay. Open in the editor and export clean Luau.",
    h1: "Roblox Loading Screen Template",
    headings: [
      "Wiring the progress bar to ContentProvider",
      "Loading screen design details that keep players in the game",
      "Saying what is loading: tips, percentages and status text",
      "Covering every screen size on join",
    ],
    links: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/how-to-create-roblox-gui", label: "how to create a Roblox GUI" },
      { href: "/", label: "Roblox GUI maker" },
      { href: "/guides/fix-gui-scaling", label: "Roblox GUI scaling guide" },
    ],
  },
  {
    slug: "simulator-hud",
    title: "Roblox Simulator HUD Template | Free UI",
    meta: "Free Roblox simulator HUD template with a click button, coin counters, rebirth badge, and pet counter that stay readable on any small phone screen.",
    h1: "Roblox Simulator HUD Template",
    headings: [
      "What a simulator HUD needs on screen at once",
      "Why click feedback must feel instant before the server answers",
      "Rebirth badge and pet counter layout",
      "Customizing the template in the browser editor",
    ],
    links: [
      { href: "/use-cases/simulator-hud", label: "simulator HUD design guide" },
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/", label: "Roblox GUI maker" },
      { href: "/blog/roblox-shop-gui-tutorial", label: "Roblox shop GUI tutorial" },
    ],
  },
  {
    slug: "health-bar",
    title: "Roblox Health Bar Template | Free UI",
    meta: "Free Roblox health bar template with a tweened fill, damage flash, and a low-health pulse. Works with any Roblox humanoid and scales on mobile screens.",
    h1: "Roblox Health Bar Template",
    headings: [
      "Hooking the bar to Humanoid.HealthChanged",
      "Damage flash and low-health pulse without extra scripts",
      "Scaling the bar for phone screens",
    ],
    links: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-hud-gui-tutorial", label: "Roblox HUD GUI tutorial" },
      { href: "/", label: "Roblox GUI maker" },
    ],
  },
  {
    slug: "daily-rewards",
    title: "Roblox Daily Rewards GUI Template | Free",
    meta: "Free Roblox daily rewards GUI template with a claim button, 7-day streak track, and DataStore saving. Open it in the browser editor and export Luau.",
    h1: "Roblox Daily Rewards GUI Template",
    headings: [
      "A claim button that resets every 24 hours",
      "Streak multipliers and where they live in the script",
      "Saving claimed state with DataStore",
      "Daily rewards pacing for simulators and tycoons",
    ],
    links: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-menu-script-tutorial", label: "roblox menu script tutorial" },
      { href: "/blog/roblox-shop-gui-tutorial", label: "roblox shop GUI tutorial" },
      { href: "/", label: "Roblox GUI maker" },
    ],
  },
  {
    slug: "main-menu",
    title: "Roblox Main Menu GUI Template | Free",
    meta: "Free Roblox main menu GUI template with Play, Settings and Store buttons, a gradient background, and mobile auto-fit. Export clean Luau in one click.",
    h1: "Roblox Main Menu GUI Template",
    headings: [
      "Wiring the Play button to your match-start logic",
      "Button colors, fonts and the gradient background",
      "Main menu layout on phones and tablets",
    ],
    links: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-menu-script-tutorial", label: "roblox menu script tutorial" },
      { href: "/templates/settings", label: "Roblox settings menu template" },
      { href: "/", label: "Roblox GUI maker" },
    ],
  },
];

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

test("UPG-21 batch 2 template TDK stays within length budgets", () => {
  for (const spec of TEMPLATE_SPECS) {
    const tpl = TEMPLATES[spec.slug];
    assert.equal(tpl.metaTitle, spec.title, spec.slug);
    assert.equal(tpl.h1, spec.h1, spec.slug);
    assert.equal(tpl.metaDescription, spec.meta, spec.slug);
    assert(tpl.metaTitle.length <= 45, `${spec.slug} title length ${tpl.metaTitle.length}`);
    assert(tpl.metaDescription.length >= 140 && tpl.metaDescription.length <= 155,
      `${spec.slug} meta length ${tpl.metaDescription.length}`);
  }
});

test("UPG-21 batch 2 template detail sections, FAQs, links and copy guardrails", () => {
  for (const spec of TEMPLATE_SPECS) {
    const detail = TEMPLATE_DETAILS[spec.slug];
    assert.equal(detail.faqs.length, 5, `${spec.slug} keeps 5 FAQs`);
    assert(detail.extraSections && detail.extraSections.length >= 3, `${spec.slug} extraSections`);
    const headings = detail.extraSections.map((s) => s.heading);
    for (const h of spec.headings) assert(headings.includes(h), `${spec.slug} missing H2 ${h}`);

    const sectionLinks = [
      ...detail.extraSections.flatMap((s) => s.links ?? []),
      ...(detail.whatsInsideLink ? [detail.whatsInsideLink] : []),
      ...(detail.similarExtraLink ? [detail.similarExtraLink] : []),
      { href: "/", label: "Roblox GUI maker" },
    ];
    const allHrefs = new Set([
      ...detail.internalLinks.map((l) => l.href),
      ...sectionLinks.map((l) => l.href),
    ]);
    for (const link of spec.links) {
      assert(
        detail.internalLinks.some((l) => l.href === link.href && l.label === link.label) ||
          sectionLinks.some((l) => l.href === link.href && l.label === link.label),
        `${spec.slug} missing link ${link.label} -> ${link.href}`,
      );
      assert(allHrefs.has(link.href));
    }
    const hrefList = detail.internalLinks.map((l) => l.href);
    assert.equal(new Set(hrefList).size, hrefList.length, `${spec.slug} duplicate internalLinks href`);

    const bodyWords = wordCount(
      [detail.howToUse, ...detail.extraSections.map((s) => s.body)].join(" "),
    );
    assert(bodyWords >= 350 && bodyWords <= 560, `${spec.slug} body words ${bodyWords}`);

    const text = [
      detail.howToUse,
      ...detail.extraSections.map((s) => `${s.heading} ${s.body}`),
      ...detail.faqs.map((f) => `${f.question} ${f.answer}`),
    ].join(" ");
    assert(!FORBIDDEN.test(text), `${spec.slug} forbidden copy: ${text.match(FORBIDDEN)?.[0]}`);
  }
});

test("template copy matches actual Settings and Simulator HUD Luau behavior", () => {
  const settings = TEMPLATE_DETAILS.settings;
  const settingsText = [settings.howToUse, ...settings.extraSections!.map((s) => `${s.heading} ${s.body}`)].join(" ");
  assert(!/music toggle|fullscreen (?:control talks|toggle uses)|fullscreen toggles that actually bind/i.test(settingsText));
  assert.match(settingsText, /no Fullscreen branch|own display logic/);

  const simulator = TEMPLATE_DETAILS["simulator-hud"];
  const simulatorText = [simulator.howToUse, ...simulator.extraSections!.map((s) => `${s.heading} ${s.body}`)].join(" ");
  assert(!/optimistic click updates|increments the local click counter|pet strip|horizontal ScrollingFrame|UIGridLayout|top-left|bottom edge/i.test(simulatorText));
  assert.match(simulatorText, /UpdateClicks/);
  assert.match(simulatorText, /pet counter/i);

  for (const spec of TEMPLATE_SPECS) {
    const detail = TEMPLATE_DETAILS[spec.slug];
    const links = [
      ...detail.internalLinks,
      ...(detail.whatsInsideLink ? [detail.whatsInsideLink] : []),
      ...(detail.similarExtraLink ? [detail.similarExtraLink] : []),
      ...detail.extraSections!.flatMap((s) => s.links ?? []),
    ];
    assert.equal(new Set(links.map((link) => link.href)).size, links.length, `${spec.slug} duplicate rendered link targets`);
  }
});

test("UPG-04 simulator-hud use case data meets 4-H2 and word budgets", () => {
  const uc = USE_CASES["simulator-hud"];
  assert.equal(uc.metaTitle, "Roblox Simulator UI Layout Guide | Free");
  assert(uc.metaTitle.length <= 45);
  assert.equal(uc.h1, "Roblox Simulator UI Layout Guide");
  assert(uc.metaDescription && uc.metaDescription.length >= 140 && uc.metaDescription.length <= 155,
    `meta length ${uc.metaDescription?.length}`);
  assert.equal(uc.primaryCtaLabel, "Open the Simulator HUD template");
  assert.equal(uc.primaryCtaHref, "/editor?template=simulator-hud");
  assert.equal(uc.secondaryCtaLabel, "Browse Roblox templates");

  const expectedHeadings = [
    "What to put in a simulator UI at minimum",
    "Step-by-step: building the layout",
    "Keeping the HUD instant on a slow connection",
    "Using the Simulator HUD template instead of building by hand",
  ];
  assert.deepEqual(uc.bodySections.map((s) => s.heading), expectedHeadings);
  const bodyWords = wordCount(uc.bodySections.map((s) => s.body).join(" "));
  assert(bodyWords <= 650, `bodySections words ${bodyWords}`);
  const checkWords = wordCount([
    uc.intro,
    ...uc.requirements,
    ...uc.steps.map((s) => `${s.name} ${s.text}`),
    ...uc.bodySections.map((s) => `${s.heading} ${s.body}`),
    ...uc.designTips,
  ].join(" "));
  assert(checkWords >= 700, `checkUseCases words ${checkWords}`);

  const allText = [
    uc.intro,
    ...uc.requirements,
    ...uc.steps.map((s) => `${s.name} ${s.text}`),
    ...uc.bodySections.map((s) => `${s.heading} ${s.body}`),
    ...uc.designTips,
    ...(uc.internalLinks ?? []).map((l) => l.label),
  ].join(" ");
  assert(allText.includes("This guide is free, and every template it uses is free too."));
  assert(!FORBIDDEN_UC.test(allText), `UC forbidden: ${allText.match(FORBIDDEN_UC)?.[0]}`);
  assert.equal(uc.faqs, undefined);
  assert(uc.internalLinks && uc.internalLinks.length === 4);
});

test("UPG-15 target entries stay unchanged and page JSX keeps default fallbacks", () => {
  const protectedMeta: Record<string, [string, string, string]> = {
    "rpg-inventory": [
      "Roblox Inventory GUI Template — Free RPG",
      "A free Roblox inventory GUI template with grid slots, item tooltips and a bag toggle. Drag the layout, adjust it, then export clean Luau to Studio.",
      "Roblox Inventory GUI Template",
    ],
    "fps-hud": [
      "Roblox FPS HUD Template — Health & Ammo",
      "A free Roblox FPS HUD template with health bar, ammo counter and crosshair. Preview the layout in the browser, then export clean Luau to Roblox Studio.",
      "Roblox FPS HUD Template",
    ],
    "shop-ui": [
      "Roblox Shop UI Template — Free Shop GUI",
      "A free Roblox shop UI template with item cards, coin balance and buy button. Drag the layout, restyle it, then export clean Luau to Roblox Studio.",
      "Roblox Shop UI Template",
    ],
    leaderboard: [
      "Roblox Leaderboard GUI Template — Free",
      "A free Roblox leaderboard GUI template with ranked rows, avatar slots and a live top-player list. Drag the layout, then export clean Luau to Studio.",
      "Roblox Leaderboard GUI Template",
    ],
  };
  for (const [slug, [title, desc, h1]] of Object.entries(protectedMeta)) {
    assert.equal(TEMPLATES[slug].metaTitle, title);
    assert.equal(TEMPLATES[slug].metaDescription, desc);
    assert.equal(TEMPLATES[slug].h1, h1);
    assert.equal(TEMPLATE_DETAILS[slug].extraSections, undefined);
  }
  assert.equal(USE_CASES["tycoon-ui"].metaDescription, undefined);
  assert.equal(USE_CASES["tycoon-ui"].primaryCtaHref, undefined);

  const tplPage = readFileSync("src/app/templates/[slug]/page.tsx", "utf8");
  const ucPage = readFileSync("src/app/use-cases/[game-type]/page.tsx", "utf8");
  assert(!tplPage.includes('"use client"'));
  assert(!ucPage.includes('"use client"'));
  assert(tplPage.includes("extraSections"));
  assert(tplPage.includes("Studio plugin (coming soon)"));
  assert(tplPage.includes("Join Studio plugin waitlist"));
  assert(ucPage.includes("uc.metaDescription ?? uc.description"));
  assert(ucPage.includes('uc.primaryCtaHref ?? "/editor"'));
  assert(ucPage.includes('uc.secondaryCtaLabel ?? "Browse Templates"'));
});
