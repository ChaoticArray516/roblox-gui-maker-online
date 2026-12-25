import { getPaidTemplateBySlug, resolvePaidProduct } from "./paid-template-catalog";
import { TEMPLATES } from "./templates";
import { getServiceClient } from "./supabase/service";

export type TemplateAccess =
  | "free"
  | "unauthenticated"
  | "purchase_required"
  | "access_revoked"
  | "owned"
  | "not_found";

export interface SubscriptionEntitlementRow {
  status: string;
  current_period_end: string | null;
}

export interface PurchasedTemplateRow {
  template_slug: string;
  revoked_at: string | null;
  creem_order_id?: string | null;
  discount_applied?: boolean | null;
  bundle_slug?: string | null;
  purchased_at?: string | null;
}

export interface OwnedTemplatePurchase {
  orderId: string | null;
  discountApplied: boolean;
  bundleSlug: string | null;
}

export interface PaidTemplateStatusItem {
  authenticated: boolean;
  owned: boolean;
  access: TemplateAccess;
  proEligible?: boolean;
  standardPriceCents?: number;
  proPriceCents?: number;
  checkoutUrl?: string;
  orderId?: string | null;
  discountApplied?: boolean;
  priceCents?: number;
  bundleSlug?: string | null;
}

export interface PaidTemplateStatusesResult {
  authenticated: boolean;
  proEligible: boolean;
  items: Record<string, PaidTemplateStatusItem>;
}

export interface EntitlementDependencies {
  now: () => Date;
  querySubscriptions: (userId: string) => Promise<SubscriptionEntitlementRow[]>;
  queryPurchasedTemplates: (
    userId: string,
    templateSlug?: string,
  ) => Promise<PurchasedTemplateRow[]>;
}

const defaultDependencies: EntitlementDependencies = {
  now: () => new Date(),
  async querySubscriptions(userId) {
    const { data, error } = await getServiceClient()
      .from("subscriptions")
      .select("status, current_period_end")
      .eq("user_id", userId);
    if (error) throw error;
    return data ?? [];
  },
  async queryPurchasedTemplates(userId, templateSlug) {
    let query = getServiceClient()
      .from("purchased_templates")
      .select("template_slug, revoked_at, creem_order_id, discount_applied, bundle_slug, purchased_at")
      .eq("user_id", userId);
    if (templateSlug) query = query.eq("template_slug", templateSlug);
    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },
};

function withDefaults(overrides?: Partial<EntitlementDependencies>): EntitlementDependencies {
  return { ...defaultDependencies, ...overrides };
}

function isUnexpired(periodEnd: string | null, nowMs: number, allowNull: boolean): boolean {
  if (periodEnd === null) return allowNull;
  const timestamp = Date.parse(periodEnd);
  return Number.isFinite(timestamp) && timestamp > nowMs;
}

function rowsGrantPro(rows: SubscriptionEntitlementRow[], nowMs: number): boolean {
  return rows.some((row) => {
    if (row.status === "active" || row.status === "trialing") {
      return isUnexpired(row.current_period_end, nowMs, true);
    }
    if (row.status === "canceled") {
      return isUnexpired(row.current_period_end, nowMs, false);
    }
    return false;
  });
}

function selectActiveRow(rows: PurchasedTemplateRow[]): PurchasedTemplateRow | null {
  const active = rows.filter((row) => row.revoked_at === null);
  if (active.length === 0) return null;
  return active.reduce((best, current) => {
    const bestTime = best.purchased_at ? Date.parse(best.purchased_at) : Number.NaN;
    const currentTime = current.purchased_at ? Date.parse(current.purchased_at) : Number.NaN;
    if (!Number.isFinite(currentTime)) return best;
    if (!Number.isFinite(bestTime) || currentTime >= bestTime) return current;
    return best;
  }, active[0]);
}

function buildNonOwnedItem(
  slug: string,
  authenticated: boolean,
  access: TemplateAccess,
  proEligible: boolean,
): PaidTemplateStatusItem {
  const standard = resolvePaidProduct({ kind: "template", templateSlug: slug, isPro: false });
  const pro = resolvePaidProduct({ kind: "template", templateSlug: slug, isPro: true });
  return {
    authenticated,
    owned: false,
    access,
    proEligible,
    standardPriceCents: standard?.priceCents,
    proPriceCents: pro?.priceCents,
    checkoutUrl: `/api/checkout?itemType=template&templateSlug=${slug}`,
  };
}

