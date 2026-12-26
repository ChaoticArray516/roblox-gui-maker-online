import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POSTS, POST_SLUGS } from "../../src/app/blog/[slug]/data";
import { DOCS, DOC_SLUGS } from "../../src/app/docs/[slug]/data";
import { COMPARES, COMPARE_SLUGS } from "../../src/app/compare/[slug]/data";
import { GUIDE_SLUGS } from "../../src/app/guides/[slug]/data";

const TARGET_BLOGS = {
  "how-to-create-roblox-gui": {
    keyword: "roblox gui tutorial",
    headings: [
      "Before you start",
      "Building the frame hierarchy",
      "Adding layout",
      "Testing on phone",
      "Exporting",
      "FAQ",
    ],
    links: ["/templates", "/blog/roblox-menu-script-tutorial"],
  },
  "roblox-menu-script-tutorial": {
    keyword: "roblox menu script",
    headings: [],
    links: ["/templates/main-menu", "/templates/settings"],
  },
  "roblox-gui-scaling-problems": {
    keyword: "roblox gui scaling",
    headings: [],
    links: ["/guides/fix-gui-scaling"],
  },
} as const;

function sectionWords(post: (typeof POSTS)[keyof typeof POSTS]): number {
  const text = (post.sections ?? [])
    .map((s) => {
      if (s.type === "text") return s.body;
      if (s.type === "heading") return s.text;
      if (s.type === "list") return s.items.join(" ");
      if (s.type === "faq") return s.items.map((i) => `${i.question} ${i.answer}`).join(" ");
      if (s.type === "links") return s.links.map((l) => l.anchorText ?? "").join(" ");
      return "";
    })
    .join(" ");
  return text.trim().split(/\s+/).filter(Boolean).length;
}

test("UPG-21 longtail blogs: title/meta lengths, keyword alignment, outline, links, and FAQ source", () => {
  assert.equal(POST_SLUGS.length, 17);
  for (const [slug, spec] of Object.entries(TARGET_BLOGS)) {
    const post = POSTS[slug as keyof typeof POSTS];
    assert.ok(post.title.length >= 40 && post.title.length <= 45, `${slug} title length ${post.title.length}`);
    assert.ok(
      post.description.length >= 140 && post.description.length <= 155,
      `${slug} meta length ${post.description.length}`
    );
    const kw = spec.keyword.toLowerCase();
    assert.equal(post.targetKeyword, spec.keyword);
    assert.ok(post.title.toLowerCase().includes(kw), `${slug} H1 keyword`);
    const firstPara = post.content.split("\n\n")[0].toLowerCase();
    assert.ok(firstPara.includes(kw), `${slug} content first paragraph keyword`);
    const firstText = post.sections?.find((s) => s.type === "text");
    assert.ok(firstText && firstText.type === "text" && firstText.body.toLowerCase().includes(kw), `${slug} first section text keyword`);

    const h2s = (post.sections ?? []).flatMap((s) => (s.type === "heading" && s.level === 2 ? [s.text] : []));
    for (const h of spec.headings) assert.ok(h2s.includes(h), `${slug} missing H2 ${h}`);

    const codeBlocks = (post.sections ?? []).filter((s) => s.type === "code");
    assert.ok(codeBlocks.length >= 1, `${slug} code block`);
    if (slug === "how-to-create-roblox-gui") {
      const completeMenu = codeBlocks.find((s) => s.type === "code" && s.filename === "Complete menu with title and Play button");
      assert.ok(completeMenu && completeMenu.type === "code", "complete menu example is independently copyable");
      for (const required of [
        "local panel = Instance.new(\"Frame\")",
        "layout.SortOrder = Enum.SortOrder.LayoutOrder",
        "playButton.LayoutOrder = 2",
        "title.LayoutOrder = 1",
        "local title = Instance.new(\"TextLabel\")",
      ]) {
        assert.ok(completeMenu.code.includes(required), `complete menu missing ${required}`);
      }
    }
    const faqs = (post.sections ?? []).flatMap((s) => (s.type === "faq" ? s.items : []));
    assert.ok(faqs.length >= 4 && faqs.length <= 8, `${slug} FAQ count`);
    assert.ok(
      faqs.filter((f) => f.question.toLowerCase().includes(kw)).length >= 2,
      `${slug} FAQ keyword density`
    );

    const linkBlocks = (post.sections ?? []).filter((s) => s.type === "links");
    assert.ok(linkBlocks.length >= 1, `${slug} links block`);
    const hrefs = linkBlocks.flatMap((b) => (b.type === "links" ? b.links.map((l) => l.href) : []));
    assert.equal(new Set(hrefs).size, hrefs.length, `${slug} unique hrefs`);
    for (const expectedHref of spec.links) assert.ok(hrefs.includes(expectedHref), `${slug} link ${expectedHref}`);
    assert.ok(sectionWords(post) >= 600, `${slug} section word count`);
  }

  for (const slug of POST_SLUGS) {
    if (slug in TARGET_BLOGS) continue;
    assert.ok(
      !(POSTS[slug].sections ?? []).some((s) => s.type === "links"),
      `non-target blog ${slug} must not gain links blocks`
    );
  }

  const pageSource = readFileSync("src/app/blog/[slug]/page.tsx", "utf8");
  assert.match(pageSource, /case "links":/);
  assert.match(pageSource, /id="blog-faq-jsonld"/);
  assert.doesNotMatch(pageSource, /<FaqJsonLd items=/);
});

