import { resolvePaidProduct } from "@/lib/paid-template-catalog";

export type CheckoutItemType = "template" | "bundle";

export type CheckoutSearchParseResult =
  | { type: "subscription"; productId: string }
  | { type: "paid"; itemType: CheckoutItemType; templateSlug?: string; bundleSlug?: string }
  | { type: "legacy_template_disabled" }
  | { type: "error"; status: number; error: string };

const ALLOWED_KEYS = new Set(["productId", "itemType", "templateSlug", "bundleSlug"]);

export function parseCheckoutSearchParams(searchParams: URLSearchParams): CheckoutSearchParseResult {
  for (const key of searchParams.keys()) {
    if (!ALLOWED_KEYS.has(key)) {
      return { type: "error", status: 400, error: `Unknown parameter: ${key}` };
    }
  }

  const productId = searchParams.get("productId");
  const itemType = searchParams.get("itemType");
  const templateSlug = searchParams.get("templateSlug");
  const bundleSlug = searchParams.get("bundleSlug");

  if (itemType !== null) {
    if (productId !== null) {
      return { type: "error", status: 400, error: "Cannot combine itemType with productId" };
    }
    if (itemType !== "template" && itemType !== "bundle") {
      return { type: "error", status: 400, error: "Invalid itemType" };
    }
    if (templateSlug && bundleSlug) {
      return { type: "error", status: 400, error: "Cannot combine templateSlug with bundleSlug" };
    }
    if (itemType === "template") {
      if (!templateSlug || bundleSlug !== null) {
        return { type: "error", status: 400, error: "itemType=template requires only templateSlug" };
      }
      if (!resolvePaidProduct({ kind: "template", templateSlug, isPro: false })) {
        return { type: "error", status: 404, error: "Unknown paid template slug" };
      }
      return { type: "paid", itemType: "template", templateSlug };
    }
    if (!bundleSlug || templateSlug !== null) {
      return { type: "error", status: 400, error: "itemType=bundle requires only bundleSlug" };
    }
    if (!resolvePaidProduct({ kind: "bundle", bundleSlug, isPro: false })) {
      return { type: "error", status: 404, error: "Unknown bundle slug" };
    }
    return { type: "paid", itemType: "bundle", bundleSlug };
  }

  if (bundleSlug !== null) {
    return { type: "error", status: 400, error: "bundleSlug requires itemType=bundle" };
  }
  if (templateSlug !== null) {
    return { type: "legacy_template_disabled" };
  }
  if (!productId) {
    return { type: "error", status: 400, error: "Missing productId" };
  }
  return { type: "subscription", productId };
}

export function hasPaidOwnershipConflict(
  input: { itemType: CheckoutItemType; slugs: readonly string[] },
  ownedSlugs: readonly string[],
): boolean {
  const owned = new Set(ownedSlugs);
  return input.slugs.some((slug) => owned.has(slug));
}

export function isPaidAlreadyOwned(
  input: { itemType: CheckoutItemType; slugs: readonly string[] },
  ownedSlugs: readonly string[],
): boolean {
  const owned = new Set(ownedSlugs);
  if (input.slugs.length === 0) return false;
  return input.slugs.every((slug) => owned.has(slug));
}

export function buildPaidCheckoutMetadata(input: {
  userId: string;
  itemType: CheckoutItemType;
  templateSlug?: string;
  bundleSlug?: string;
  isPro: boolean;
  productRef: string;
}): Record<string, string> {
  return {
    referenceId: input.userId,
    userId: input.userId,
    itemType: input.itemType,
    ...(input.templateSlug ? { templateSlug: input.templateSlug } : {}),
    ...(input.bundleSlug ? { bundleSlug: input.bundleSlug } : {}),
    proDiscountApplied: String(input.isPro),
    productRef: input.productRef,
  };
}

export function buildPaidSuccessPath(input: {
  itemType: CheckoutItemType;
  templateSlug?: string;
  bundleSlug?: string;
}): string {
  if (input.itemType === "template" && input.templateSlug) {
    return `/templates/${encodeURIComponent(input.templateSlug)}?checkout=success`;
  }
  return `/dashboard?checkout=success&bundle=${encodeURIComponent(input.bundleSlug ?? "")}`;
}
