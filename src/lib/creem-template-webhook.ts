import { resolvePaidProduct } from "@/lib/paid-template-catalog";

type EnvLike = Record<string, string | undefined>;

interface RpcResult {
  error: unknown;
}

export interface WebhookServiceLike {
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: string): {
        maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: unknown }>;
      };
    };
  };
  rpc(name: string, args: Record<string, unknown>): PromiseLike<RpcResult> | RpcResult;
}

type PlainObject = Record<string, unknown>;

function asObject(value: unknown): PlainObject | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as PlainObject)
    : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function extractOrderId(payload: unknown): string | null {
  const obj = asObject(payload);
  if (!obj) return null;
  const direct = obj.order;
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  const directObj = asObject(direct);
  if (directObj) {
    const id = nonEmptyString(directObj.id);
    if (id) return id;
  }
  const tx = asObject(obj.transaction);
  if (tx) {
    const nested = tx.order;
    if (typeof nested === "string" && nested.trim()) return nested.trim();
    const nestedObj = asObject(nested);
    if (nestedObj) return nonEmptyString(nestedObj.id);
  }
  return null;
}

function extractProductId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  const obj = asObject(value);
  return obj ? nonEmptyString(obj.id) : null;
}

export function getCheckoutItemType(payload: unknown): string | null {
  const obj = asObject(payload);
  const meta = obj ? asObject(obj.metadata) : null;
  return meta ? nonEmptyString(meta.itemType) : null;
}

export interface VerifiedTemplateCheckout {
  userId: string;
  orderId: string;
  itemType: "template" | "bundle";
  slug: string;
  bundleSlug: string | null;
  slugs: string[];
  proDiscountApplied: boolean;
  productRef: string;
  requestId: string;
  providerCheckoutId: string | null;
}

export type VerifyCheckoutResult =
  | { ok: true; value: VerifiedTemplateCheckout }
  | { ok: false; reason: string };

export function verifyTemplateCheckoutObject(
  payload: unknown,
  env: EnvLike = process.env,
): VerifyCheckoutResult {
  const obj = asObject(payload);
  if (!obj) return { ok: false, reason: "invalid_object" };
  const meta = asObject(obj.metadata);
  if (!meta) return { ok: false, reason: "missing_metadata" };

  const itemType = meta.itemType;
  if (itemType !== "template" && itemType !== "bundle") {
    return { ok: false, reason: "invalid_item_type" };
  }

  const order = asObject(obj.order);
  if (!order || order.status !== "paid") {
    return { ok: false, reason: "order_not_paid" };
  }
  const orderId = extractOrderId(obj);
  if (!orderId) return { ok: false, reason: "missing_order_id" };

  const userId = nonEmptyString(meta.referenceId);
  if (!userId) return { ok: false, reason: "invalid_reference_id" };

  const requestId = nonEmptyString(obj.request_id);
  if (!requestId) return { ok: false, reason: "missing_request_id" };

  const templateSlug = nonEmptyString(meta.templateSlug) ?? undefined;
  const bundleSlug = nonEmptyString(meta.bundleSlug) ?? undefined;
  if (itemType === "template" && (!templateSlug || bundleSlug)) {
    return { ok: false, reason: "slug_item_type_mismatch" };
  }
  if (itemType === "bundle" && (!bundleSlug || templateSlug)) {
    return { ok: false, reason: "slug_item_type_mismatch" };
  }

  const proDiscountApplied = meta.proDiscountApplied === "true";
  const resolved = resolvePaidProduct({
    kind: itemType,
    templateSlug,
    bundleSlug,
    isPro: proDiscountApplied,
  });
  if (!resolved) return { ok: false, reason: "invalid_paid_slug" };

  if (meta.productRef !== resolved.productRef) {
    return { ok: false, reason: "product_ref_mismatch" };
  }

  const expectedProductId = env[resolved.envKey];
  if (!expectedProductId) return { ok: false, reason: "product_env_missing" };
  const actualProductId = extractProductId(obj.product) ?? extractProductId(order.product);
  if (actualProductId !== expectedProductId) {
    return { ok: false, reason: "wrong_product" };
  }

  const slug = itemType === "template" ? (templateSlug as string) : (bundleSlug as string);
  return {
    ok: true,
    value: {
      userId,
      orderId,
      itemType,
      slug,
      bundleSlug: itemType === "bundle" ? (bundleSlug as string) : null,
      slugs: resolved.templateSlugs,
      proDiscountApplied,
      productRef: resolved.productRef,
      requestId,
      providerCheckoutId: nonEmptyString(obj.id),
    },
  };
}

