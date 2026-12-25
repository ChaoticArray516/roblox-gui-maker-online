import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseCheckoutSearchParams,
  isPaidAlreadyOwned,
  buildPaidCheckoutMetadata,
  buildPaidSuccessPath,
} from "../../src/lib/paid-checkout";

const routeSource = readFileSync("src/app/api/checkout/route.ts", "utf8");

test("parseCheckoutSearchParams accepts only exact paid item combinations and Free/Pro mapping inputs", () => {
  const single = parseCheckoutSearchParams(new URLSearchParams("itemType=template&templateSlug=steal-egg-raid-kit"));
  assert.deepEqual(single, { type: "paid", itemType: "template", templateSlug: "steal-egg-raid-kit" });
  const bundle = parseCheckoutSearchParams(new URLSearchParams("itemType=bundle&bundleSlug=simulation-3-pack"));
  assert.deepEqual(bundle, { type: "paid", itemType: "bundle", bundleSlug: "simulation-3-pack" });
  const sub = parseCheckoutSearchParams(new URLSearchParams("productId=prod_monthly"));
  assert.deepEqual(sub, { type: "subscription", productId: "prod_monthly" });
});

test("parseCheckoutSearchParams rejects mixing, productId/discount override and unknown slugs/params", () => {
  for (const qs of [
    "itemType=template&templateSlug=steal-egg-raid-kit&productId=prod_x",
    "itemType=template&templateSlug=steal-egg-raid-kit&bundleSlug=all-templates",
    "itemType=bundle&bundleSlug=all-templates&templateSlug=steal-egg-raid-kit",
    "itemType=other&templateSlug=steal-egg-raid-kit",
    "itemType=template&discount=50&templateSlug=steal-egg-raid-kit",
    "itemType=template&templateSlug=steal-egg-raid-kit&foo=1",
    "itemType=template",
    "bundleSlug=all-templates",
  ]) {
    const r = parseCheckoutSearchParams(new URLSearchParams(qs));
    assert.equal(r.type, "error", qs);
    if (r.type === "error") assert.equal(r.status, 400, qs);
  }
  for (const qs of [
    "itemType=template&templateSlug=not-a-paid-slug",
    "itemType=bundle&bundleSlug=not-a-bundle",
  ]) {
    const r = parseCheckoutSearchParams(new URLSearchParams(qs));
    assert.equal(r.type, "error");
    if (r.type === "error") assert.ok(r.status === 404 || r.status === 400);
  }
});

test("isPaidAlreadyOwned blocks single owned and fully owned bundle, allows partial bundle", () => {
  assert.equal(isPaidAlreadyOwned({ itemType: "template", slugs: ["a"] }, ["a"]), true);
  assert.equal(isPaidAlreadyOwned({ itemType: "template", slugs: ["a"] }, ["b"]), false);
  assert.equal(isPaidAlreadyOwned({ itemType: "bundle", slugs: ["a", "b", "c"] }, ["a", "b", "c"]), true);
  assert.equal(isPaidAlreadyOwned({ itemType: "bundle", slugs: ["a", "b", "c"] }, ["a"]), false);
});

test("metadata keeps proDiscountApplied as string and productRef isolated; success paths match contract", () => {
  const proMeta = buildPaidCheckoutMetadata({
    userId: "u1",
    itemType: "bundle",
    bundleSlug: "all-templates",
    isPro: true,
    productRef: "all-templates:pro",
  });
  assert.equal(proMeta.proDiscountApplied, "true");
  assert.equal(typeof proMeta.proDiscountApplied, "string");
  assert.equal(proMeta.productRef, "all-templates:pro");
  assert.equal(proMeta.referenceId, "u1");
  assert.equal(proMeta.bundleSlug, "all-templates");
  const stdMeta = buildPaidCheckoutMetadata({
    userId: "u1",
    itemType: "template",
    templateSlug: "steal-egg-raid-kit",
    isPro: false,
    productRef: "steal-egg-raid-kit:standard",
  });
  assert.equal(stdMeta.proDiscountApplied, "false");
  assert.equal(stdMeta.templateSlug, "steal-egg-raid-kit");
  assert.equal(buildPaidSuccessPath({ itemType: "template", templateSlug: "steal-egg-raid-kit" }), "/templates/steal-egg-raid-kit?checkout=success");
  assert.equal(buildPaidSuccessPath({ itemType: "bundle", bundleSlug: "simulation-3-pack" }), "/dashboard?checkout=success&bundle=simulation-3-pack");
});

test("checkout route source wires entitlements, server envKey lookup and isolates product_ref intents", () => {
  for (const token of [
    'from "@/lib/template-entitlements"',
    "isActivePro(",
    "getOwnedPaidTemplateSlugs(",
    "resolvePaidProduct(",
    "process.env[",
    ".eq(\"kind\", itemType)",
    ".eq(\"product_ref\", resolved.productRef)",
    "requestId: intentId",
    "buildPaidCheckoutMetadata(",
    "/auth/login",
    "req.nextUrl.searchParams.has(\"templateSlug\")",
  ]) {
    assert.ok(routeSource.includes(token), `missing checkout token: ${token}`);
  }
  assert.ok(!routeSource.includes('searchParams.get("discount")'));
});
