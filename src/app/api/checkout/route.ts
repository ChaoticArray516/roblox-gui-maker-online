import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceClient } from "@/lib/supabase/service";
import { isSupabaseConfigured } from "@/lib/env";
import { createCheckoutSession, PRODUCTS } from "@/lib/creem";

/**
 * SOP-3H-05: Pro 订阅 checkout
 *
 * GET /api/checkout?productId=prod_xxx
 * 1. 仅接受 PRO_MONTHLY；templateSlug 属于已停用的一次性模板购买，直接返回 503
 * 2. 未登录 → 302 /auth/login?next=/api/checkout?productId=…；
 *    登录成功后整页跳回本路由重新进入，复用未完成的 checkout intent 与 URL
 * 3. 调 createCheckoutSession（metadata.referenceId = userId + 稳定 requestId）
 * 4. 302 到 Creem 结账页
 *
 * 凭据未配置（CREEM_API_KEY 缺失）→ 503 提示支付未启用。
 */
export async function GET(req: NextRequest) {
  const productId = req.nextUrl.searchParams.get("productId");
  if (!productId) {
    return NextResponse.json(
      { error: "Missing productId" },
      { status: 400 },
    );
  }
  if (req.nextUrl.searchParams.has("templateSlug")) {
    return NextResponse.json(
      { error: "Unknown productId. Template purchases are no longer available." },
      { status: 503 },
    );
  }

  // 仅 Pro 月付可创建 checkout；空配置与历史模板产品 ID 一律拒绝
  const knownProduct =
    PRODUCTS.PRO_MONTHLY.length > 0 && productId === PRODUCTS.PRO_MONTHLY;
  if (!knownProduct) {
    return NextResponse.json(
      { error: "Unknown productId. Creem products not configured yet." },
      { status: 503 },
    );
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
    const next = `/api/checkout?productId=${productId}`;
    loginUrl.searchParams.set("next", next);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const service = getServiceClient();
    const now = new Date();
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
      if (newIntentError) throw newIntentError;
      intentId = newIntent.id as string;
    }

    const checkout = await createCheckoutSession({
      productId,
      userId: user.id,
      email: user.email ?? "",
      requestId: intentId,
      successUrl: new URL("/dashboard?checkout=success", req.url).toString(),
    });
    const checkoutUrl =
      // CheckoutEntity.checkoutUrl（creem SDK 实测字段）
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
    console.error("[/api/checkout] createCheckoutSession failed:", err);
    return NextResponse.json(
      { error: "Checkout failed. Is CREEM_API_KEY configured?" },
      { status: 503 },
    );
  }
}
