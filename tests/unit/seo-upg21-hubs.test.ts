import test, { before, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { jsx } from "react/jsx-runtime";

type MockOpts = NonNullable<Parameters<typeof mock.module>[1]>;
mock.module("next/link", {
  exports: {
    default: ({ href, children }: { href: string; children?: unknown }) =>
      jsx("a", { href, children }),
  },
} as unknown as MockOpts);
mock.module("@/components/ui/button", {
  exports: { buttonVariants: () => "btn" },
} as unknown as MockOpts);

let BlogListJsonLd: typeof import("../../src/components/seo").BlogListJsonLd;
let DocsJsonLd: typeof import("../../src/components/seo").DocsJsonLd;
let GuidesListJsonLd: typeof import("../../src/components/seo").GuidesListJsonLd;
let JsonLd: typeof import("../../src/components/seo").JsonLd;
let BlogPage: typeof import("../../src/app/blog/page").default;
let blogMeta: typeof import("../../src/app/blog/page").metadata;
let GuidesPage: typeof import("../../src/app/guides/page").default;
let guidesMeta: typeof import("../../src/app/guides/page").metadata;
let DocsPage: typeof import("../../src/app/docs/page").default;
let docsMeta: typeof import("../../src/app/docs/page").metadata;
let ComparePage: typeof import("../../src/app/compare/page").default;
let compareMeta: typeof import("../../src/app/compare/page").metadata;

before(async () => {
  ({ BlogListJsonLd, DocsJsonLd, GuidesListJsonLd, JsonLd } = await import("../../src/components/seo"));
  ({ default: BlogPage, metadata: blogMeta } = await import("../../src/app/blog/page"));
  ({ default: GuidesPage, metadata: guidesMeta } = await import("../../src/app/guides/page"));
  ({ default: DocsPage, metadata: docsMeta } = await import("../../src/app/docs/page"));
  ({ default: ComparePage, metadata: compareMeta } = await import("../../src/app/compare/page"));
});

import { OG_PAGES } from "../../src/lib/og-pages";
import { SITE_URL } from "../../src/lib/site-config";
import { COMPARES } from "../../src/app/compare/[slug]/data";

type El = ReactElement<Record<string, unknown>>;

function isEl(node: unknown): node is El {
  return typeof node === "object" && node !== null && "props" in node;
}

function childrenOf(el: El): unknown {
  return (el.props as { children?: unknown }).children;
}

function textOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isEl(node)) return textOf(childrenOf(node));
  return "";
}

function walk(
  node: unknown,
  visit: (el: El) => void,
): void {
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (!isEl(node)) return;
  visit(node);
  walk(childrenOf(node), visit);
}

function findFirst(root: unknown, pred: (el: El) => boolean): El | undefined {
  let found: El | undefined;
  walk(root, (el) => {
    if (!found && pred(el)) found = el;
  });
  return found;
}

function findAll(root: unknown, pred: (el: El) => boolean): El[] {
  const out: El[] = [];
  walk(root, (el) => {
    if (pred(el)) out.push(el);
  });
  return out;
}

function getMain(page: () => ReactElement): El {
  const tree = page();
  const main = findFirst(tree, (el) => el.type === "main");
  assert(main, "page renders <main>");
  return main;
}

function linksIn(root: unknown): { href: string; text: string }[] {
  return findAll(
    root,
    (el) =>
      typeof el.type !== "string" &&
      typeof (el.props as { href?: unknown }).href === "string",
  ).map((el) => ({
    href: (el.props as { href: string }).href,
    text: textOf(childrenOf(el)).trim(),
  }));
}

function sectionsByH2(main: El): Map<string, El> {
  const map = new Map<string, El>();
  for (const section of findAll(main, (el) => el.type === "section")) {
    const h2 = findFirst(section, (el) => el.type === "h2");
    if (h2) map.set(textOf(childrenOf(h2)).trim(), section);
  }
  return map;
}

function sectionWords(section: El): number {
  const ps = findAll(section, (el) => el.type === "p");
  const text = ps.map((p) => textOf(childrenOf(p))).join(" ").trim();
  return text.split(/\s+/).filter(Boolean).length;
}

