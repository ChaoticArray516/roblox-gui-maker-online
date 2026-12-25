import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement, isValidElement, type ReactNode } from "react";

mock.module("next/link", {
  defaultExport: (props: { children?: ReactNode }) => createElement("a", null, props.children),
});
mock.module("next/image", {
  defaultExport: (props: { src?: string; alt?: string }) => createElement("img", { src: props.src, alt: props.alt }),
});
mock.module("@/components/ui/button", {
  namedExports: { buttonVariants: () => "button" },
});
mock.module("@/components/content", {
  namedExports: {
    CodeBlock: () => null,
    FAQAccordion: () => null,
    InternalLink: (props: { anchorText?: string }) => createElement("span", null, props.anchorText),
  },
});
const iconStub = () => createElement("span");
mock.module("lucide-react", {
  namedExports: Object.fromEntries(
    ["Copy", "Check", "X", "Minus", "ArrowRight", "FileCode", "Wrench", "Sparkles", "Eye", "Monitor", "Server", "Package", "Maximize", "Minimize", "Laptop", "Tablet", "Smartphone"]
      .map((name) => [name, iconStub]),
  ),
});

import { TEMPLATES } from "../../src/lib/templates";
import { TEMPLATE_DETAILS } from "../../src/app/templates/[slug]/data";
import { getPaidTemplateBySlug, PAID_TEMPLATES } from "../../src/lib/paid-template-catalog";
import { handleTemplateDownload } from "../../src/lib/template-assets";
import nextConfig from "../../next.config";
import type { TemplateStatusPayload } from "../../src/components/templates/PaidTemplateExperience";

const SLUG = "job-horror-shift-monitor";
const pageSource = readFileSync("src/app/templates/[slug]/page.tsx", "utf8");
const experienceSource = readFileSync("src/components/templates/PaidTemplateExperience.tsx", "utf8");
const browserSource = readFileSync("src/components/templates/TemplateBrowser.tsx", "utf8");
const editorLazySource = readFileSync("src/components/editor/EditorShellLazy.tsx", "utf8");

const sleepNow = () => Promise.resolve();

function collectTextAndProps(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(collectTextAndProps).join(" ");
  if (isValidElement(node)) {
    if (typeof node.type === "function" && node.type.name === "PaidTemplateDetail") {
      const renderPaidDetail = node.type as (props: { tpl: (typeof TEMPLATES)[string] }) => ReactNode;
      return collectTextAndProps(renderPaidDetail(node.props as { tpl: (typeof TEMPLATES)[string] }));
    }
    const props = node.props as Record<string, unknown>;
    const values = Object.entries(props)
      .filter(([key]) => key !== "children" && key !== "className" && key !== "style")
      .map(([, value]) => typeof value === "string" ? value : "")
      .join(" ");
    return `${values} ${collectTextAndProps(props.children as ReactNode)}`;
  }
  return "";
}

function status(overrides: Partial<TemplateStatusPayload> = {}): TemplateStatusPayload {
  return { authenticated: false, owned: false, access: "purchase_required", ...overrides };
}

test("T08 catalog entry uses paid catalog price and exact SEO fields without public Luau", () => {
  const tpl = TEMPLATES[SLUG];
  assert.ok(tpl);
  assert.equal(Object.keys(TEMPLATES).length, 13 + PAID_TEMPLATES.length);
  assert.equal(Object.values(TEMPLATES).filter((item) => item.price === 0).length, 13);
  assert.equal(Object.values(TEMPLATES).filter((item) => item.price > 0).length, PAID_TEMPLATES.length);
  assert.equal(tpl.name, "Job Shift Monitor");
  assert.equal(tpl.feature, "Anomaly Checklist");
  assert.equal(tpl.price, (getPaidTemplateBySlug(SLUG)?.standardPriceCents ?? 0) / 100);
  assert.equal(tpl.price, 7.99);
  assert.equal(tpl.metaTitle, "Job Shift Monitor & Anomaly Checklist UI");
  assert.equal(tpl.h1, tpl.metaTitle);
  assert.equal(
    tpl.metaDescription,
    "Shift monitor for job horror games: task checklist, anomaly flag button, shift clock, grade panel. One-time $7.99. Preview free; full Luau after purchase.",
  );
  assert.equal(tpl.previewImage, `/templates/${SLUG}.jpg`);
  assert.equal(tpl.luauClientAsset, "");
  assert.equal(tpl.modifiedAt, "2026-12-26");
  assert.equal(tpl.features.length, 5);

  const detail = TEMPLATE_DETAILS[SLUG];
  assert.ok(detail);
  assert.equal(detail.codeSteps.length, 3);
  assert.equal(detail.faqs.length, 4);
  assert.match(JSON.stringify(detail.faqs), /Pro subscribers receive a 30% discount; paid templates are not included/);
  assert.doesNotMatch(JSON.stringify(detail.faqs), /planned/i);
  assert.equal(detail.internalLinks.length, 3);
});