function logWebhook(
  level: "info" | "warn" | "error",
  fields: Record<string, unknown>,
) {
  const payload = JSON.stringify({ entryPoint: "creem_webhook", ...fields });
  console[level](payload);
}

export async function handleTemplateCheckoutCompleted(opts: {
  service: WebhookServiceLike;
  event: { id: string; eventType: string };
  object: unknown;
  eventCreatedAt: string;
  env?: EnvLike;
}): Promise<void> {
  const { service, event, object, eventCreatedAt, env = process.env } = opts;
  const itemType = getCheckoutItemType(object);
  const orderId = extractOrderId(object);
  const verified = verifyTemplateCheckoutObject(object, env);
  if (!verified.ok) {
    logWebhook("warn", {
      event: "template_checkout_rejected",
      eventId: event.id,
      orderId,
      itemType,
      reason: verified.reason,
    });
    throw new Error(`Template checkout rejected: ${verified.reason}`);
  }

  const v = verified.value;
  const { data: intent, error: intentError } = await service
    .from("checkout_intents")
    .select("id, user_id, kind, product_ref")
    .eq("id", v.requestId)
    .maybeSingle();
  if (intentError) throw intentError;
  if (
    !intent ||
    intent.user_id !== v.userId ||
    intent.kind !== v.itemType ||
    intent.product_ref !== v.productRef
  ) {
    logWebhook("warn", {
      event: "template_checkout_intent_mismatch",
      eventId: event.id,
      orderId: v.orderId,
      itemType: v.itemType,
      itemId: v.slug,
      slugCount: v.slugs.length,
    });
    throw new Error("Checkout intent ownership or product_ref mismatch");
  }

  const { error } = await service.rpc("fulfill_creem_template_purchase", {
    p_event_id: event.id,
    p_event_type: event.eventType,
    p_event_created_at: eventCreatedAt,
    p_user_id: v.userId,
    p_order_id: v.orderId,
    p_slugs: v.slugs,
    p_bundle_slug: v.bundleSlug,
    p_discount_applied: v.proDiscountApplied,
    p_checkout_intent_id: intent.id,
    p_provider_checkout_id: v.providerCheckoutId,
  });
  if (error) throw error;
  logWebhook("info", {
    event: "template_purchase_fulfilled",
    eventId: event.id,
    orderId: v.orderId,
    itemType: v.itemType,
    itemId: v.slug,
    slugCount: v.slugs.length,
  });
}