function buildOwnedItem(
  slug: string,
  row: PurchasedTemplateRow,
  authenticated: boolean,
): PaidTemplateStatusItem {
  const discountApplied = row.discount_applied === true;
  const product = resolvePaidProduct({ kind: "template", templateSlug: slug, isPro: discountApplied });
  return {
    authenticated,
    owned: true,
    access: "owned",
    orderId: row.creem_order_id ?? null,
    discountApplied,
    priceCents: product?.priceCents,
    bundleSlug: row.bundle_slug ?? null,
  };
}

export async function isActivePro(
  userId: string,
  overrides?: Partial<EntitlementDependencies>,
): Promise<boolean> {
  const deps = withDefaults(overrides);
  const rows = await deps.querySubscriptions(userId);
  return rowsGrantPro(rows, deps.now().getTime());
}

export async function getOwnedPaidTemplateSlugs(
  userId: string,
  overrides?: Partial<EntitlementDependencies>,
): Promise<string[]> {
  const deps = withDefaults(overrides);
  const rows = await deps.queryPurchasedTemplates(userId);
  return [...new Set(
    rows
      .filter((row) => row.revoked_at === null)
      .map((row) => row.template_slug)
      .filter((slug): slug is string => typeof slug === "string" && slug.length > 0),
  )];
}

export async function getOwnedTemplatePurchase(
  userId: string,
  slug: string,
  overrides?: Partial<EntitlementDependencies>,
): Promise<OwnedTemplatePurchase | null> {
  const deps = withDefaults(overrides);
  const rows = await deps.queryPurchasedTemplates(userId, slug);
  const row = selectActiveRow(rows.filter((item) => item.template_slug === slug));
  if (!row) return null;
  return {
    orderId: row.creem_order_id ?? null,
    discountApplied: row.discount_applied === true,
    bundleSlug: row.bundle_slug ?? null,
  };
}

export async function getTemplateAccess(
  userId: string | null,
  slug: string,
  overrides?: Partial<EntitlementDependencies>,
): Promise<TemplateAccess> {
  if (getPaidTemplateBySlug(slug)) {
    if (!userId) return "unauthenticated";
    const deps = withDefaults(overrides);
    const rows = (await deps.queryPurchasedTemplates(userId, slug))
      .filter((item) => item.template_slug === slug);
    if (rows.length === 0) return "purchase_required";
    return rows.some((row) => row.revoked_at === null) ? "owned" : "access_revoked";
  }
  if (TEMPLATES[slug] && TEMPLATES[slug].price === 0) return "free";
  return "not_found";
}

export async function getPaidTemplateStatuses(
  userId: string | null,
  slugs: string[],
  overrides?: Partial<EntitlementDependencies>,
): Promise<PaidTemplateStatusesResult> {
  const deps = withDefaults(overrides);
  const uniqueSlugs = [...new Set(slugs)];
  const items: Record<string, PaidTemplateStatusItem> = {};

  if (!userId) {
    for (const slug of uniqueSlugs) {
      items[slug] = getPaidTemplateBySlug(slug)
        ? buildNonOwnedItem(slug, false, "unauthenticated", false)
        : { authenticated: false, owned: false, access: "not_found" };
    }
    return { authenticated: false, proEligible: false, items };
  }

  const [purchaseRows, subscriptionRows] = await Promise.all([
    deps.queryPurchasedTemplates(userId),
    deps.querySubscriptions(userId),
  ]);
  const proEligible = rowsGrantPro(subscriptionRows, deps.now().getTime());

  for (const slug of uniqueSlugs) {
    if (!getPaidTemplateBySlug(slug)) {
      items[slug] = { authenticated: true, owned: false, access: "not_found" };
      continue;
    }
    const relevant = purchaseRows.filter((row) => row.template_slug === slug);
    const activeRow = selectActiveRow(relevant);
    if (activeRow) {
      items[slug] = buildOwnedItem(slug, activeRow, true);
    } else {
      const access = relevant.length > 0 ? "access_revoked" : "purchase_required";
      items[slug] = buildNonOwnedItem(slug, true, access, proEligible);
    }
  }

  return { authenticated: true, proEligible, items };
}
