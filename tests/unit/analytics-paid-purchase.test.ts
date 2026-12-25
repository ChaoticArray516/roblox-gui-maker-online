import test from "node:test";
import assert from "node:assert/strict";
import {
  trackEvent,
  trackTemplateBeginCheckout,
  trackTemplatePurchaseOnce,
  trackBundleBeginCheckout,
  trackBundlePurchaseOnce,
} from "../../src/lib/analytics";

function setupWindow(search = "") {
  const gtagCalls: unknown[][] = [];
  const pvuvCalls: unknown[][] = [];
  const store = new Map<string, string>();
  const win = {
    gtag: (...args: unknown[]) => { gtagCalls.push(args); },
    pvuv: Object.assign((...args: unknown[]) => { pvuvCalls.push(args); }, { q: [] as unknown[] }),
    location: { search },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    },
  };
  (globalThis as Record<string, unknown>).window = win;
  return { win, gtagCalls, pvuvCalls, store };
}

function restoreWindow(original: unknown) {
  if (original === undefined) delete (globalThis as Record<string, unknown>).window;
  else (globalThis as Record<string, unknown>).window = original;
}

test("trackEvent sends identical GA4 and PVUV payloads once and preserves dataLayer fallback", () => {
  const original = (globalThis as Record<string, unknown>).window;
  try {
    const { win, gtagCalls, pvuvCalls } = setupWindow();
    const params = { item_type: "template", item_id: "job-horror-shift-monitor", value: 7.99, currency: "USD" };
    trackEvent("begin_checkout", params);
    assert.deepEqual(gtagCalls, [["event", "begin_checkout", params]]);
    assert.deepEqual(pvuvCalls, [["event", "begin_checkout", params]]);
    assert.equal((win as { pvuv: { q: unknown[] } }).pvuv.q.length, 0);

    gtagCalls.length = 0;
    delete (win as { gtag?: unknown }).gtag;
    trackEvent("fallback_event", { ok: true });
    assert.equal(gtagCalls.length, 0);
    assert.equal(pvuvCalls.length, 2);
    assert.deepEqual((win as unknown as { dataLayer: unknown[] }).dataLayer[0], { event: "fallback_event", ok: true });
  } finally {
    restoreWindow(original);
  }
});

test("single begin_checkout and verified orderId-deduped purchase require checkout=success plus owned", () => {
  const original = (globalThis as Record<string, unknown>).window;
  try {
    const { gtagCalls, pvuvCalls } = setupWindow("?checkout=success");
    trackTemplateBeginCheckout("job-horror-shift-monitor", 559, true);
    const beginExpected = { item_type: "template", item_id: "job-horror-shift-monitor", value: 5.59, currency: "USD", pro_discount: true };
    assert.deepEqual(gtagCalls[0], ["event", "begin_checkout", beginExpected]);
    assert.deepEqual(pvuvCalls[0], ["event", "begin_checkout", beginExpected]);

    assert.equal(trackTemplatePurchaseOnce({ checkoutSuccess: true, status: { owned: false, orderId: "ord_fake" }, slug: "job-horror-shift-monitor", activePriceCents: 559 }), false);
    assert.equal(trackTemplatePurchaseOnce({ checkoutSuccess: false, status: { owned: true, orderId: "ord_1", priceCents: 559, discountApplied: true }, slug: "job-horror-shift-monitor", activePriceCents: 799 }), false);
    assert.equal(trackTemplatePurchaseOnce({ checkoutSuccess: true, status: { owned: true, orderId: "ord_1", priceCents: 559, discountApplied: true }, slug: "job-horror-shift-monitor", activePriceCents: 799 }), true);
    assert.equal(trackTemplatePurchaseOnce({ checkoutSuccess: true, status: { owned: true, orderId: "ord_1", priceCents: 559, discountApplied: true }, slug: "job-horror-shift-monitor", activePriceCents: 799 }), false);
    assert.equal(gtagCalls.filter((c) => c[1] === "purchase").length, 1);
    assert.deepEqual(gtagCalls.at(-1), ["event", "purchase", {
      transaction_id: "ord_1", item_type: "template", item_id: "job-horror-shift-monitor", value: 5.59, currency: "USD", pro_discount: true,
    }]);
    assert.deepEqual(pvuvCalls.at(-1), gtagCalls.at(-1));
  } finally {
    restoreWindow(original);
  }
});

test("bundle purchase requires all owned, one complete orderId, consistent discount and checkout=success", () => {
  const original = (globalThis as Record<string, unknown>).window;
  try {
    const { gtagCalls, pvuvCalls } = setupWindow();
    trackBundleBeginCheckout("simulation-3-pack", 24.99, false);
    assert.deepEqual(gtagCalls[0], ["event", "begin_checkout", {
      item_type: "bundle", item_id: "simulation-3-pack", value: 24.99, currency: "USD", pro_discount: false,
    }]);

    const base = { bundleSlug: "simulation-3-pack", templateSlugs: ["a", "b", "c"], standardPriceCents: 2499, proPriceCents: 1749 };
    const good = [
      { owned: true, orderId: "ord_bundle", discountApplied: true, bundleSlug: "simulation-3-pack" },
      { owned: true, orderId: "ord_bundle", discountApplied: true, bundleSlug: "simulation-3-pack" },
      { owned: true, orderId: "ord_bundle", discountApplied: true, bundleSlug: "simulation-3-pack" },
    ];
    assert.equal(trackBundlePurchaseOnce({ ...base, checkoutSuccess: true, statuses: good }), true);
    assert.equal(trackBundlePurchaseOnce({ ...base, checkoutSuccess: true, statuses: good }), false);
    assert.deepEqual(gtagCalls.at(-1), ["event", "purchase", {
      transaction_id: "ord_bundle", item_type: "bundle", item_id: "simulation-3-pack", value: 17.49, currency: "USD", pro_discount: true,
    }]);

    const before = gtagCalls.length;
    assert.equal(trackBundlePurchaseOnce({ ...base, checkoutSuccess: true, statuses: [good[0], { ...good[1], orderId: "ord_other" }, good[2]] }), false);
    assert.equal(trackBundlePurchaseOnce({ ...base, checkoutSuccess: true, statuses: [good[0], { ...good[1], orderId: undefined }, good[2]] }), false);
    assert.equal(trackBundlePurchaseOnce({ ...base, checkoutSuccess: true, statuses: [good[0], good[1], { ...good[2], owned: false }] }), false);
    assert.equal(trackBundlePurchaseOnce({ ...base, checkoutSuccess: false, statuses: good }), false);
    assert.equal(gtagCalls.length, before);
    assert.equal(pvuvCalls.filter((c) => c[1] === "purchase").length, 1);

    setupWindow();
    const afterHistorical = trackBundlePurchaseOnce({
      ...base,
      checkoutSuccess: true,
      statuses: [
        { owned: true, orderId: "ord_single_history", discountApplied: false },
        good[1],
        good[2],
      ],
    });
    assert.equal(afterHistorical, true, "historical single-purchase rows without bundleSlug must be ignored");

    const { gtagCalls: multiCalls } = setupWindow();
    assert.equal(trackBundlePurchaseOnce({
      ...base,
      checkoutSuccess: true,
      statuses: [good[0], { ...good[1], orderId: "ord_second_bundle" }, { ...good[2], discountApplied: false }],
    }), false);
    assert.equal(multiCalls.length, 0);
  } finally {
    restoreWindow(original);
  }
});
