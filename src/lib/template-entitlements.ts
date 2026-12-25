import { getPaidTemplateBySlug } from "./paid-template-catalog";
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
      .select("template_slug, revoked_at, creem_order_id, discount_applied")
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

export async function isActivePro(
  userId: string,
  overrides?: Partial<EntitlementDependencies>,
): Promise<boolean> {
  const deps = withDefaults(overrides);
  const rows = await deps.querySubscriptions(userId);
  const nowMs = deps.now().getTime();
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
): Promise<{ orderId: string | null; discountApplied: boolean } | null> {
  const deps = withDefaults(overrides);
  const rows = await deps.queryPurchasedTemplates(userId, slug);
  const row = rows.find((item) => item.template_slug === slug && item.revoked_at === null);
  if (!row) return null;
  return {
    orderId: row.creem_order_id ?? null,
    discountApplied: row.discount_applied === true,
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
    const rows = await deps.queryPurchasedTemplates(userId, slug);
    const row = rows.find((item) => item.template_slug === slug) ?? rows[0];
    if (!row) return "purchase_required";
    return row.revoked_at !== null ? "access_revoked" : "owned";
  }
  if (TEMPLATES[slug] && TEMPLATES[slug].price === 0) return "free";
  return "not_found";
}