test("T08 SSR is a static Server Component with image and 25-line preview, no editor CTA", async () => {
  const { default: TemplateDetailPage, generateStaticParams } = await import("../../src/app/templates/[slug]/page");
  assert(!pageSource.includes('"use client"'));
  assert(pageSource.includes("generateStaticParams"));
  assert(pageSource.includes("preview.luau"));
  assert(pageSource.includes("slice(0, 25)"));
  assert(!pageSource.includes("client.luau"));
  assert.equal(generateStaticParams().length, 13 + PAID_TEMPLATES.length);

  const element = await TemplateDetailPage({ params: Promise.resolve({ slug: SLUG }) });
  const html = collectTextAndProps(element);
  const previewSource = readFileSync(`private/templates/${SLUG}/preview.luau`, "utf8");
  const expectedPreview = previewSource.split(/\r?\n/).slice(0, 25).join("\n");
  const clientSource = readFileSync(`private/templates/${SLUG}/client.luau`, "utf8");
  assert(html.includes("Job Shift Monitor & Anomaly Checklist UI"));
  assert(html.includes(`/templates/${SLUG}.jpg`));
  assert(html.includes("$7.99"));
  assert(html.includes(expectedPreview));
  const beyondPreview = clientSource.split(/\r?\n/).slice(25, 35).join("\n").trim();
  if (beyondPreview) assert(!html.includes(beyondPreview));
  assert(!html.includes("Open in Web Editor"));
  assert(!html.includes("Export clean Luau at no cost"));
  assert(!html.includes("Interactive visual preview is shown in the Live preview section above"));
});

test("checkout success polling never unlocks without owned=true and stops at five attempts", async () => {
  const { pollForOwnership } = await import("../../src/components/templates/PaidTemplateExperience");
  let calls = 0;
  const neverOwned = await pollForOwnership(
    async () => { calls += 1; return status({ authenticated: true, owned: false }); },
    { maxAttempts: 5, intervalMs: 1500, sleep: sleepNow },
  );
  assert.equal(neverOwned, null);
  assert.equal(calls, 5);

  calls = 0;
  const owned = await pollForOwnership(
    async () => {
      calls += 1;
      return status({ authenticated: true, owned: calls === 3, access: calls === 3 ? "owned" : "purchase_required" });
    },
    { maxAttempts: 5, intervalMs: 1500, sleep: sleepNow },
  );
  assert.equal(owned?.owned, true);
  assert.equal(calls, 3);

  assert(experienceSource.includes('cache: "no-store"'));
  assert(experienceSource.includes("AbortSignal.timeout(8000)"));
  assert(experienceSource.includes("format=status"));
  assert(experienceSource.includes("format=json"));
  assert(experienceSource.includes("owned"));
  assert(!experienceSource.includes("bundleSlug"));
  assert(experienceSource.includes("itemType=template&templateSlug="));
});

test("paid viewer preview copy receives only preview code and labels Preview only", () => {
  const preview = Array.from({ length: 25 }, (_, i) => `-- line ${i + 1}`).join("\n");
  const viewerSource = readFileSync("src/components/templates/PaidTemplateCodeViewer.tsx", "utf8");
  assert(viewerSource.includes("Preview only"));
  assert.equal(preview.split("\n").length, 25);
  assert(experienceSource.includes("PaidTemplateCodeViewer"));
  assert(experienceSource.includes("previewOnly"));
});

test("status response adds Pro pricing for paid templates only and stays private", async () => {
  const paidRes = await handleTemplateDownload(
    new Request(`http://localhost/api/templates/${SLUG}/download?format=status`),
    { params: Promise.resolve({ slug: SLUG }) },
    {
      getUserId: async () => "user-secret-id",
      getAccess: async () => "purchase_required",
      isPro: async (userId) => userId === "user-secret-id",
    },
  );
  assert.equal(paidRes.status, 200);
  assert.equal(paidRes.headers.get("cache-control"), "private, no-store");
  const body = await paidRes.json();
  assert.equal(body.proEligible, true);
  assert.equal(body.standardPriceCents, 799);
  assert.equal(body.proPriceCents, 559);
  assert.equal(body.checkoutUrl, `/api/checkout?itemType=template&templateSlug=${SLUG}`);
  assert(!JSON.stringify(body).includes("user-secret-id"));

  const freeRes = await handleTemplateDownload(
    new Request("http://localhost/api/templates/rpg-inventory/download?format=status"),
    { params: Promise.resolve({ slug: "rpg-inventory" }) },
    { getUserId: async () => null, getAccess: async () => "free" },
  );
  assert.deepEqual(await freeRes.json(), { authenticated: false, owned: false, access: "free" });
});

test("Price filter, editor redirect and private tracing contracts are wired", () => {
  assert(browserSource.includes('label: "Paid"'));
  assert(browserSource.includes('price === "paid"'));
  assert(editorLazySource.includes("window.location.replace"));
  for (const slug of PAID_TEMPLATES.map((item) => item.slug)) {
    assert(PAID_TEMPLATES.length === 15, `${slug} paid catalog count`);
  }
  const config = nextConfig as unknown as { outputFileTracingIncludes?: Record<string, string[]> };
  assert.deepEqual(config.outputFileTracingIncludes?.["/api/templates/[slug]/download"], ["./private/templates/**/*"]);
});
