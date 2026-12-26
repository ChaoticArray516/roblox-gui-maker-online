import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { OG_PAGES } from "../../src/lib/og-pages";
import { buildPageOpenGraph } from "../../src/components/seo/OpenGraph";
import { HomeJsonLd } from "../../src/components/seo/HomeJsonLd";
import { JsonLd } from "../../src/components/seo/JsonLd";

const pageSource = readFileSync("src/app/page.tsx", "utf8");
const lazySource = readFileSync("src/components/home/HomepageToolIslandLazy.tsx", "utf8");
const jsonLdSource = readFileSync("src/components/seo/HomeJsonLd.tsx", "utf8");
const ogPagesSource = readFileSync("src/lib/og-pages.ts", "utf8");

const FORBIDDEN_COPY =
  /premium template|marketplace template|\$9\.99 one-time|exporting requires purchase|full commercial usage rights|open soon|warmly welcome|delve|leverage|seamless|robust|fast-paced/i;

const HOME_TITLE = "Free Roblox GUI Maker & UI Builder Online";
const HOME_DESCRIPTION =
  "Build Roblox game UI free with our drag-and-drop Roblox GUI maker. Generate editable Luau with AI, remix 13 free templates, and export. No login.";

test("OG_PAGES includes the canonical homepage entry and keeps the other 13 keys", () => {
  const keys = Object.keys(OG_PAGES);
  assert.equal(keys.length, 14);
  assert.deepEqual(OG_PAGES["/"], { title: HOME_TITLE, description: HOME_DESCRIPTION });
  assert.equal(HOME_TITLE.length, 41);
  assert.equal(HOME_DESCRIPTION.length, 145);
  for (const key of [
    "/editor",
    "/templates",
    "/pricing",
    "/compare",
    "/blog",
    "/use-cases",
    "/guides",
    "/faq",
    "/script-generator",
    "/ai-generator",
    "/plugin",
    "/figma-to-roblox",
    "/docs",
  ]) {
    assert(keys.includes(key), `Missing OG key ${key}`);
  }
  assert.equal(OG_PAGES["/templates"].title, "Roblox GUI Templates: 13 Free UI Kits");

  const social = buildPageOpenGraph({ url: "/", ...OG_PAGES["/"] });
  assert.equal(social.openGraph.title, HOME_TITLE);
  assert.equal(social.openGraph.description, HOME_DESCRIPTION);
  assert.equal(social.openGraph.url, "/");
  assert.equal(social.twitter.title, HOME_TITLE);
  assert.equal(social.twitter.description, HOME_DESCRIPTION);
});

test("homepage copy sources and lazy tool island shell keep guardrails", () => {
  assert(!pageSource.includes('"use client"'));
  assert(!pageSource.includes("export const HOMEPAGE_FAQ"));
  assert(pageSource.includes("<HomepageToolIslandLazy />"));
  assert(lazySource.includes("ssr: false"));
  assert(lazySource.includes("ToolIslandSkeleton"));
  for (const [name, source] of [
    ["page.tsx", pageSource],
    ["HomeJsonLd.tsx", jsonLdSource],
    ["og-pages.ts", ogPagesSource],
  ] as const) {
    assert(!FORBIDDEN_COPY.test(source), `Forbidden copy found in ${name}`);
  }
});

test("HomeJsonLd keeps 3-node default and appends a matching FAQPage when given FAQs", () => {
  const baseElement = HomeJsonLd();
  const basePayload = JSON.parse(
    (JsonLd(baseElement.props).props as { dangerouslySetInnerHTML: { __html: string } })
      .dangerouslySetInnerHTML.__html,
  ) as { "@graph": Record<string, unknown>[] };
  assert.equal(basePayload["@graph"].length, 3);

  const faqs = [
    { q: "Question one?", a: "Answer one." },
    { q: "Question two?", a: "Answer two." },
  ];
  const el = HomeJsonLd({ faqs });
  const payload = JSON.parse(
    (JsonLd(el.props).props as { dangerouslySetInnerHTML: { __html: string } })
      .dangerouslySetInnerHTML.__html,
  ) as {
    "@context": string;
    "@graph": Record<string, unknown>[];
  };
  assert.equal(payload["@context"], "https://schema.org");
  assert.equal(payload["@graph"].length, 4);
  assert.deepEqual(
    payload["@graph"].map((node) => node["@type"]),
    ["WebSite", "Organization", "SoftwareApplication", "FAQPage"],
  );
  const software = payload["@graph"][2] as { featureList: string[] };
  assert(software.featureList.includes("13 free Roblox GUI templates with starter Luau logic"));
  const faqNode = payload["@graph"][3] as {
    "@id": string;
    mainEntity: { name: string; acceptedAnswer: { text: string } }[];
  };
  assert.equal(faqNode["@id"], "https://roblox-gui-maker.online/#faqpage");
  assert.deepEqual(faqNode.mainEntity, [
    {
      "@type": "Question",
      name: "Question one?",
      acceptedAnswer: { "@type": "Answer", text: "Answer one." },
    },
    {
      "@type": "Question",
      name: "Question two?",
      acceptedAnswer: { "@type": "Answer", text: "Answer two." },
    },
  ]);
  const serialized = JSON.stringify(payload);
  for (const banned of ["aggregateRating", "SearchAction", "HowTo"]) {
    assert(!serialized.includes(banned), `Unexpected schema field ${banned}`);
  }
});
