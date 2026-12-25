import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  extractOrderId,
  verifyTemplateCheckoutObject,
  handleTemplateCheckoutCompleted,
  handleTemplateRevocation,
} from "../../src/lib/creem-template-webhook";

const routeSource = readFileSync("src/app/api/webhooks/creem/route.ts", "utf8");

const env = {
  CREEM_PRODUCT_TIER3_STANDARD: "prod_t3_std",
  CREEM_PRODUCT_TIER3_PRO: "prod_t3_pro",
  CREEM_PRODUCT_BUNDLE_TRACK_STANDARD: "prod_track_std",
};

function validCheckout(overrides: Record<string, unknown> = {}, metadata: Record<string, unknown> = {}) {
  return {
    id: "chk_1",
    request_id: "intent-1",
    product: { id: "prod_t3_std" },
    order: { id: "ord_1", status: "paid", product: "prod_t3_std" },
    metadata: {
      referenceId: "user-1",
      userId: "user-1",
      itemType: "template",
      templateSlug: "steal-egg-raid-kit",
      proDiscountApplied: "false",
      productRef: "steal-egg-raid-kit:standard",
      ...metadata,
    },
    ...overrides,
  };
}

test("verifyTemplateCheckoutObject enforces paid order, product match and Free/Pro env recomputation", () => {
  const ok = verifyTemplateCheckoutObject(validCheckout(), env);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.value.slugs, ["steal-egg-raid-kit"]);
    assert.equal(ok.value.proDiscountApplied, false);
    assert.equal(ok.value.userId, "user-1");
    assert.equal(ok.value.orderId, "ord_1");
  }
  assert.equal(verifyTemplateCheckoutObject(validCheckout({ order: { id: "ord_1", status: "pending" } }), env).ok, false);
  assert.equal(verifyTemplateCheckoutObject(validCheckout({ product: { id: "prod_evil" } }), env).ok, false);
  assert.equal(verifyTemplateCheckoutObject(validCheckout({ product: "prod_evil" }), env).ok, false);
  assert.equal(verifyTemplateCheckoutObject(validCheckout({ order: { id: "", status: "paid" } }), env).ok, false);
  assert.equal(verifyTemplateCheckoutObject(validCheckout({}, { productRef: "steal-egg-raid-kit:pro" }), env).ok, false);
  assert.equal(verifyTemplateCheckoutObject(validCheckout({}, { templateSlug: "unknown" }), env).ok, false);
  assert.equal(verifyTemplateCheckoutObject(validCheckout({}, { referenceId: "" }), env).ok, false);
  const proCheckout = verifyTemplateCheckoutObject(validCheckout({ product: { id: "prod_t3_pro" } }, { proDiscountApplied: "true", productRef: "steal-egg-raid-kit:pro" }), env);
  assert.equal(proCheckout.ok, true);
});

test("handleTemplateCheckoutCompleted verifies intent ownership and calls fulfill RPC with exact args", async () => {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const service = {
    from(table: string) {
      assert.equal(table, "checkout_intents");
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          return { data: { id: "intent-1", user_id: "user-1", kind: "template", product_ref: "steal-egg-raid-kit:standard" }, error: null };
        },
      };
    },
    async rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return { error: null };
    },
  };
  await handleTemplateCheckoutCompleted({
    service,
    event: { id: "evt_1", eventType: "checkout.completed" },
    object: validCheckout(),
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    env,
  });
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, "fulfill_creem_template_purchase");
  const args = rpcCalls[0].args;
  assert.equal(args.p_event_id, "evt_1");
  assert.equal(args.p_order_id, "ord_1");
  assert.deepEqual(args.p_slugs, ["steal-egg-raid-kit"]);
  assert.equal(args.p_bundle_slug, null);
  assert.equal(args.p_discount_applied, false);
  assert.equal(args.p_checkout_intent_id, "intent-1");
  assert.equal(args.p_provider_checkout_id, "chk_1");

  for (const badIntent of [
    { id: "intent-1", user_id: "other", kind: "template", product_ref: "steal-egg-raid-kit:standard" },
    { id: "intent-1", user_id: "user-1", kind: "subscription", product_ref: "steal-egg-raid-kit:standard" },
    { id: "intent-1", user_id: "user-1", kind: "template", product_ref: "steal-egg-raid-kit:pro" },
  ]) {
    const badService = {
      ...service,
      from() {
        return {
          select() { return this; },
          eq() { return this; },
          async maybeSingle() { return { data: badIntent, error: null }; },
        };
      },
    };
    await assert.rejects(handleTemplateCheckoutCompleted({
      service: badService,
      event: { id: "evt_2", eventType: "checkout.completed" },
      object: validCheckout(),
      eventCreatedAt: "2026-12-26T00:00:00.000Z",
      env,
    }));
  }
  assert.equal(rpcCalls.length, 1, "wrong intent must not trigger RPC");
});

