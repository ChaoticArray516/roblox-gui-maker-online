import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PRO_PLAN } from "../../src/lib/constants";
import { TEMPLATES } from "../../src/lib/templates";

const webhook = readFileSync("src/app/api/webhooks/creem/route.ts", "utf8");
const checkout = readFileSync("src/app/api/checkout/route.ts", "utf8");

test("successful subscription refunds keep an explicit webhook contract", () => {
  const requiredContracts = [
    'event.eventType === "refund.created"',
    'event.object.status === "succeeded"',
    'subscription.status === "canceled"',
    'if (eventType === "refund.created") return "expired";',
    'if (eventType === "subscription.scheduled_cancel") return "canceled";',
  ];
  for (const contract of requiredContracts) {
    assert(webhook.includes(contract), `Missing payment contract: ${contract}`);
  }
});

test("checkout blocks active subscriptions and paid-through cancellations only", () => {
  assert(checkout.includes("status.in.(active,trialing)"));
  assert(checkout.includes("status.eq.canceled,current_period_end.gt."));
  assert(!checkout.includes("status.eq.expired,current_period_end.gt."));
});

test("legacy template checkout stays closed", () => {
  assert(checkout.includes('req.nextUrl.searchParams.has("templateSlug")'));
  assert(checkout.includes("Template purchases are no longer available."));
});

test("free templates and Pro entitlements stay canonical", () => {
  const templates = Object.values(TEMPLATES);
  assert.equal(templates.length, 13);
  assert(templates.every((template) => template.price === 0));
  assert.equal(PRO_PLAN.priceUSD, 9.99);
  assert.deepEqual(PRO_PLAN.features, [
    "Everything in Free",
    "Unlimited AI generations",
    "Priority email support",
  ]);
});
