import test from "node:test";
import assert from "node:assert/strict";
import {
  getOwnedPaidTemplateSlugs,
  getOwnedTemplatePurchase,
  getTemplateAccess,
  isActivePro,
  type EntitlementDependencies,
} from "../../src/lib/template-entitlements";

const NOW = new Date("2026-12-26T12:00:00.000Z");

function deps(overrides: Partial<EntitlementDependencies> = {}): EntitlementDependencies {
  return {
    now: () => NOW,
    querySubscriptions: async () => [],
    queryPurchasedTemplates: async () => [],
    ...overrides,
  };
}

test("isActivePro accepts active/trialing within period and future-paid canceled only", async () => {
  const future = "2026-12-27T00:00:00.000Z";
  const past = "2026-12-25T00:00:00.000Z";
  for (const row of [
    { status: "active", current_period_end: future },
    { status: "trialing", current_period_end: future },
    { status: "canceled", current_period_end: future },
    { status: "active", current_period_end: null },
  ]) {
    assert.equal(await isActivePro("u1", deps({ querySubscriptions: async () => [row] })), true, row.status);
  }
  for (const row of [
    { status: "active", current_period_end: past },
    { status: "trialing", current_period_end: past },
    { status: "canceled", current_period_end: past },
    { status: "expired", current_period_end: future },
  ]) {
    assert.equal(await isActivePro("u1", deps({ querySubscriptions: async () => [row] })), false, row.status);
  }
});

test("isActivePro and owned slugs propagate DB errors and exclude revoked rows", async () => {
  await assert.rejects(
    isActivePro("u1", deps({ querySubscriptions: async () => { throw new Error("db down"); } })),
  );
  const owned = await getOwnedPaidTemplateSlugs("u1", deps({
    queryPurchasedTemplates: async () => [
      { template_slug: "steal-egg-raid-kit", revoked_at: null },
      { template_slug: "anime-gacha-rng-ui", revoked_at: "2026-12-25T00:00:00Z" },
    ],
  }));
  assert.deepEqual(owned, ["steal-egg-raid-kit"]);
  await assert.rejects(getOwnedPaidTemplateSlugs("u1", deps({
    queryPurchasedTemplates: async () => { throw new Error("db down"); },
  })));
});

test("getTemplateAccess resolves free, paid states, and unknown slugs with fail-closed DB errors", async () => {
  assert.equal(await getTemplateAccess(null, "rpg-inventory", deps()), "free");
  assert.equal(await getTemplateAccess(null, "does-not-exist", deps()), "not_found");
  assert.equal(await getTemplateAccess(null, "steal-egg-raid-kit", deps()), "unauthenticated");
  assert.equal(await getTemplateAccess("u1", "steal-egg-raid-kit", deps()), "purchase_required");
  assert.equal(await getTemplateAccess("u1", "steal-egg-raid-kit", deps({
    queryPurchasedTemplates: async () => [{ template_slug: "steal-egg-raid-kit", revoked_at: "2026-12-25T00:00:00Z" }],
  })), "access_revoked");
  assert.equal(await getTemplateAccess("u1", "steal-egg-raid-kit", deps({
    queryPurchasedTemplates: async () => [{ template_slug: "steal-egg-raid-kit", revoked_at: null }],
  })), "owned");
  await assert.rejects(getTemplateAccess("u1", "steal-egg-raid-kit", deps({
    queryPurchasedTemplates: async () => { throw new Error("db down"); },
  })));
  assert.equal(await getTemplateAccess(null, "rpg-inventory", deps({
    queryPurchasedTemplates: async () => { throw new Error("db down"); },
  })), "free");
});

test("getOwnedTemplatePurchase returns order details only for non-revoked rows", async () => {
  const owned = await getOwnedTemplatePurchase("u1", "steal-egg-raid-kit", deps({
    queryPurchasedTemplates: async () => [{
      template_slug: "steal-egg-raid-kit",
      revoked_at: null,
      creem_order_id: "ord_123",
      discount_applied: true,
    }],
  }));
  assert.deepEqual(owned, { orderId: "ord_123", discountApplied: true });
  assert.equal(await getOwnedTemplatePurchase("u1", "steal-egg-raid-kit", deps({
    queryPurchasedTemplates: async () => [{
      template_slug: "steal-egg-raid-kit",
      revoked_at: "2026-12-25T00:00:00Z",
      creem_order_id: "ord_123",
      discount_applied: true,
    }],
  })), null);
  assert.equal(await getOwnedTemplatePurchase("u1", "steal-egg-raid-kit", deps()), null);
  await assert.rejects(getOwnedTemplatePurchase("u1", "steal-egg-raid-kit", deps({
    queryPurchasedTemplates: async () => { throw new Error("db down"); },
  })));
});
