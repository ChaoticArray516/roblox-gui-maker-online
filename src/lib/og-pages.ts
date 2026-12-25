/**
 * SOP-3W-02: 首页与 13 个静态内容页（共 14 页）的 OG/Twitter 文案单源表。
 *
 * 各页 metadata.title/description 从本表 import（DRY：禁止同一文案两处漂移）；
 * 动态页（templates/compare/blog/use-cases/guides/docs 的 [slug]）不进表，
 * 在各自 generateMetadata 内联组装 buildPageOpenGraph。
 *
 * 文案逐字搬运自各页 metadata 现状（2026-10-03），社交卡三大要素
 * （og:url = canonical、og:title、og:description）自此按页独立。
 * 首页（"/"）已纳入本表并由 src/app/page.tsx 引用；noindex 页不接 OG。
 */

import { SITE_NAME } from "@/lib/site-config";
import { generateTitle, generateDescription } from "@/lib/seo-utils";

export interface OgPageEntry {
  readonly title: string;
  readonly description: string;
}

export const OG_PAGES: Record<string, OgPageEntry> = {
  "/": {
    title: "Free Roblox GUI Maker & UI Builder Online",
    description:
      "Build Roblox game UI free with our drag-and-drop Roblox GUI maker. Generate editable Luau with AI, remix 13 free templates, and export. No login.",
  },
  "/editor": {
    title: "Roblox UI Builder & Visual GUI Editor",
    description:
      "Build Roblox UI on a free drag-and-drop canvas, generate Luau with AI, and export clean scripts for Studio. No login required; sign in to save projects.",
  },
  "/templates": {
    title: "Roblox GUI Templates: 13 Free UI Kits",
    description:
      "Browse 13 free Roblox GUI templates with HUDs, inventories, shops and menus. Drag and drop each layout in the editor, then export clean Luau to Studio.",
  },
  "/pricing": {
    title: `${SITE_NAME} Pricing: Free & Pro Plans`,
    description:
      "Compare Roblox GUI Maker Free and Pro plans. Get 50 free AI credits monthly, all 13 templates free, and unlimited AI generations with Pro.",
  },
  "/compare": {
    title: "Roblox GUI Maker vs Other UI Tools",
    description:
      "Side-by-side looks at Roblox GUI tools: how Roblox GUI Maker compares with Bloxsmith and FigBloxUI on code export, AI features and free tiers.",
  },
  "/blog": {
    title: "Roblox GUI Tutorials & Blog",
    description:
      "Step-by-step Roblox GUI tutorials, template deep dives and Luau code guides. Learn layout, scaling and export, then build your own UI free today.",
  },
  "/use-cases": {
    title: "How to Make a GUI for Any Roblox Game",
    description:
      "Roblox GUI design guides by game type — simulator, FPS, roleplay, tycoon, and obby. Build the right HUD, menu, or shop for your genre.",
  },
  "/guides": {
    title: "Roblox GUI Guides & Tutorials",
    description:
      "Roblox GUI guides on Scale vs Offset, UIListLayout and UIGridLayout, and draggable frames. Every guide ships copy-paste Luau you can use in Studio.",
  },
  "/faq": {
    title: `${SITE_NAME} — Frequently Asked Questions`,
    description:
      "Answers to common questions about Roblox GUI Maker — pricing, code export, Studio plugin, Figma import, and limits.",
  },
  "/script-generator": {
    title: "Roblox GUI Script Generator | Free Luau",
    description:
      "Turn a plain-text prompt into editable Roblox GUI Luau. Describe a UI, refine it on the canvas, then export a LocalScript or Client+Server bundle.",
  },
  "/ai-generator": {
    title: generateTitle("AI Roblox GUI Generator", "Real Luau, Not Images"),
    description: generateDescription(
      "roblox gui ai generator",
      "Describe a UI in plain text and get editable Luau code, not a screenshot",
      "Try the AI generator free.",
    ),
  },
  "/plugin": {
    title: "Roblox Studio Plugin (Coming Soon)",
    description:
      "The Roblox GUI Maker Studio plugin is coming soon. Import saved projects into StarterGui after approval, or use the free browser editor today.",
  },
  "/figma-to-roblox": {
    title: "Figma to Roblox UI Converter (Coming Soon)",
    description:
      "A Figma to Roblox UI converter is in development. See the planned workflow and current limits, and build or import a GUI the free way today.",
  },
  "/docs": {
    title: "Roblox GUI Maker Docs",
    description:
      "Docs for the Roblox GUI Maker editor: quick start, canvas and export options, AI prompt tips and template guides. Plugin and Figma import planned.",
  },
} as const;
