import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceClient } from "@/lib/supabase/service";
import { isSupabaseConfigured } from "@/lib/env";
import { createCheckoutSession, PRODUCTS } from "@/lib/creem";
import { resolvePaidProduct } from "@/lib/paid-template-catalog";
import { isActivePro, getOwnedPaidTemplateSlugs } from "@/lib/template-entitlements";
import {
  parseCheckoutSearchParams,
  hasPaidOwnershipConflict,
  buildPaidCheckoutMetadata,
  buildPaidSuccessPath,
} from "@/lib/paid-checkout";

/**
 * GET /api/checkout?productId=... (Pro 订阅)
 * GET /api/checkout?itemType=template&templateSlug=... | itemType=bundle&bundleSlug=...
 */
export async function GET(req: NextRequest) {
  const parsed = parseCheckoutSearchParams(req.nextUrl.searchParams);
  if (parsed.type === "error") {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  if (parsed.type === "legacy_template_disabled" && req.nextUrl.searchParams.has("templateSlug")) {
    return NextResponse.json(
      { error: "Unknown productId. Template purchases are no longer available." },
      { status: 503 },
    );
  }

  const productId = parsed.type === "subscription" ? parsed.productId : null;
  if (productId !== null) {
    const knownProduct =
      PRODUCTS.PRO_MONTHLY.length > 0 && productId === PRODUCTS.PRO_MONTHLY;
    if (!knownProduct) {
      return NextResponse.json(
        { error: "Unknown productId. Creem products not configured yet." },
        { status: 503 },
      );
    }
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured" },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const loginUrl = new URL("/auth/login", req.url);
    const next = `${req.nextUrl.pathname}${req.nextUrl.search}`;
    loginUrl.searchParams.set("next", next);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const service = getServiceClient();
    const now = new Date();

    if (parsed.type === "paid") {
      const { itemType, templateSlug, bundleSlug } = parsed;
      const baseResolved = resolvePaidProduct({
        kind: itemType,
        templateSlug,
        bundleSlug,
        isPro: false,
      });
      if (!baseResolved) {
        return NextResponse.json({ error: "Unknown paid item" }, { status: 404 });
      }

      const ownedSlugs = await getOwnedPaidTemplateSlugs(user.id);
      if (hasPaidOwnershipConflict({ itemType, slugs: baseResolved.templateSlugs }, ownedSlugs)) {
        if (itemType === "bundle") {
          return NextResponse.json(
            {
              error: "BUNDLE_PARTIALLY_OWNED: You already own one or more templates in this bundle. Purchase the remaining templates individually.",
              code: "BUNDLE_PARTIALLY_OWNED",
            },
            { status: 409 },
          );
        }
        return NextResponse.json(
          { error: "Template already owned", code: "TEMPLATE_ALREADY_OWNED" },
          { status: 409 },
        );
      }

      const isPro = await isActivePro(user.id);
      const resolved = resolvePaidProduct({ kind: itemType, templateSlug, bundleSlug, isPro });
      if (!resolved) {
        return NextResponse.json({ error: "Unknown paid item" }, { status: 404 });
      }
      const resolvedProductId = process.env[resolved.envKey];
      if (!resolvedProductId) {
        return NextResponse.json(
          { error: "Creem product for this item is not configured" },
          { status: 503 },
        );
      }

      const { data: existingIntent, error: intentError } = await service
        .from("checkout_intents")
        .select("id, expires_at, checkout_url")
        .eq("user_id", user.id)
        .eq("kind", itemType)
        .eq("product_ref", resolved.productRef)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (intentError) throw intentError;

      let intentId = existingIntent?.id as string | undefined;
      if (existingIntent?.expires_at && new Date(existingIntent.expires_at) <= now) {
        await service
          .from("checkout_intents")
          .update({ status: "expired", updated_at: now.toISOString() })
          .eq("id", existingIntent.id);
        intentId = undefined;
      }
      if (intentId && existingIntent?.checkout_url) {
        return NextResponse.redirect(existingIntent.checkout_url);
      }
      if (intentId) {
        return NextResponse.json(
          { error: "CHECKOUT_IN_PROGRESS: A checkout session is already being created.", code: "CHECKOUT_IN_PROGRESS" },
          { status: 409 },
        );
      }
      if (!intentId) {
        const { data: newIntent, error: newIntentError } = await service
          .from("checkout_intents")
          .insert({
            user_id: user.id,
            kind: itemType,
            product_ref: resolved.productRef,
            expires_at: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
          })
          .select("id")
          .single();
        if (newIntentError) {
          if ((newIntentError as { code?: string }).code === "23505") {
            return NextResponse.json(
              { error: "CHECKOUT_IN_PROGRESS: A checkout session is already being created.", code: "CHECKOUT_IN_PROGRESS" },
              { status: 409 },
            );
          }
          throw newIntentError;
        }
        intentId = newIntent.id as string;
      }

      let checkout;
      try {
        checkout = await createCheckoutSession({
          productId: resolvedProductId,
          userId: user.id,
          email: user.email ?? "",
          requestId: intentId,
          successUrl: new URL(
            buildPaidSuccessPath({ itemType, templateSlug, bundleSlug }),
            req.url,
          ).toString(),
          metadata: buildPaidCheckoutMetadata({
            userId: user.id,
            itemType,
            templateSlug,
            bundleSlug,
            isPro,
            productRef: resolved.productRef,
          }),
        });
      } catch (createError) {
        await service
          .from("checkout_intents")
          .update({ status: "failed", updated_at: new Date().toISOString() })
          .eq("id", intentId);
        throw createError;
      }
      const checkoutUrl = (checkout as { checkoutUrl?: string }).checkoutUrl ?? null;
      if (!checkoutUrl) {
        return NextResponse.json(
          { error: "No checkout URL returned by Creem" },
          { status: 502 },
        );
      }
      const { error: checkoutIntentError } = await service
        .from("checkout_intents")
        .update({
          provider_checkout_id: (checkout as { id?: string }).id ?? null,
          checkout_url: checkoutUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", intentId);
      if (checkoutIntentError) throw checkoutIntentError;
      return NextResponse.redirect(checkoutUrl);
    }

    if (!productId) {
      return NextResponse.json({ error: "Missing productId" }, { status: 400 });
    }
    const { data: activeSubscriptions, error: activeError } = await service
      .from("subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .or(`and(status.in.(active,trialing),or(current_period_end.is.null,current_period_end.gt.${now.toISOString()})),and(status.eq.canceled,current_period_end.gt.${now.toISOString()})`)
      .limit(1);
    if (activeError) throw activeError;
    if (activeSubscriptions && activeSubscriptions.length > 0) {
      return NextResponse.json(
        { error: "An active Pro subscription already exists" },
        { status: 409 },
      );
    }

    const { data: existingIntent, error: intentError } = await service
      .from("checkout_intents")
      .select("id, expires_at, checkout_url")
      .eq("user_id", user.id)
      .eq("kind", "subscription")
      .eq("product_ref", PRODUCTS.PRO_MONTHLY)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (intentError) throw intentError;

    let intentId = existingIntent?.id as string | undefined;
    if (existingIntent?.expires_at && new Date(existingIntent.expires_at) <= now) {
      await service
        .from("checkout_intents")
        .update({ status: "expired", updated_at: now.toISOString() })
        .eq("id", existingIntent.id);
      intentId = undefined;
    }
    if (intentId && existingIntent?.checkout_url) {
      return NextResponse.redirect(existingIntent.checkout_url);
    }
    if (intentId) {
      return NextResponse.json(
        { error: "CHECKOUT_IN_PROGRESS: A checkout session is already being created.", code: "CHECKOUT_IN_PROGRESS" },
        { status: 409 },
      );
    }
    if (!intentId) {
      const { data: newIntent, error: newIntentError } = await service
        .from("checkout_intents")
        .insert({
          user_id: user.id,
          kind: "subscription",
          product_ref: PRODUCTS.PRO_MONTHLY,
          expires_at: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
        })
        .select("id")
        .single();
      if (newIntentError) {
        if ((newIntentError as { code?: string }).code === "23505") {
          return NextResponse.json(
            { error: "CHECKOUT_IN_PROGRESS: A checkout session is already being created.", code: "CHECKOUT_IN_PROGRESS" },
            { status: 409 },
          );
        }
        throw newIntentError;
      }
      intentId = newIntent.id as string;
    }

    let checkout;
    try {
      checkout = await createCheckoutSession({
        productId,
        userId: user.id,
        email: user.email ?? "",
        requestId: intentId,
        successUrl: new URL("/dashboard?checkout=success", req.url).toString(),
      });
    } catch (createError) {
      await service
        .from("checkout_intents")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("id", intentId);
      throw createError;
    }
    const checkoutUrl =
      (checkout as { checkoutUrl?: string }).checkoutUrl ?? null;
    if (!checkoutUrl) {
      return NextResponse.json(
        { error: "No checkout URL returned by Creem" },
        { status: 502 },
      );
    }
    const { error: checkoutIntentError } = await service
      .from("checkout_intents")
      .update({
        provider_checkout_id: (checkout as { id?: string }).id ?? null,
        checkout_url: checkoutUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("id", intentId);
    if (checkoutIntentError) throw checkoutIntentError;
    return NextResponse.redirect(checkoutUrl);
  } catch (err) {
    console.error("[/api/checkout] createCheckoutSession failed:", err instanceof Error ? err.name : "Error");
    return NextResponse.json(
      { error: "Checkout failed. Is CREEM_API_KEY configured?" },
      { status: 503 },
    );
  }
}
