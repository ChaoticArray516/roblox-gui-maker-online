import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

mock.module("next/navigation", {
  namedExports: { useSearchParams: () => new URLSearchParams() },
});
mock.module("@/components/templates/BundlePurchasePanel", {
  defaultExport: () => null,
});

import { BUNDLE_CONFIG, resolvePaidProduct } from "../../src/lib/paid-template-catalog";

const dashboardSource = readFileSync("src/app/dashboard/page.tsx", "utf8");

test("bundle checkout return skips Pro PurchaseTracker without changing ordinary Pro tracking", async () => {
  const { shouldTrackProPurchase } = await import("../../src/components/dashboard/DashboardBundleReturn");
  assert.equal(shouldTrackProPurchase(new URLSearchParams("checkout=success")), true);
  assert.equal(shouldTrackProPurchase(new URLSearchParams("checkout=success&bundle=simulation-3-pack")), false);
  assert.equal(shouldTrackProPurchase(new URLSearchParams("checkout=success&bundle=invalid")), false);
  assert(dashboardSource.includes("shouldTrackProPurchase(params)"));
});

test("valid dashboard bundle slugs resolve exact BundlePurchasePanel props from catalog", async () => {
  const { resolveDashboardBundleProps } = await import("../../src/components/dashboard/DashboardBundleReturn");
  for (const slug of ["simulation-3-pack", "all-templates"] as const) {
    const props = resolveDashboardBundleProps(slug);
    const standard = resolvePaidProduct({ kind: "bundle", bundleSlug: slug, isPro: false });
    const pro = resolvePaidProduct({ kind: "bundle", bundleSlug: slug, isPro: true });
    assert.deepEqual(props, {
      bundleSlug: slug,
      templateSlugs: BUNDLE_CONFIG[slug].templateSlugs,
      standardPriceCents: standard?.priceCents,
      proPriceCents: pro?.priceCents,
    });
  }
});

test("invalid or missing bundle query renders nothing and dashboard mounts return inside Suspense", async () => {
  const { resolveDashboardBundleProps } = await import("../../src/components/dashboard/DashboardBundleReturn");
  assert.equal(resolveDashboardBundleProps(null), null);
  assert.equal(resolveDashboardBundleProps("unknown-pack"), null);
  assert.equal(resolveDashboardBundleProps("all-templates&itemType=template"), null);
  assert(dashboardSource.includes("<DashboardBundleReturn />"));
  assert(/<Suspense[^>]*>\s*<DashboardBundleReturn \/>\s*<\/Suspense>/.test(dashboardSource));
  const componentSource = readFileSync("src/components/dashboard/DashboardBundleReturn.tsx", "utf8");
  assert(componentSource.includes("useMemo"));
  assert(componentSource.includes("[bundleSlug]"));
});