test("extractOrderId supports order object/string and transaction.order", () => {
  assert.equal(extractOrderId({ order: { id: "o1" } }), "o1");
  assert.equal(extractOrderId({ order: "o2" }), "o2");
  assert.equal(extractOrderId({ transaction: { order: { id: "o3" } } }), "o3");
  assert.equal(extractOrderId({ transaction: { order: "o4" } }), "o4");
  assert.equal(extractOrderId({ transaction: { order: "" } }), null);
  assert.equal(extractOrderId({}), null);
});

test("refund full/equal revokes, partial records partial refund without revoking, missing/invalid amounts reject", async () => {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const service = {
    from() { throw new Error("unexpected table query"); },
    async rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return { error: null };
    },
  };
  await handleTemplateRevocation({
    service,
    eventId: "evt_r1",
    eventType: "refund.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { id: "ref_1", status: "succeeded", refund_amount: 100, order: { id: "ord_9", amount_paid: 100 } },
    reason: "refund",
  });
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, "revoke_creem_template_purchase");
  assert.equal(rpcCalls[0].args.p_reason, "refund");
  assert.equal(rpcCalls[0].args.p_order_id, "ord_9");

  await handleTemplateRevocation({
    service,
    eventId: "evt_r2",
    eventType: "refund.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { status: "pending", refund_amount: 100, order: "ord_9" },
    reason: "refund",
  });
  assert.equal(rpcCalls.length, 1, "non-succeeded refund must not revoke");

  for (const obj of [
    { status: "succeeded", refund_amount: 0, order: { id: "ord_9", amount_paid: 100 } },
    { status: "succeeded", order: { id: "ord_9", amount_paid: 100 } },
    { status: "succeeded", refund_amount: 100 },
    { status: "succeeded", refund_amount: 50, order: { id: "ord_9" } },
    { status: "succeeded", refund_amount: 50, order: "ord_9", transaction: { amount_paid: 0 } },
  ]) {
    await assert.rejects(handleTemplateRevocation({
      service,
      eventId: "evt_bad",
      eventType: "refund.created",
      eventCreatedAt: "2026-12-26T00:00:00.000Z",
      object: obj,
      reason: "refund",
    }));
  }
  assert.equal(rpcCalls.length, 1);

  await handleTemplateRevocation({
    service,
    eventId: "evt_partial_1",
    eventType: "refund.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { id: "ref_p1", status: "succeeded", refund_amount: 300, order: { id: "ord_bundle", amount_paid: 2499 } },
    reason: "refund",
  });
  assert.equal(rpcCalls.length, 2);
  assert.equal(rpcCalls[1].name, "record_creem_template_partial_refund");
  assert.equal(rpcCalls[1].args.p_order_id, "ord_bundle");
  assert.equal(rpcCalls[1].args.p_refund_id, "ref_p1");
  assert.equal(rpcCalls[1].args.p_refund_amount, 300);
  assert.equal(rpcCalls[1].args.p_amount_paid, 2499);

  await handleTemplateRevocation({
    service,
    eventId: "evt_partial_2",
    eventType: "refund.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { id: "ref_p2", status: "succeeded", refund_amount: 2499, order: "ord_bundle", transaction: { amount_paid: 2499 } },
    reason: "refund",
  });
  assert.equal(rpcCalls.length, 3);
  assert.equal(rpcCalls[2].name, "revoke_creem_template_purchase");
  assert.equal(rpcCalls[2].args.p_order_id, "ord_bundle");
});

