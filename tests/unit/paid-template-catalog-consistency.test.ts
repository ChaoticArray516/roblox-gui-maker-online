import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAID_TEMPLATES } from "../../src/lib/paid-template-catalog";
import { TEMPLATES } from "../../src/lib/templates";
import { TEMPLATE_DETAILS } from "../../src/app/templates/[slug]/data";
import { TemplateDetailJsonLd } from "../../src/components/seo/TemplateDetailJsonLd";

const pageSource = readFileSync("src/app/templates/[slug]/page.tsx", "utf8");
const SUFFIX = " | Roblox GUI Maker";
const BANNED_COPY = [
  "premium template library",
  "Marketplace template",
  "$9.99 one-time",
  "Exporting requires purchase",
  "warmly welcome",
  "delve",
  "leverage",
  "seamless",
  "robust",
];

test("TEMPLATES and PAID_TEMPLATES match 1:1 with catalog-sourced prices and paid flags", () => {
  const paidEntries = PAID_TEMPLATES.map((paid) => {
    const tpl = TEMPLATES[paid.slug];
    assert.ok(tpl, `Missing TEMPLATES entry for ${paid.slug}`);
    assert.equal(tpl.slug, paid.slug);
    assert.ok(tpl.price > 0, `${paid.slug} must be paid`);
    assert.equal(tpl.price, paid.standardPriceCents / 100, `${paid.slug} price source`);
    assert.equal(tpl.luauClientAsset, "");
    assert.equal(tpl.previewImage, `/templates/${paid.slug}.jpg`);
    assert.equal(tpl.modifiedAt, "2026-12-26");
    return tpl;
  });
  assert.equal(paidEntries.length, 15);
  assert.equal(Object.values(TEMPLATES).filter((t) => t.price === 0).length, 13);
  assert.deepEqual(
    Object.values(TEMPLATES).filter((t) => t.price > 0).map((t) => t.slug).sort(),
    PAID_TEMPLATES.map((t) => t.slug).sort(),
  );
});

test("Paid SEO Title, Meta, features and purchase description stay canonical", () => {
  for (const { slug } of PAID_TEMPLATES) {
    const tpl = TEMPLATES[slug];
    assert.ok(tpl.metaTitle && tpl.metaTitle.length <= 45, `${slug} Title length`);
    assert.ok(tpl.metaTitle.length + SUFFIX.length <= 65, `${slug} full Title length`);
    assert.equal(tpl.h1, tpl.metaTitle, `${slug} H1 equals SEO Title`);
    assert.ok(
      tpl.metaDescription && tpl.metaDescription.length >= 140 && tpl.metaDescription.length <= 155,
      `${slug} Meta length ${tpl.metaDescription?.length}`,
    );
    assert.equal(tpl.features.length, 5, `${slug} 5 features`);
    const detail = TEMPLATE_DETAILS[slug];
    if (slug !== "job-horror-shift-monitor" && detail) {
      const rendered = [
        detail.howToUse,
        ...detail.codeSteps.map((s) => `${s.step} ${s.text}`),
        ...detail.faqs.map((f) => `${f.question} ${f.answer}`),
      ].join(" ").trim().split(/\s+/).filter(Boolean).length;
      assert(rendered >= 330 && rendered <= 380, `${slug} rendered word count ${rendered} outside 330-380`);
    }
    assert.match(tpl.description, /one-time/i, `${slug} one-time copy`);
    const priceCopy = `${tpl.description} ${tpl.metaDescription}`;
    assert.match(priceCopy, /preview/i, `${slug} preview copy`);
    assert.match(priceCopy, /full Luau after purchase/i, `${slug} full Luau after purchase copy`);
  }
});

test("Paid details use 4 FAQs with verbatim JSON-LD from detail and 3 SEO links", () => {
  assert(pageSource.includes("faqs={detail?.faqs}"), "page JSON-LD must read detail.faqs");
  for (const { slug } of PAID_TEMPLATES) {
    const detail = TEMPLATE_DETAILS[slug];
    assert.ok(detail, `Missing detail for ${slug}`);
    assert.equal(detail.faqs.length, 4, `${slug} FAQ count`);
    assert.equal(detail.internalLinks.length, 3, `${slug} internal links`);
    assert.equal(detail.codeSteps.length, 3, `${slug} codeSteps`);

    const jsonLdElement = TemplateDetailJsonLd({
      name: TEMPLATES[slug].name,
      slug,
      description: TEMPLATES[slug].description,
      price: TEMPLATES[slug].price,
      priceCurrency: "USD",
      category: TEMPLATES[slug].category,
      images: TEMPLATES[slug].images,
      features: TEMPLATES[slug].features,
      faqs: detail.faqs,
    }) as unknown as { props: { data: Array<Record<string, unknown>> } };
    const faqNode = jsonLdElement.props.data.find((node) => node["@type"] === "FAQPage");
    assert.ok(faqNode, `${slug} FAQPage node`);
    const mainEntity = faqNode.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    assert.deepEqual(
      mainEntity.map((q) => ({ question: q.name, answer: q.acceptedAnswer.text })),
      detail.faqs,
      `${slug} JSON-LD FAQ must be verbatim detail.faqs`,
    );
  }
});

test("Paid copy avoids free-editor export and forbidden free/Pro/banned promises", () => {
  for (const { slug } of PAID_TEMPLATES) {
    const tpl = TEMPLATES[slug];
    const detail = TEMPLATE_DETAILS[slug];
    assert.ok(detail);
    const flow = `${detail.howToUse} ${detail.codeSteps.map((s) => `${s.step} ${s.text}`).join(" ")}`;
    assert.match(flow, /download/i, `${slug} post-purchase download`);
    assert.match(flow, /StarterGui/, `${slug} StarterGui`);
    assert.match(flow, /StarterPlayerScripts/, `${slug} StarterPlayerScripts`);
    assert.match(flow, /Studio|Play/, `${slug} Studio Play`);
    assert.doesNotMatch(flow, /web editor|Open in editor|click Export|export clean Luau|free editor/i, `${slug} no free editor export`);

    for (const faq of detail.faqs) {
      assert.doesNotMatch(faq.answer, /planned/i, `${slug} no planned Pro wording`);
      assert.doesNotMatch(faq.answer, /free with (a )?Pro|Pro includes|included in Pro/i, `${slug} no Pro unlock promise`);
    }
    assert.match(JSON.stringify(detail.faqs), /30% discount/);

    const allCopy = [
      tpl.metaTitle ?? "",
      tpl.metaDescription ?? "",
      tpl.description,
      ...tpl.features,
      flow,
      JSON.stringify(detail.faqs),
    ].join(" ");
    assert.doesNotMatch(allCopy, /free download/i, `${slug} no Free Download`);
    assert.doesNotMatch(allCopy, /Pro includes/i, `${slug} no Pro includes`);
    for (const word of BANNED_COPY) {
      assert(!allCopy.toLowerCase().includes(word.toLowerCase()), `${slug} contains banned phrase: ${word}`);
    }
  }
});
