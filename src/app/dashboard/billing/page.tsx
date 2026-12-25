"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getProPeriodLabel, PRO_PLAN } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

interface BillingData {
  plan: "Free" | "Pro";
  creditsRemaining: number | null;
  status: string | null;
  currentPeriodEnd: string | null;
}

export default function DashboardBillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        const { data: profile } = await supabase
          .from("profiles")
          .select("plan, credits_remaining")
          .eq("id", user.id)
          .single();
        const { data: sub } = await supabase
          .from("subscriptions")
          .select("status, current_period_end")
          .eq("user_id", user.id)
          .eq("provider", "creem")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        setData({
          plan: (profile?.plan as "Free" | "Pro") ?? "Free",
          creditsRemaining: profile?.credits_remaining ?? null,
          status: sub?.status ?? null,
          currentPeriodEnd: sub?.current_period_end ?? null,
        });
      } catch {
        setData(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <p className="text-text-muted">Loading…</p>;
  if (!data) return <p className="text-text-muted">Could not load billing.</p>;

  const isPro = data.plan === "Pro";

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-text">
          Billing
        </h1>
        <p className="text-text-muted">Manage your subscription.</p>
      </header>

      <div className="glass-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
              Current plan
            </h2>
            <div className="mt-2 flex items-center gap-2.5">
              <p className="font-display text-2xl font-semibold text-text">
                {data.plan}
              </p>
              <span className="badge-free-cyan rounded-full px-2.5 py-0.5 text-xs font-medium">
                {data.plan}
              </span>
            </div>
            {isPro && data.currentPeriodEnd && (
              <p className="mt-1 text-xs text-text-muted">
                {getProPeriodLabel(
                  data.status,
                  new Date(data.currentPeriodEnd).toLocaleDateString(),
                )}
              </p>
            )}
            {!isPro && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-text-muted">
                  {data.creditsRemaining === null
                    ? "Free plan — 50 AI credits / month"
                    : `Free plan — ${data.creditsRemaining} AI credits remaining this month`}
                </p>
                {data.creditsRemaining !== null && (
                  <div
                    role="progressbar"
                    aria-label="AI credits remaining this month"
                    aria-valuemin={0}
                    aria-valuemax={50}
                    aria-valuenow={Math.max(0, Math.min(50, data.creditsRemaining))}
                    className="h-2 w-full max-w-sm overflow-hidden rounded-full bg-white/10"
                  >
                    <div
                      className="progress-fill-brand h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, Math.round((data.creditsRemaining / 50) * 100)))}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
          {isPro ? (
            <a
              href="/api/portal"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "rounded-xl border-glass-border bg-surface-raised hover:border-brand-400/50",
              )}
            >
              Manage subscription
            </a>
          ) : (
            <Link
              href="/pricing"
              className={cn(buttonVariants(), "btn-glow-primary rounded-xl")}
            >
              View Pro plans on our pricing page
            </Link>
          )}
        </div>
      </div>

      {!isPro && (
        <div className="glass-card-glow rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-text">
                Pro — $9.99/month
              </h2>
              <ul className="mt-3 flex flex-col gap-1 text-sm text-text-muted">
                {PRO_PLAN.features.map((feature) => (
                  <li key={feature}>• {feature}</li>
                ))}
              </ul>
            </div>
            <Link
              href="/pricing"
              className={cn(buttonVariants(), "btn-glow-primary rounded-xl")}
            >
              Upgrade to Pro
            </Link>
          </div>
          <p className="mt-6 border-t border-glass-border pt-4 text-xs text-text-muted">
            All 13 templates are free to open, edit, and export as Luau.
          </p>
        </div>
      )}
    </div>
  );
}