function h2Texts(main: El): string[] {
  return findAll(main, (el) => el.type === "h2").map((el) =>
    textOf(childrenOf(el)).trim(),
  );
}

function h1Text(main: El): string {
  const h1 = findFirst(main, (el) => el.type === "h1");
  assert(h1, "<main> has h1");
  return textOf(childrenOf(h1)).trim();
}

function assertLink(root: unknown, label: string, href: string) {
  assert(
    linksIn(root).some((l) => l.text === label && l.href === href),
    `missing exact link "${label}" -> ${href}; got ${JSON.stringify(linksIn(root))}`,
  );
}

const FORBIDDEN_COMMON =
  /premium template|marketplace template|\$9\.99 one-time|full commercial usage rights|warmly welcome|delve|leverage|seamless|robust|in today's fast-paced world/i;

const TITLE_SUFFIX = " | Roblox GUI Maker";

const BLOG_H2S = [
  "Start here: build a Roblox GUI from scratch",
  "Templates and UI kits, with code you can read",
  "Scaling, layout and things that break on phones",
  "Figma, plugins and what is still coming",
];
const GUIDES_H2S = [
  "Layout and scaling: the two things that break first",
  "Scripting a draggable frame without a library",
  "What each guide assumes you already know",
  "Build alongside the guide in the browser editor",
];
const DOCS_H2S = [
  "Editor basics: canvas, layers, properties and export",
  "What each export option gives you",
  "Template development: how a template is structured",
  "Plugin and Figma import: current status",
];
const COMPARE_CONTENT_H2S = [
  "What we compare, and what we leave out",
  "Free tiers, code export and trying the tools yourself",
];

test("hub metadata and OG_PAGES entries meet Title/Meta budgets and plain string titles", () => {
  const cases = [
    { path: "/blog", meta: blogMeta, title: "Roblox GUI Tutorials & Blog" },
    { path: "/guides", meta: guidesMeta, title: "Roblox GUI Guides & Tutorials" },
    { path: "/docs", meta: docsMeta, title: "Roblox GUI Maker Docs" },
    { path: "/compare", meta: compareMeta, title: "Roblox GUI Maker vs Other UI Tools" },
  ];
  for (const { path, meta, title } of cases) {
    assert.equal(meta.title, title, `${path} metadata.title`);
    assert.equal(typeof meta.title, "string", `${path} plain string title`);
    assert.equal(OG_PAGES[path].title, title, `${path} OG title`);
    assert.equal(meta.description, OG_PAGES[path].description, `${path} OG description shared`);
    const desc = meta.description ?? "";
    assert(desc.length >= 140 && desc.length <= 155, `${path} meta length ${desc.length}`);
    assert(title.length <= 45, `${path} title length ${title.length}`);
    assert((title + TITLE_SUFFIX).length <= 65, `${path} final title length`);
  }
});

test("/blog renders exact H1, 4 group H2s, h3 cards, CTAs, links, Planned copy and 400-450 words", () => {
  const main = getMain(BlogPage);
  assert.equal(h1Text(main), "Roblox GUI Tutorials & Blog");
  assert.deepEqual(h2Texts(main), BLOG_H2S);
  assert(findAll(main, (el) => el.type === "h3").length >= 3, "card titles use h3");

  const ctaLinks = linksIn(main).filter((l) => l.href === "/editor" && l.text === "Try Editor Free");
  assert(ctaLinks.length >= 2, "Try Editor Free CTA above fold and at bottom");

  assertLink(main, "how to create a Roblox GUI", "/blog/how-to-create-roblox-gui");
  assertLink(main, "free Roblox GUI templates", "/templates");
  assertLink(main, "Roblox GUI scaling problems", "/blog/roblox-gui-scaling-problems");
  assertLink(main, "Roblox GUI guides", "/guides");

  const sections = sectionsByH2(main);
  const totalWords = BLOG_H2S.reduce((sum, h) => {
    const sec = sections.get(h);
    assert(sec, `section for ${h}`);
    return sum + sectionWords(sec);
  }, 0);
  assert(totalWords >= 400 && totalWords <= 450, `/blog body words ${totalWords}`);

  const fourthText = textOf(childrenOf(sections.get(BLOG_H2S[3])!));
  assert(/Planned|Coming soon/i.test(fourthText), "4th group states Planned or Coming soon");
  assert(!FORBIDDEN_COMMON.test(textOf(childrenOf(main))));

  const tree = BlogPage();
  assert(findFirst(tree, (el) => el.type === BlogListJsonLd), "BlogListJsonLd kept");
  const src = readFileSync("src/app/blog/page.tsx", "utf8");
  assert(!src.includes('"use client"') && !/FAQPage|HowTo|aggregateRating|SearchAction/.test(src));
});