export async function handleTemplateRevocation(opts: {
  service: WebhookServiceLike;
  eventId: string;
  eventType: string;
  eventCreatedAt: string;
  object: unknown;
  reason: "refund" | "dispute";
}): Promise<void> {
  const { service, eventId, eventType, eventCreatedAt, object, reason } = opts;
  const obj = asObject(object) ?? {};
  const orderId = extractOrderId(obj);

  if (reason === "refund" && obj.status !== "succeeded") {
    logWebhook("info", {
      event: "refund_skipped_non_succeeded",
      eventId,
      orderId,
    });
    return;
  }

  let refundAmount = 0;
  let amountPaid = 0;
  if (reason === "refund") {
    const orderObj = asObject(obj.order);
    const txObj = asObject(obj.transaction);
    refundAmount = obj.refund_amount as number;
    amountPaid = (orderObj?.amount_paid ?? txObj?.amount_paid ?? txObj?.amount ?? orderObj?.amount) as number;
    if (
      typeof refundAmount !== "number" ||
      !Number.isFinite(refundAmount) ||
      refundAmount <= 0 ||
      typeof amountPaid !== "number" ||
      !Number.isFinite(amountPaid) ||
      amountPaid <= 0
    ) {
      logWebhook("warn", {
        event: "revocation_rejected_amount",
        eventId,
        orderId,
      });
      throw new Error("Invalid refund_amount or amount_paid");
    }
  }
  if (!orderId) {
    logWebhook("warn", {
      event: "revocation_rejected_missing_order",
      eventId,
    });
    throw new Error(`Missing order id for ${reason}`);
  }

  if (reason === "refund" && refundAmount < amountPaid) {
    const { error } = await service.rpc("record_creem_template_partial_refund", {
      p_event_id: eventId,
      p_event_type: eventType,
      p_event_created_at: eventCreatedAt,
      p_order_id: orderId,
      p_refund_id: nonEmptyString(obj.id),
      p_refund_amount: refundAmount,
      p_amount_paid: amountPaid,
    });
    if (error) throw error;
    logWebhook("warn", {
      event: "manual_review",
      eventId,
      orderId,
      refundId: nonEmptyString(obj.id),
      reason: "partial_refund",
    });
    return;
  }

  const { error } = await service.rpc("revoke_creem_template_purchase", {
    p_event_id: eventId,
    p_event_type: eventType,
    p_event_created_at: eventCreatedAt,
    p_order_id: orderId,
    p_refund_id: reason === "refund" ? nonEmptyString(obj.id) : null,
    p_reason: reason,
  });
  if (error) throw error;
  logWebhook("info", {
    event: "template_purchase_revoked",
    eventId,
    orderId,
  });
}

export interface SubscriptionEventServiceLike {
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: string): {
        maybeSingle(): PromiseLike<{ data: Record<string, unknown> | null; error: unknown }>;
      };
    };
  };
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ error: unknown }>;
}

const TEN_YEARS_MS = 10 * 365 * 86_400_000;

function toIsoOrNull(value: unknown): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getTime() < Date.UTC(2020, 0, 1) || date.getTime() > Date.now() + TEN_YEARS_MS) return null;
  return date.toISOString();
}

