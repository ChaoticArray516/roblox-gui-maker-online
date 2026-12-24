import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceClient } from "@/lib/supabase/service";
import { getCustomerPortalLink } from "@/lib/creem";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError) {
      return NextResponse.json({ error: "Authentication service unavailable" }, { status: 503 });
    }
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const service = getServiceClient();
    const { data: subscriptions, error: subscriptionError } = await service
      .from("subscriptions")
      .select("provider_customer_id, current_period_end, updated_at")
      .eq("user_id", user.id)
      .eq("provider", "creem")
      .not("provider_customer_id", "is", null)
      .order("current_period_end", { ascending: false, nullsFirst: false })
      .order("updated_at", { ascending: false })
      .limit(1);
    if (subscriptionError) {
      console.error("[/api/portal] subscription lookup failed:", subscriptionError.message);
      return NextResponse.json({ error: "Could not load billing account" }, { status: 503 });
    }

    let customerId = subscriptions?.[0]?.provider_customer_id as string | undefined;
    if (!customerId) {
      const { data: profile, error: profileError } = await service
        .from("profiles")
        .select("creem_customer_id")
        .eq("id", user.id)
        .single();
      if (profileError) {
        console.error("[/api/portal] profile lookup failed:", profileError.message);
        return NextResponse.json({ error: "Could not load billing account" }, { status: 503 });
      }
      customerId = profile?.creem_customer_id ?? undefined;
    }
    if (!customerId) {
      return NextResponse.json({ error: "No billing account found" }, { status: 404 });
    }

    const portal = await getCustomerPortalLink(customerId);
    const portalUrl = (portal as { customerPortalLink?: string }).customerPortalLink;
    if (!portalUrl) {
      return NextResponse.json({ error: "No portal URL returned by Creem" }, { status: 502 });
    }
    return NextResponse.redirect(portalUrl, 302);
  } catch (error) {
    console.error("[/api/portal] failed:", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ error: "Could not open billing portal" }, { status: 503 });
  }
}
