import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { handlePaidEntitlementsRequest } from "../../src/lib/template-assets";
import type { PaidTemplateStatusesResult } from "../../src/lib/template-entitlements";

const SLUG_A = "steal-egg-raid-kit";
const SLUG_B = "anime-gacha-rng-ui";

test("entitlements GET validates slugs, dedupes, calls Auth once and returns no source", async () => {
  let authCalls = 0;
  let batchCalls = 0;
  const deps = {
    getUserId: async () => { authCalls += 1; return "u1"; },
    getStatuses: async (userId: string | null, slugs: string[]): Promise<PaidTemplateStatusesResult> => {
      batchCalls += 1;
      assert.equal(userId, "u1");
      assert.deepEqual(slugs, [SLUG_A, SLUG_B]);
      return {
        authenticated: true,
        proEligible: false,
        items: {
          [SLUG_A]: { authenticated: true, owned: true, access: "owned", orderId: "ord_1", discountApplied: false, priceCents: 1499, bundleSlug: "simulation-3-pack" },
          [SLUG_B]: { authenticated: true, owned: false, access: "purchase_required", proEligible: false, standardPriceCents: 1499, proPriceCents: 1049, checkoutUrl: `/api/checkout?itemType=template&templateSlug=${SLUG_B}` },
        },
      };
    },
  };

  const response = await handlePaidEntitlementsRequest(
    new Request(`http://localhost/api/templates/entitlements?slugs=${SLUG_A},${SLUG_B},${SLUG_A}`),
    deps,
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const body = await response.json();
  assert.equal(body.items[SLUG_A].bundleSlug, "simulation-3-pack");
  assert.equal(JSON.stringify(body).includes("local "), false);
  assert.equal(authCalls, 1);
  assert.equal(batchCalls, 1);

  for (const query of ["", "slugs=", `slugs=not-in-catalog`, `slugs=${SLUG_A},unknown`, `slugs=${Array.from({ length: 16 }, (_, i) => i).join(",")}`]) {
    authCalls = 0;
    const bad = await handlePaidEntitlementsRequest(
      new Request(`http://localhost/api/templates/entitlements${query ? `?${query}` : ""}`),
      deps,
    );
    assert.equal(bad.status, 400, query);
    assert.equal(bad.headers.get("cache-control"), "private, no-store");
    assert.equal(authCalls, 0);
  }

  const failure = await handlePaidEntitlementsRequest(
    new Request(`http://localhost/api/templates/entitlements?slugs=${SLUG_A}`),
    { ...deps, getStatuses: async () => { throw new Error("db down"); } },
  );
  assert.equal(failure.status, 503);
});

test("entitlements route source uses nodejs runtime and shared status logic", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/app/api/templates/entitlements/route.ts"),
    "utf8",
  );
  assert.match(source, /runtime\s*=\s*["']nodejs["']/);
  assert.match(source, /handlePaidEntitlementsRequest/);
});