function extractCustomerId(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  const obj = asObject(value);
  return obj ? nonEmptyString(obj.id) : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

async function runApplySubscriptionRpc(
  service: SubscriptionEventServiceLike,
  args: {
    userId: string;
    eventId: string;
    eventType: string;
    eventCreatedAt: string;
    subscriptionId: string;
    customerId: string | null;
    periodStart: string | null;
    periodEnd: string | null;
  },
) {
  const { error } = await service.rpc("apply_creem_subscription_event", {
    p_user_id: args.userId,
    p_event_id: args.eventId,
    p_event_type: args.eventType,
    p_event_created_at: args.eventCreatedAt,
    p_subscription_id: args.subscriptionId,
    p_customer_id: args.customerId,
    p_status: "expired",
    p_period_start: args.periodStart,
    p_period_end: args.periodEnd,
  });
  if (error) throw error;
}

export function extractSubscriptionRef(payload: unknown): unknown {
  const obj = asObject(payload);
  if (!obj) return null;
  const direct = obj.subscription;
  if (direct !== undefined && direct !== null && direct !== "") return direct;
  const tx = asObject(obj.transaction);
  const nested = tx?.subscription;
  if (nested !== undefined && nested !== null && nested !== "") return nested;
  return null;
}

export async function expireSubscriptionForDispute(opts: {
  service: SubscriptionEventServiceLike;
  eventId: string;
  eventType: string;
  eventCreatedAt: string;
  subscription: unknown;
  proProductId: string;
}): Promise<{ status: "expired" | "ignored" }> {
  const { service, eventId, eventType, eventCreatedAt, subscription, proProductId } = opts;

  if (typeof subscription === "string" && subscription.trim()) {
    const subscriptionId = subscription.trim();
    const { data: row, error } = await service
      .from("subscriptions")
      .select("user_id, provider_customer_id, status, plan, current_period_start, current_period_end")
      .eq("provider_subscription_id", subscriptionId)
      .maybeSingle();
    if (error) throw error;
    if (!row || !row.user_id) throw new Error("Dispute subscription ownership not found");
    if (row.plan && row.plan !== "Pro") {
      logWebhook("warn", { event: "dispute_non_pro_subscription_ignored", eventId });
      return { status: "ignored" };
    }
    await runApplySubscriptionRpc(service, {
      userId: String(row.user_id),
      eventId,
      eventType,
      eventCreatedAt,
      subscriptionId,
      customerId: stringOrNull(row.provider_customer_id),
      periodStart: stringOrNull(row.current_period_start),
      periodEnd: stringOrNull(row.current_period_end),
    });
    logWebhook("info", { event: "dispute_subscription_expired", eventId });
    return { status: "expired" };
  }

  const sub = asObject(subscription);
  if (!sub) return { status: "ignored" };
  const productId = extractProductId(sub.product);
  if (!proProductId || productId !== proProductId) {
    logWebhook("warn", { event: "dispute_non_pro_subscription_ignored", eventId });
    return { status: "ignored" };
  }
  const subscriptionId = nonEmptyString(sub.id);
  if (!subscriptionId) throw new Error("Dispute subscription missing id");
  const customerId = extractCustomerId(sub.customer);
  const meta = asObject(sub.metadata);
  let userId = nonEmptyString(meta?.referenceId) ?? nonEmptyString(meta?.userId);

  if (!userId) {
    const { data: row, error } = await service
      .from("subscriptions")
      .select("user_id, provider_customer_id, current_period_start, current_period_end")
      .eq("provider_subscription_id", subscriptionId)
      .maybeSingle();
    if (error) throw error;
    userId = nonEmptyString(row?.user_id);
  }
  if (!userId && customerId) {
    const { data: profile, error } = await service
      .from("profiles")
      .select("id")
      .eq("creem_customer_id", customerId)
      .maybeSingle();
    if (error) throw error;
    userId = nonEmptyString(profile?.id);
  }
  if (!userId) throw new Error("Dispute subscription missing user ownership");

  await runApplySubscriptionRpc(service, {
    userId,
    eventId,
    eventType,
    eventCreatedAt,
    subscriptionId,
    customerId,
    periodStart: toIsoOrNull(sub.current_period_start_date) ?? toIsoOrNull(sub.current_period_start),
    periodEnd: toIsoOrNull(sub.current_period_end_date) ?? toIsoOrNull(sub.current_period_end),
  });
  logWebhook("info", { event: "dispute_subscription_expired", eventId });
  return { status: "expired" };
}

export async function handleStringSubscriptionRefund(opts: {
  service: SubscriptionEventServiceLike;
  eventId: string;
  eventCreatedAt: string;
  subscriptionId: string;
  refundStatus: unknown;
}): Promise<{ status: "expired" | "ignored" }> {
  const { service, eventId, eventCreatedAt, subscriptionId, refundStatus } = opts;
  const { data: row, error } = await service
    .from("subscriptions")
    .select("user_id, provider_customer_id, status, current_period_start, current_period_end")
    .eq("provider_subscription_id", subscriptionId)
    .maybeSingle();
  if (error) throw error;
  if (refundStatus === "succeeded" && row?.status === "canceled" && row.user_id) {
    await runApplySubscriptionRpc(service, {
      userId: String(row.user_id),
      eventId,
      eventType: "refund.created",
      eventCreatedAt,
      subscriptionId,
      customerId: stringOrNull(row.provider_customer_id),
      periodStart: stringOrNull(row.current_period_start),
      periodEnd: stringOrNull(row.current_period_end),
    });
    logWebhook("info", { event: "refund_canceled_string_subscription_expired", eventId });
    return { status: "expired" };
  }
  logWebhook("warn", { event: "refund_string_subscription_not_expired", eventId });
  return { status: "ignored" };
}
