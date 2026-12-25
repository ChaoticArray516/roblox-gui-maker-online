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
    amountPaid = (orderObj?.amount_paid ?? txObj?.amount_paid) as number;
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