test("UPG-21 longtail docs: Coming Soon metadata, Planned badge, future tense, Pro perks, and defaults", () => {
  assert.equal(DOC_SLUGS.length, 6);
  const plugin = DOCS["plugin-guide"];
  assert.equal(plugin.metaTitle, "Plugin Guide (Coming Soon)");
  assert.ok(plugin.title.includes("(Coming Soon)"));
  assert.ok(plugin.description.length >= 140 && plugin.description.length <= 155);
  assert.ok(plugin.content.trim().split(/\s+/).length >= 300);
  assert.ok(!/^\d+\.\s+(Install|Enable|Open|Select)\b/m.test(plugin.content), "plugin steps must use future tense");

  const figma = DOCS["figma-import-guide"];
  assert.equal(figma.metaTitle, "Figma Import Guide (Coming Soon)");
  assert.ok(figma.title.includes("(Coming Soon)"));
  assert.equal(figma.statusBadge, "Planned");
  assert.ok(figma.description.length >= 140 && figma.description.length <= 155);
  assert.ok(figma.content.trim().split(/\s+/).length >= 300);
  assert.ok(!/^\d+\.\s+(Upload|Auto-convert)\b/m.test(figma.content), "figma steps must use future tense");

  const api = DOCS["ai-generation-api"];
  assert.match(api.content, /Everything in Free/);
  assert.match(api.content, /unlimited AI generations/i);
  assert.match(api.content, /priority email support/i);
  assert.ok(api.content.trim().split(/\s+/).length >= 300);

  for (const slug of ["quick-start", "editor-guide", "template-developer-guide"] as const) {
    assert.equal(DOCS[slug].metaTitle, undefined);
    assert.equal(DOCS[slug].statusBadge, undefined);
  }

  const pageSource = readFileSync("src/app/docs/[slug]/page.tsx", "utf8");
  assert.match(pageSource, /doc\.metaTitle \?\?/);
  assert.match(pageSource, /doc\.statusBadge/);
});

test("UPG-21 longtail compare: pricing H2 sections, 13 free templates sentence, Pro perks, and slug lock", () => {
  assert.equal(COMPARE_SLUGS.length, 3);
  assert.equal(GUIDE_SLUGS.length, 3);
  const cases = [
    ["best-roblox-gui-makers", "What each tool charges, free vs paid"],
    ["roblox-gui-maker-vs-bloxsmith", "Template pricing compared"],
  ] as const;
  for (const [slug, heading] of cases) {
    const entry = COMPARES[slug];
    const section = entry.bodySections.find((s) => s.heading === heading);
    assert.ok(section, `${slug} missing H2 ${heading}`);
    assert.ok(section.body.includes("All 13 Roblox GUI Maker templates are free."));
    assert.match(section.body, /Everything in Free/);
    assert.match(section.body, /unlimited AI generations/i);
    assert.match(section.body, /priority email support/i);
    assert.ok(!section.body.includes("$9.99 one-time"));
    assert.ok(entry.modifiedAt !== "2026-07-21");
  }
});
