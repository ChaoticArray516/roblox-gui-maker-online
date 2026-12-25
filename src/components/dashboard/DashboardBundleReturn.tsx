"use client";

import { useSearchParams } from "next/navigation";
import BundlePurchasePanel from "@/components/templates/BundlePurchasePanel";
import { BUNDLE_CONFIG, resolvePaidProduct } from "@/lib/paid-template-catalog";

export function shouldTrackProPurchase(params: URLSearchParams): boolean {
  return !params.has("bundle");
}

export function resolveDashboardBundleProps(bundleSlug: string | null) {
  if (bundleSlug !== "simulation-3-pack" && bundleSlug !== "all-templates") return null;
  const standard = resolvePaidProduct({ kind: "bundle", bundleSlug, isPro: false });
  const pro = resolvePaidProduct({ kind: "bundle", bundleSlug, isPro: true });
  if (!standard || !pro) return null;
  return {
    bundleSlug,
    templateSlugs: [...BUNDLE_CONFIG[bundleSlug].templateSlugs],
    standardPriceCents: standard.priceCents,
    proPriceCents: pro.priceCents,
  };
}

export default function DashboardBundleReturn() {
  const params = useSearchParams();
  const props = resolveDashboardBundleProps(params.get("bundle"));
  if (!props) return null;
  return <BundlePurchasePanel {...props} />;
}
