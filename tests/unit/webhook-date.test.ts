import test from "node:test";
import assert from "node:assert/strict";
import { mapSubscriptionStatus, toIsoDate } from "../../src/app/api/webhooks/creem/route";

test("Creem millisecond timestamps stay in the expected year", () => {
  assert.equal(toIsoDate(1726515642348), "2024-09-16T19:40:42.348Z");
});

test("date parsing accepts ISO strings and rejects invalid ranges", () => {
  assert.equal(toIsoDate("2026-01-02T03:04:05.000Z"), "2026-01-02T03:04:05.000Z");
  assert.equal(toIsoDate(1726515642348000), null);
  assert.equal(toIsoDate("not-a-date"), null);
});

test("subscription period end accepts future dates with an explicit limit", () => {
  const nextMonth = Date.now() + 30 * 86_400_000;
  assert.equal(toIsoDate(nextMonth, 31 * 86_400_000), new Date(nextMonth).toISOString());
  assert.equal(toIsoDate(nextMonth), null);
});

test("ordinary cancellation retains access while a subscription refund expires it", () => {
  assert.equal(mapSubscriptionStatus("subscription.canceled", "canceled"), "canceled");
  assert.equal(mapSubscriptionStatus("subscription.scheduled_cancel", "scheduled_cancel"), "canceled");
  assert.equal(mapSubscriptionStatus("refund.created", "canceled"), "expired");
  assert.equal(mapSubscriptionStatus("subscription.active", "active"), "active");
});