test("/guides renders 4 H2s, two Open the Editor CTAs, exact links, no Pro talk and 400-450 words", () => {
  const main = getMain(GuidesPage);
  assert.equal(h1Text(main), "Roblox GUI Guides & Tutorials");
  assert.deepEqual(h2Texts(main), GUIDES_H2S);
  assert(findAll(main, (el) => el.type === "h3").length >= 3);

  const ctas = linksIn(main).filter((l) => l.href === "/editor" && l.text === "Open the Editor");
  assert(ctas.length >= 2, "Open the Editor CTA at top and bottom");

  assertLink(main, "How to Fix Roblox GUI Scaling", "/guides/fix-gui-scaling");
  assertLink(main, "UIListLayout & UIGridLayout Explained", "/guides/uilistlayout-uigridlayout");
  assertLink(main, "How to Make a Draggable GUI", "/guides/draggable-gui");
  assertLink(main, "Roblox GUI templates", "/templates");

  const sections = sectionsByH2(main);
  const totalWords = GUIDES_H2S.reduce((sum, h) => {
    const sec = sections.get(h);
    assert(sec, `section for ${h}`);
    return sum + sectionWords(sec);
  }, 0);
  assert(totalWords >= 400 && totalWords <= 450, `/guides body words ${totalWords}`);
  assert(!/Pro\b|\$\d|paid/i.test(textOf(childrenOf(main))), "no Pro or paid wording");
  assert(!FORBIDDEN_COMMON.test(textOf(childrenOf(main))));

  const tree = GuidesPage();
  assert(findFirst(tree, (el) => el.type === GuidesListJsonLd));
  const src = readFileSync("src/app/guides/page.tsx", "utf8");
  assert(!src.includes('"use client"') && !/FAQPage|HowTo|aggregateRating|SearchAction/.test(src));
});

test("/docs shows Planned badges, synced DocsJsonLd, CTAs, links and 400-480 words", () => {
  const main = getMain(DocsPage);
  assert.equal(h1Text(main), "Roblox GUI Maker Docs");
  const h2s = h2Texts(main);
  for (const h of DOCS_H2S) assert(h2s.includes(h), `missing docs H2 ${h}`);
  assert(h2s.length >= 4);

  const ctas = linksIn(main).filter((l) => l.href === "/editor" && l.text === "Open Editor");
  assert(ctas.length >= 2, "Open Editor CTA at top and bottom");
  assertLink(main, "Visit FAQ", "/faq");

  assertLink(main, "Quick Start", "/docs/quick-start");
  assertLink(main, "Editor Guide", "/docs/editor-guide");
  assertLink(main, "Template Developer Guide", "/docs/template-developer-guide");
  assertLink(main, "Roblox GUI Maker blog", "/blog");

  const sections = sectionsByH2(main);
  const totalWords = DOCS_H2S.reduce((sum, h) => {
    const sec = sections.get(h);
    assert(sec, `section for ${h}`);
    return sum + sectionWords(sec);
  }, 0);
  assert(totalWords >= 400 && totalWords <= 480, `/docs body words ${totalWords}`);

  const mainText = textOf(childrenOf(main));
  assert(mainText.includes("Planned"), "Planned badges visible");
  assert(!mainText.includes("Install and use the Roblox Studio plugin."));
  assert(!mainText.includes("Convert Figma designs to Roblox GUI objects."));
  assert(!FORBIDDEN_COMMON.test(mainText));

  const tree = DocsPage();
  const docsLd = findFirst(tree, (el) => el.type === DocsJsonLd);
  assert(docsLd, "DocsJsonLd rendered");
  const renderedLd = DocsJsonLd(docsLd.props as { headline?: string; description?: string });
  const graph = (renderedLd.props as { data: Record<string, unknown>[] }).data;
  const tech = graph.find((g) => g["@type"] === "TechArticle")!;
  assert.equal(tech.headline, "Roblox GUI Maker Docs");
  const headerEl = findFirst(main, (el) => el.type === "header");
  assert(headerEl);
  const headerP = findFirst(headerEl, (el) => el.type === "p");
  assert(headerP);
  assert.equal(tech.description, textOf(childrenOf(headerP)));
  assert(/planned|coming soon/i.test(String(tech.description)));

  const src = readFileSync("src/app/docs/page.tsx", "utf8");
  assert(!src.includes('"use client"') && !/FAQPage|HowTo|aggregateRating|SearchAction/.test(src));
});

