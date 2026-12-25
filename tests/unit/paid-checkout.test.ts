import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import {
  parseCheckoutSearchParams,
  hasPaidOwnershipConflict,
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

test("hasPaidOwnershipConflict blocks single owned and ANY owned bundle item", () => {
  assert.equal(hasPaidOwnershipConflict({ itemType: "template", slugs: ["a"] }, ["a"]), true);
  assert.equal(hasPaidOwnershipConflict({ itemType: "template", slugs: ["a"] }, ["b"]), false);
  assert.equal(hasPaidOwnershipConflict({ itemType: "bundle", slugs: ["a", "b", "c"] }, ["a", "b", "c"]), true);
  assert.equal(hasPaidOwnershipConflict({ itemType: "bundle", slugs: ["a", "b", "c"] }, ["a"]), true);
  assert.equal(hasPaidOwnershipConflict({ itemType: "bundle", slugs: ["a", "b", "c"] }, []), false);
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
  assert.ok(routeSource.includes("hasPaidOwnershipConflict"));
  assert.ok(routeSource.includes("BUNDLE_PARTIALLY_OWNED"));
  assert.ok(routeSource.includes("CHECKOUT_IN_PROGRESS"));
});

const routeState = {
  owned: [] as string[],
  isPro: false,
  intents: [] as Array<Record<string, unknown>>,
  checkoutCalls: 0,
  insertError: null as { code?: string; message?: string } | null,
  failCheckout: false,
};

function makeServiceMock() {
  return {
    from(table: string) {
      const filters: Array<[string, unknown]> = [];
      let op: "select" | "insert" | "update" = "select";
      let payload: Record<string, unknown> = {};
      const run = () => {
        let rows = table === "checkout_intents" ? routeState.intents : [];
        for (const [col, val] of filters) rows = rows.filter((r) => r[col] === val);
        if (op === "update") {
          rows.forEach((r) => Object.assign(r, payload));
        }
        return { data: rows, error: null };
      };
      const builder: Record<string, unknown> = {
        select() { return builder; },
        eq(col: string, val: unknown) { filters.push([col, val]); return builder; },
        or() { return builder; },
        order() { return builder; },
        limit() { return builder; },
        update(p: Record<string, unknown>) { op = "update"; payload = p; return builder; },
        insert(p: Record<string, unknown>) {
          op = "insert";
          payload = { ...p, id: "new-intent-1" };
          if (table === "checkout_intents") routeState.intents.push(payload);
          return builder;
        },
        async maybeSingle() {
          const r = run();
          return { data: r.data[0] ?? null, error: null };
        },
        async single() {
          if (op === "insert" && routeState.insertError) return { data: null, error: routeState.insertError };
          run();
          return { data: payload, error: null };
        },
        then(onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) {
          return Promise.resolve(run()).then(onF, onR);
        },
      };
      return builder;
    },
  };
}

mock.module("@/lib/env", { namedExports: { isSupabaseConfigured: () => true } });
mock.module("@/lib/supabase/server", {
  namedExports: {
    createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: { id: "user-1", email: "u@example.com" } } }) },
    }),
  },
});
mock.module("@/lib/supabase/service", { namedExports: { getServiceClient: () => makeServiceMock() } });
mock.module("@/lib/template-entitlements", {
  namedExports: {
    getOwnedPaidTemplateSlugs: async () => routeState.owned,
    isActivePro: async () => routeState.isPro,
  },
});
mock.module("@/lib/creem", {
  namedExports: {
    PRODUCTS: { PRO_MONTHLY: "prod_pro" },
    createCheckoutSession: async () => {
      routeState.checkoutCalls += 1;
      if (routeState.failCheckout) throw new Error("Creem unavailable");
      return { id: "chk_new", checkoutUrl: "https://creem.example/checkout/new" };
    },
  },
});

