import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  expireSubscriptionForDispute,
  handleStringSubscriptionRefund,
  extractSubscriptionRef,
} from "../../src/lib/creem-template-webhook";

const routeSource = readFileSync("src/app/api/webhooks/creem/route.ts", "utf8");

function makeSubService(subRow: Record<string, unknown> | null) {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const service = {
    from(table: string) {
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() {
          if (table === "subscriptions") return { data: subRow, error: null };
          return { data: null, error: null };
        },
      };
    },
    async rpc(name: string, args: Record<string, unknown>) {
      rpcCalls.push({ name, args });
      return { error: null };
    },
  };
  return { service, rpcCalls };
}

test("dispute with subscription object expires Pro via apply_creem_subscription_event and ignores non-Pro", async () => {
  const { service, rpcCalls } = makeSubService(null);
  const res = await expireSubscriptionForDispute({
    service,
    eventId: "evt_d_obj",
    eventType: "dispute.created",
    eventCreatedAt: "2026-12-26T01:00:00.000Z",
    proProductId: "prod_pro",
    subscription: {
      id: "sub_1",
      status: "active",
      product: { id: "prod_pro" },
      customer: { id: "cust_1" },
      current_period_start_date: "2026-12-01T00:00:00.000Z",
      current_period_end_date: "2027-01-01T00:00:00.000Z",
      metadata: { referenceId: "user-1" },
    },
  });
  assert.equal(res.status, "expired");
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].name, "apply_creem_subscription_event");
  assert.equal(rpcCalls[0].args.p_status, "expired");
  assert.equal(rpcCalls[0].args.p_user_id, "user-1");
  assert.equal(rpcCalls[0].args.p_customer_id, "cust_1");
  assert.equal(rpcCalls[0].args.p_subscription_id, "sub_1");

  const nonPro = await expireSubscriptionForDispute({
    service,
    eventId: "evt_d_other",
    eventType: "dispute.created",
    eventCreatedAt: "2026-12-26T01:00:00.000Z",
    proProductId: "prod_pro",
    subscription: {
      id: "sub_other",
      product: "prod_template",
      customer: "cust_1",
      metadata: { referenceId: "user-1" },
    },
  });
  assert.equal(nonPro.status, "ignored");
  assert.equal(rpcCalls.length, 1, "non-Pro dispute subscription must not call RPC");
});

test("dispute with subscription string looks up DB row and expires with its customer/period", async () => {
  const { service, rpcCalls } = makeSubService({
    user_id: "user-9",
    provider_customer_id: "cust_9",
    status: "active",
    plan: "Pro",
    current_period_start: "2026-12-01T00:00:00.000Z",
    current_period_end: "2027-01-01T00:00:00.000Z",
  });
  const res = await expireSubscriptionForDispute({
    service,
    eventId: "evt_d_str",
    eventType: "dispute.created",
    eventCreatedAt: "2026-12-26T01:00:00.000Z",
    proProductId: "prod_pro",
    subscription: "sub_str_1",
  });
  assert.equal(res.status, "expired");
  assert.equal(rpcCalls[0].args.p_user_id, "user-9");
  assert.equal(rpcCalls[0].args.p_customer_id, "cust_9");
  assert.equal(rpcCalls[0].args.p_period_end, "2027-01-01T00:00:00.000Z");
  assert.equal(rpcCalls[0].args.p_status, "expired");
});

test("string subscription refund expires only DB status=canceled and warns otherwise", async () => {
  const canceled = makeSubService({
    user_id: "user-c",
    provider_customer_id: "cust_c",
    status: "canceled",
    plan: "Pro",
    current_period_start: "2026-12-01T00:00:00.000Z",
    current_period_end: "2027-01-01T00:00:00.000Z",
  });
  const ok = await handleStringSubscriptionRefund({
    service: canceled.service,
    eventId: "evt_r_str_ok",
    eventCreatedAt: "2026-12-26T01:00:00.000Z",
    subscriptionId: "sub_c",
    refundStatus: "succeeded",
  });
  assert.equal(ok.status, "expired");
  assert.equal(canceled.rpcCalls[0].name, "apply_creem_subscription_event");
  assert.equal(canceled.rpcCalls[0].args.p_status, "expired");

  const active = makeSubService({
    user_id: "user-a",
    provider_customer_id: "cust_a",
    status: "active",
    plan: "Pro",
  });
  const no = await handleStringSubscriptionRefund({
    service: active.service,
    eventId: "evt_r_str_act",
    eventCreatedAt: "2026-12-26T01:00:00.000Z",
    subscriptionId: "sub_a",
    refundStatus: "succeeded",
  });
  assert.equal(no.status, "ignored");
  assert.equal(active.rpcCalls.length, 0, "active string subscription refund must not expire or revoke templates");
});

test("webhook route wires subscription dispute/refund-string branches and keeps ordinary cancel contract", () => {
  assert.ok(routeSource.includes("expireSubscriptionForDispute"));
  assert.ok(routeSource.includes("extractSubscriptionRef"));
  assert.ok(routeSource.includes("handleStringSubscriptionRefund"));
  assert.ok(routeSource.includes('event.eventType === "subscription.canceled"') || readFileSync("src/app/api/webhooks/creem/route.ts", "utf8").includes("SUBSCRIPTION_EVENTS"));
  assert.ok(routeSource.includes('if (eventType === "subscription.scheduled_cancel") return "canceled";'));
  assert.ok(routeSource.includes('if (eventType === "refund.created") return "expired";'));
});

test("dispute extractSubscriptionRef reads object.subscription and nested object.transaction.subscription", () => {
  assert.equal(extractSubscriptionRef({ subscription: "sub_top" }), "sub_top");
  assert.deepEqual(extractSubscriptionRef({ transaction: { subscription: { id: "sub_tx_obj" } } }), { id: "sub_tx_obj" });
  assert.equal(extractSubscriptionRef({ transaction: { subscription: "sub_tx_str" } }), "sub_tx_str");
  assert.equal(extractSubscriptionRef({ transaction: { subscription: null } }), null);
  assert.equal(extractSubscriptionRef({}), null);
});
