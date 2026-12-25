import { NextResponse, type NextRequest } from "next/server";
import {
  generateSignature,
  parseWebhookEvent,
  type NormalizedSubscriptionEntity,
  type SubscriptionEntity,
  type WebhookEventType,
} from "@creem_io/webhook-types";
import { getServiceClient } from "@/lib/supabase/service";
import { PRODUCTS } from "@/lib/creem";
import {
  getCheckoutItemType,
  handleTemplateCheckoutCompleted,
  handleTemplateRevocation,
  expireSubscriptionForDispute,
  handleStringSubscriptionRefund,
  extractSubscriptionRef,
  type WebhookServiceLike,
  type SubscriptionEventServiceLike,
} from "@/lib/creem-template-webhook";

const SUBSCRIPTION_EVENTS = new Set<WebhookEventType>([
  "subscription.active",
  "subscription.trialing",
  "subscription.canceled",
  "subscription.paid",
  "subscription.expired",
  "subscription.unpaid",
  "subscription.update",
  "subscription.past_due",
  "subscription.paused",
  "subscription.scheduled_cancel",
]);

export function mapSubscriptionStatus(
  eventType: WebhookEventType,
  status: NormalizedSubscriptionEntity["status"],
) {
  if (eventType === "refund.created") return "expired";
  if (eventType === "subscription.scheduled_cancel") return "canceled";
  return status;
}

export function toIsoDate(value: unknown, futureLimitMs = 86_400_000): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(date.getTime())) return null;
  if (date.getTime() < Date.UTC(2020, 0, 1) || date.getTime() > Date.now() + futureLimitMs) {
    return null;
  }
  return date.toISOString();
}

const SUBSCRIPTION_PERIOD_FUTURE_LIMIT_MS = 10 * 365 * 86_400_000;

async function applySubscriptionEvent(
  eventType: WebhookEventType,
  eventId: string,
  eventCreatedAt: string,
  subscription: SubscriptionEntity,
) {
  const productId = typeof subscription.product === "string" ? subscription.product : subscription.product.id;
  if (productId !== PRODUCTS.PRO_MONTHLY) {
    return;
  }

  const service = getServiceClient();
  const referenceId = subscription.metadata?.referenceId;
  let userId = referenceId == null ? null : String(referenceId);
  if (!userId) {
    const { data: existing } = await service
      .from("subscriptions")
      .select("user_id")
      .eq("provider_subscription_id", subscription.id)
      .maybeSingle();
    userId = existing?.user_id ?? null;
  }
  if (!userId) {
    const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
    const { data: profile } = await service
      .from("profiles")
      .select("id")
      .eq("creem_customer_id", customerId)
      .maybeSingle();
    userId = profile?.id ?? null;
  }
  if (!userId) throw new Error("Subscription event missing user ownership");

  const { error } = await service.rpc("apply_creem_subscription_event", {
    p_user_id: userId,
    p_event_id: eventId,
    p_event_type: eventType,
    p_event_created_at: eventCreatedAt,
    p_subscription_id: subscription.id,
    p_customer_id: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    p_status: mapSubscriptionStatus(eventType, subscription.status),
    p_period_start: toIsoDate(subscription.current_period_start_date, SUBSCRIPTION_PERIOD_FUTURE_LIMIT_MS),
    p_period_end: toIsoDate(subscription.current_period_end_date, SUBSCRIPTION_PERIOD_FUTURE_LIMIT_MS),
  });
  if (error) throw error;
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.CREEM_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  }

  try {
    const rawBody = await req.text();
    const signature = req.headers.get("creem-signature");
    if (!signature || (await generateSignature(rawBody, webhookSecret)) !== signature) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const event = parseWebhookEvent(rawBody);
    if (SUBSCRIPTION_EVENTS.has(event.eventType)) {
      const eventCreatedAtIso = toIsoDate(event.created_at);
      if (!eventCreatedAtIso) {
        return NextResponse.json({ error: "Invalid event timestamp" }, { status: 400 });
      }
      await applySubscriptionEvent(
        event.eventType,
        event.id,
        eventCreatedAtIso,
        event.object as NormalizedSubscriptionEntity,
      );
    } else if (event.eventType === "refund.created") {
      const eventCreatedAtIso = toIsoDate(event.created_at);
      if (!eventCreatedAtIso) {
        return NextResponse.json({ error: "Invalid event timestamp" }, { status: 400 });
      }
      const subscription = event.object.subscription;
      if (
        event.object.status === "succeeded" &&
        subscription &&
        typeof subscription !== "string" &&
        subscription.status === "canceled"
      ) {
        await applySubscriptionEvent(
          event.eventType,
          event.id,
          eventCreatedAtIso,
          subscription,
        );
      } else if (typeof subscription === "string" && subscription) {
        await handleStringSubscriptionRefund({
          service: getServiceClient() as unknown as SubscriptionEventServiceLike,
          eventId: event.id,
          eventCreatedAt: eventCreatedAtIso,
          subscriptionId: subscription,
          refundStatus: event.object.status,
        });
      } else if (!subscription) {
        await handleTemplateRevocation({
          service: getServiceClient() as unknown as WebhookServiceLike,
          eventId: event.id,
          eventType: event.eventType,
          eventCreatedAt: eventCreatedAtIso,
          object: event.object,
          reason: "refund",
        });
      }
    } else if (event.eventType === "dispute.created") {
      const eventCreatedAtIso = toIsoDate(event.created_at);
      if (!eventCreatedAtIso) {
        return NextResponse.json({ error: "Invalid event timestamp" }, { status: 400 });
      }
      const disputeSubscription = extractSubscriptionRef(event.object);
      if (disputeSubscription) {
        await expireSubscriptionForDispute({
          service: getServiceClient() as unknown as SubscriptionEventServiceLike,
          eventId: event.id,
          eventType: event.eventType,
          eventCreatedAt: eventCreatedAtIso,
          subscription: disputeSubscription,
          proProductId: PRODUCTS.PRO_MONTHLY,
        });
      } else {
        await handleTemplateRevocation({
          service: getServiceClient() as unknown as WebhookServiceLike,
          eventId: event.id,
          eventType: event.eventType,
          eventCreatedAt: eventCreatedAtIso,
          object: event.object,
          reason: "dispute",
        });
      }
    } else if (event.eventType === "checkout.completed") {
      const metadataItemType = getCheckoutItemType(event.object);
      if (metadataItemType === "template" || metadataItemType === "bundle") {
        const eventCreatedAtIso = toIsoDate(event.created_at);
        if (!eventCreatedAtIso) {
          return NextResponse.json({ error: "Invalid event timestamp" }, { status: 400 });
        }
        await handleTemplateCheckoutCompleted({
          service: getServiceClient() as unknown as WebhookServiceLike,
          event: { id: event.id, eventType: event.eventType },
          object: event.object,
          eventCreatedAt: eventCreatedAtIso,
        });
      } else {
        const requestId = event.object.request_id;
        if (requestId) {
          const { error } = await getServiceClient()
            .from("checkout_intents")
            .update({
              provider_checkout_id: event.object.id,
              checkout_url: event.object.checkout_url ?? null,
              status: "completed",
              completed_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", requestId);
          if (error) throw error;
        }
      }
    }

    return NextResponse.json({ message: "Webhook received" });
  } catch (error) {
    console.error(JSON.stringify({ event: "creem_webhook_failed", entryPoint: "creem_webhook" }));
    return NextResponse.json({ error: "Failed to process webhook" }, { status: 500 });
  }
}