test("refund amount_paid fallback order.amount_paid -> tx.amount_paid -> tx.amount -> order.amount", async () => {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const service = {
    from() { throw new Error("unexpected"); },
    async rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return { error: null };
    },
  };
  const run = (id: string, object: Record<string, unknown>) =>
    handleTemplateRevocation({
      service, eventId: id, eventType: "refund.created",
      eventCreatedAt: "2026-12-26T00:00:00.000Z", object, reason: "refund",
    });

  await run("e1", { status: "succeeded", refund_amount: 800, order: { id: "o", amount_paid: 1000 }, transaction: { amount_paid: 500 } });
  assert.equal(rpcCalls[0].name, "record_creem_template_partial_refund");

  await run("e2", { status: "succeeded", refund_amount: 500, order: { id: "o" }, transaction: { amount_paid: 600 } });
  assert.equal(rpcCalls[1].name, "record_creem_template_partial_refund");
  assert.equal(rpcCalls[1].args.p_amount_paid, 600);

  await run("e3", { status: "succeeded", refund_amount: 950, order: { id: "o", amount: 1000 }, transaction: { amount: 900 } });
  assert.equal(rpcCalls[2].name, "revoke_creem_template_purchase");

  await run("e4", { status: "succeeded", refund_amount: 1000, order: { id: "o", amount: 1000 } });
  assert.equal(rpcCalls[3].name, "revoke_creem_template_purchase");
});

test("dispute.created revokes whole order with reason=dispute and bundle RPC expands slugs", async () => {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const service = {
    from() {
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          return { data: { id: "intent-b", user_id: "user-1", kind: "bundle", product_ref: "simulation-3-pack:standard" }, error: null };
        },
      };
    },
    async rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return { error: null };
    },
  };
  await handleTemplateRevocation({
    service,
    eventId: "evt_d1",
    eventType: "dispute.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { amount: 2499, order: "ord_d", transaction: { order: "ord_d" } },
    reason: "dispute",
  });
  assert.equal(rpcCalls[0].name, "revoke_creem_template_purchase");
  assert.equal(rpcCalls[0].args.p_reason, "dispute");
  assert.equal(rpcCalls[0].args.p_order_id, "ord_d");

  await handleTemplateCheckoutCompleted({
    service,
    event: { id: "evt_b1", eventType: "checkout.completed" },
    object: {
      id: "chk_b",
      request_id: "intent-b",
      product: "prod_track_std",
      order: { id: "ord_b", status: "paid" },
      metadata: {
        referenceId: "user-1",
        itemType: "bundle",
        bundleSlug: "simulation-3-pack",
        proDiscountApplied: "false",
        productRef: "simulation-3-pack:standard",
      },
    },
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    env,
  });
  assert.deepEqual(rpcCalls[1].args.p_slugs, ["steal-egg-raid-kit", "anime-gacha-rng-ui", "limited-restock-store"]);
  assert.equal(rpcCalls[1].args.p_bundle_slug, "simulation-3-pack");
});

test("dispute without amount still revokes by order; missing order or bad refund amount throws", async () => {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const service = {
    from() { throw new Error("unexpected table query"); },
    async rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return { error: null };
    },
  };
  await handleTemplateRevocation({
    service,
    eventId: "evt_d_noamt",
    eventType: "dispute.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { order: { id: "ord_noamt" } },
    reason: "dispute",
  });
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, "revoke_creem_template_purchase");
  assert.equal(rpcCalls[0].args.p_order_id, "ord_noamt");
  assert.equal(rpcCalls[0].args.p_reason, "dispute");

  await assert.rejects(handleTemplateRevocation({
    service,
    eventId: "evt_d_noord",
    eventType: "dispute.created",
    eventCreatedAt: "2026-12-26T00:00:00.000Z",
    object: { amount: 100 },
    reason: "dispute",
  }));
  for (const badRefund of [
    { status: "succeeded", order: "ord_1" },
    { status: "succeeded", refund_amount: 0, order: "ord_1" },
  ]) {
    await assert.rejects(handleTemplateRevocation({
      service,
      eventId: "evt_r_bad2",
      eventType: "refund.created",
      eventCreatedAt: "2026-12-26T00:00:00.000Z",
      object: badRefund,
      reason: "refund",
    }));
  }
  assert.equal(rpcCalls.length, 1);
});

test("webhook route source never pre-upserts templates and preserves subscription contracts", () => {
  assert.ok(!routeSource.includes('from("purchased_templates").upsert'));
  assert.ok(!routeSource.includes('from("purchased_templates").insert'));
  assert.ok(routeSource.includes('event.eventType === "refund.created"'));
  assert.ok(routeSource.includes('event.object.status === "succeeded"'));
  assert.ok(routeSource.includes('subscription.status === "canceled"'));
  assert.ok(routeSource.includes('"dispute.created"'));
  assert.ok(routeSource.includes("entryPoint"));
  assert.ok(!routeSource.includes('console.warn(`[Creem webhook]'));
});