test("checkout create failure marks intent failed for immediate retry and insert 23505 returns 409", async () => {
  process.env.CREEM_PRODUCT_TIER3_STANDARD = "prod_t3_std";
  const { GET } = await import("../../src/app/api/checkout/route");
  const call = (qs: string) => GET(new NextRequest(`https://example.com/api/checkout?${qs}`));

  routeState.owned = [];
  routeState.checkoutCalls = 0;
  routeState.insertError = { code: "23505", message: "duplicate key" };
  routeState.intents = [];
  const dup = await call("itemType=template&templateSlug=steal-egg-raid-kit");
  assert.equal(dup.status, 409);
  assert.ok(JSON.stringify(await dup.json()).includes("CHECKOUT_IN_PROGRESS"));
  assert.equal(routeState.checkoutCalls, 0);

  routeState.insertError = null;
  routeState.failCheckout = true;
  const failed = await call("itemType=template&templateSlug=steal-egg-raid-kit");
  assert.equal(failed.status, 503);
  const failedIntent = routeState.intents.find((i) => i.status === "failed");
  assert.ok(failedIntent, "intent must be marked failed after createCheckoutSession throws");

  routeState.failCheckout = false;
  const retry = await call("itemType=template&templateSlug=steal-egg-raid-kit");
  assert.equal(retry.status, 307);

  routeState.intents = [];
  routeState.insertError = { code: "23505" };
  const subDup = await call("productId=prod_pro");
  assert.equal(subDup.status, 409);
  routeState.insertError = null;
  routeState.failCheckout = true;
  routeState.intents = [];
  const subFail = await call("productId=prod_pro");
  assert.equal(subFail.status, 503);
  assert.equal(routeState.intents.find((i) => i.kind === "subscription")?.status, "failed");
  routeState.failCheckout = false;
});

test("route returns BUNDLE_PARTIALLY_OWNED and CHECKOUT_IN_PROGRESS without calling Creem, reuses URL and recreates expired", async () => {
  process.env.CREEM_PRODUCT_TIER3_STANDARD = "prod_t3_std";
  const { GET } = await import("../../src/app/api/checkout/route");
  const call = (qs: string) => GET(new NextRequest(`https://example.com/api/checkout?${qs}`));

  routeState.owned = ["steal-egg-raid-kit"];
  routeState.intents = [];
  routeState.checkoutCalls = 0;
  const partial = await call("itemType=bundle&bundleSlug=simulation-3-pack");
  assert.equal(partial.status, 409);
  assert.ok(JSON.stringify(await partial.json()).includes("BUNDLE_PARTIALLY_OWNED"));
  assert.equal(routeState.checkoutCalls, 0);

  routeState.owned = [];
  const future = new Date(Date.now() + 20 * 60_000).toISOString();
  const past = new Date(Date.now() - 60_000).toISOString();

  routeState.intents = [{ id: "intent-pending", user_id: "user-1", kind: "template", product_ref: "steal-egg-raid-kit:standard", status: "pending", expires_at: future, checkout_url: null }];
  const inProgress = await call("itemType=template&templateSlug=steal-egg-raid-kit");
  assert.equal(inProgress.status, 409);
  assert.ok(JSON.stringify(await inProgress.json()).includes("CHECKOUT_IN_PROGRESS"));
  assert.equal(routeState.checkoutCalls, 0);

  routeState.intents = [{ id: "intent-pro", user_id: "user-1", kind: "subscription", product_ref: "prod_pro", status: "pending", expires_at: future, checkout_url: null }];
  const proInProgress = await call("productId=prod_pro");
  assert.equal(proInProgress.status, 409);
  assert.ok(JSON.stringify(await proInProgress.json()).includes("CHECKOUT_IN_PROGRESS"));
  assert.equal(routeState.checkoutCalls, 0);

  routeState.intents = [{ id: "intent-ready", user_id: "user-1", kind: "template", product_ref: "steal-egg-raid-kit:standard", status: "pending", expires_at: future, checkout_url: "https://creem.example/existing" }];
  const reuse = await call("itemType=template&templateSlug=steal-egg-raid-kit");
  assert.equal(reuse.status, 307);
  assert.equal(reuse.headers.get("location"), "https://creem.example/existing");
  assert.equal(routeState.checkoutCalls, 0);

  routeState.intents = [{ id: "intent-old", user_id: "user-1", kind: "template", product_ref: "steal-egg-raid-kit:standard", status: "pending", expires_at: past, checkout_url: "https://creem.example/stale" }];
  const recreated = await call("itemType=template&templateSlug=steal-egg-raid-kit");
  assert.equal(recreated.status, 307);
  assert.equal(routeState.checkoutCalls, 1);
  assert.equal(routeState.intents.find((i) => i.id === "intent-old")?.status, "expired");
});
