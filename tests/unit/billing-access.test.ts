import test from "node:test";
import assert from "node:assert/strict";
import { getProPeriodLabel } from "../../src/lib/constants";

test("scheduled cancellation shows the paid access end date", () => {
  assert.equal(getProPeriodLabel("canceled", "1/24/2027"), "Pro access ends 1/24/2027");
});

test("active subscription shows the renewal date", () => {
  assert.equal(getProPeriodLabel("active", "1/24/2027"), "Renews 1/24/2027");
});