test("/compare uses string title, one CollectionPage, 6 H2s, 420-500 words and clean Pro copy", () => {
  const main = getMain(ComparePage);
  assert.equal(h1Text(main), "Roblox GUI Maker Comparisons");
  const h2s = h2Texts(main);
  assert.equal(h2s.length, 6, `compare h2 count ${JSON.stringify(h2s)}`);
  assert.equal(h2s.filter((h) => h === "Want to try it yourself?").length, 1);
  for (const h of COMPARE_CONTENT_H2S) assert(h2s.includes(h), `missing compare H2 ${h}`);

  const ctas = linksIn(main).filter((l) => l.href === "/editor" && l.text === "Try Editor Free");
  assert(ctas.length >= 2, "Try Editor Free CTA at top and bottom");

  assertLink(main, "Best Roblox GUI Makers Compared (2026)", "/compare/best-roblox-gui-makers");
  assertLink(main, "Roblox GUI Maker vs Bloxsmith", "/compare/roblox-gui-maker-vs-bloxsmith");
  assertLink(main, "Figma to Roblox plugin comparison", "/compare/figma-to-roblox-plugin-comparison");
  assertLink(main, "Roblox GUI templates", "/templates");

  const sections = sectionsByH2(main);
  const totalWords = COMPARE_CONTENT_H2S.reduce((sum, h) => {
    const sec = sections.get(h);
    assert(sec, `section for ${h}`);
    return sum + sectionWords(sec);
  }, 0);
  assert(totalWords >= 420 && totalWords <= 500, `/compare body words ${totalWords}`);

  const mainText = textOf(childrenOf(main));
  assert(mainText.includes("Everything in Free"));
  assert(mainText.includes("Unlimited AI generations"));
  assert(mainText.includes("Priority email support"));
  assert(!/\$9\.99|premium|purchase/i.test(mainText), "forbidden pricing/template words on /compare");
  assert(!FORBIDDEN_COMMON.test(mainText));

  // COMPARES detail data untouched
  assert.equal(typeof COMPARES["best-roblox-gui-makers"].description, "string");

  const tree = ComparePage();
  const head = findFirst(tree, (el) => el.type === "head");
  assert(head, "<head> present for JSON-LD");
  const ldNodes = findAll(head, (el) => el.type === JsonLd);
  const collections = ldNodes
    .map((el) => (el.props as { data: Record<string, unknown> | Record<string, unknown>[] }).data)
    .flatMap((d) => (Array.isArray(d) ? d : [d]))
    .filter((d) => d["@type"] === "CollectionPage");
  assert.equal(collections.length, 1, "exactly one CollectionPage JSON-LD");
  assert.equal(collections[0]["@id"], `${SITE_URL}/compare#collection`);

  const src = readFileSync("src/app/compare/page.tsx", "utf8");
  assert(!src.includes('"use client"') && !/FAQPage|HowTo|aggregateRating|SearchAction/.test(src));
  assert(src.includes("COMPARES[slug].description") === false || src.includes("HUB_CARD_DESCRIPTIONS"));
});

test("COMPARES detail descriptions are not overwritten by hub edits", () => {
  const dataSrc = readFileSync("src/app/compare/[slug]/data.ts", "utf8");
  assert(dataSrc.includes("Best Roblox GUI Makers Compared"));
  assert.equal(COMPARES["roblox-gui-maker-vs-bloxsmith"].h1, "Roblox GUI Maker vs Bloxsmith: Which Fits Your Workflow?");
});
