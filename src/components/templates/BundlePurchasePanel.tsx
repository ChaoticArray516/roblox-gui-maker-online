"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TemplateStatusPayload } from "./PaidTemplateExperience";
import { trackBundleBeginCheckout, trackBundlePurchaseOnce } from "@/lib/analytics";

interface PollOptions {
  maxAttempts?: number;
  intervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onUpdate?: (statuses: TemplateStatusPayload[]) => void;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface EntitlementsResponse {
  authenticated: boolean;
  proEligible: boolean;
  items: Record<string, TemplateStatusPayload>;
}

type BatchFetcher = (url: string, init?: RequestInit) => Promise<Response>;

export async function fetchBundleEntitlements(
  templateSlugs: readonly string[],
  fetchImpl: BatchFetcher = (url, init) => fetch(url, init),
): Promise<TemplateStatusPayload[]> {
  const query = templateSlugs.map((slug) => encodeURIComponent(slug)).join(",");
  const response = await fetchImpl(`/api/templates/entitlements?slugs=${query}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Entitlements request failed (${response.status})`);
  const data = (await response.json()) as EntitlementsResponse;
  return templateSlugs.map((slug) => {
    const item = data.items?.[slug];
    if (item) return { ...item, proEligible: item.proEligible ?? data.proEligible };
    return { authenticated: data.authenticated, owned: false, access: "purchase_required", proEligible: data.proEligible };
  });
}

export function getBundleOfferState(
  statuses: readonly TemplateStatusPayload[],
  templateSlugs: readonly string[],
  options: { loading: boolean; error: string | null } = { loading: false, error: null },
) {
  const remainingSlugs = templateSlugs.filter((_, index) => statuses[index]?.owned !== true);
  const ownedCount = templateSlugs.length - remainingSlugs.length;
  const allOwned = templateSlugs.length > 0 && ownedCount === templateSlugs.length;
  return { ownedCount, allOwned, remainingSlugs, canBuyBundle: !options.loading && !options.error && ownedCount === 0 };
}

export async function pollBundleStatuses(
  fetchBatch: () => Promise<TemplateStatusPayload[]>,
  options: PollOptions = {},
): Promise<TemplateStatusPayload[]> {
  const maxAttempts = Math.min(5, Math.max(1, options.maxAttempts ?? 5));
  const intervalMs = options.intervalMs ?? 1500;
  const sleep = options.sleep ?? defaultSleep;
  let last: TemplateStatusPayload[] = [];
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    last = await fetchBatch();
    options.onUpdate?.(last);
    if (last.length > 0 && last.every((item) => item.owned === true)) return last;
    if (attempt < maxAttempts - 1) await sleep(intervalMs);
  }
  return last;
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export default function BundlePurchasePanel({
  bundleSlug,
  templateSlugs,
  standardPriceCents,
  proPriceCents,
}: {
  bundleSlug: string;
  templateSlugs: readonly string[];
  standardPriceCents: number;
  proPriceCents: number;
}) {
  const [statuses, setStatuses] = useState<TemplateStatusPayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const fetchBatch = () => fetchBundleEntitlements(templateSlugs);

    const checkoutSuccess = new URLSearchParams(window.location.search).get("checkout") === "success";
    pollBundleStatuses(fetchBatch, {
      maxAttempts: checkoutSuccess ? 5 : 1,
      intervalMs: 1500,
      onUpdate: (batch) => {
        if (!cancelled) setStatuses(batch);
      },
    })
      .then((batch) => {
        if (!cancelled) {
          setStatuses(batch);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setError("Could not verify bundle purchase status. Please retry.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bundleSlug, templateSlugs, retryNonce]);

  const offer = getBundleOfferState(statuses, templateSlugs, { loading, error });
  const { ownedCount, allOwned, remainingSlugs, canBuyBundle } = offer;
  const proEligible = canBuyBundle && !allOwned && statuses.some((item) => item.proEligible === true);
  const activePriceCents = proEligible ? proPriceCents : standardPriceCents;
  const activePrice = activePriceCents / 100;
  const activePriceLabel = formatUsd(activePriceCents);
  const checkoutUrl = `/api/checkout?itemType=bundle&bundleSlug=${bundleSlug}`;

  useEffect(() => {
    trackBundlePurchaseOnce({
      checkoutSuccess: new URLSearchParams(window.location.search).get("checkout") === "success",
      statuses,
      bundleSlug,
      templateSlugs,
      standardPriceCents,
      proPriceCents,
    });
  }, [statuses, bundleSlug, templateSlugs, standardPriceCents, proPriceCents]);

  return (
    <>
      <aside aria-label="Digital license and refund notice" className="glass-card rounded-xl border-cyan-accent/25 px-4 py-3 text-xs leading-6 text-text-muted">
        <strong className="text-text">Digital License &amp; Refund Notice</strong>: You are purchasing a one-time digital license to download and use the listed Roblox Luau/GUI template files under Section 3 of our{" "}
        <Link href="/terms" className="text-cyan-accent underline">Terms of Service</Link>{" "}
        (not a transfer of copyright ownership). Because digital source files are delivered immediately, paid template and bundle sales are final and non-refundable (Pro 14-day guarantee does not apply), except for verified defective files or where required by law. A full refund or chargeback revokes your license to the refunded template(s) immediately.
      </aside>
    <section aria-labelledby="bundle-access-heading" className="glass-card rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="bundle-access-heading" className="font-display text-2xl font-semibold text-text">
            {allOwned ? "Your bundle is unlocked" : "Get the complete bundle"}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            One-time purchase. Preview every template free first; Pro members get a 30% discount, not free access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {allOwned ? (
            <span className="rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-semibold text-emerald-400">Owned</span>
          ) : canBuyBundle ? (
            <>
              {proEligible && (
                <span className="text-sm text-text-muted">
                  <span className="line-through">{formatUsd(standardPriceCents)}</span>{" "}
                  <strong className="text-cyan-accent">{formatUsd(proPriceCents)}</strong> Pro price
                </span>
              )}
              <a
                href={checkoutUrl}
                onClick={() => { if (offer.ownedCount === 0) trackBundleBeginCheckout(bundleSlug, activePrice, proEligible); }}
                className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary rounded-xl")}
              >
                {`Buy Bundle · ${activePriceLabel}`}
              </a>
            </>
          ) : ownedCount > 0 ? (
            <div className="flex max-w-md flex-col gap-2 text-sm text-text">
              <p>已拥有{ownedCount}/{templateSlugs.length}，请逐款购买剩余模板避免重复收费</p>
              <ul className="flex flex-wrap gap-2">
                {remainingSlugs.map((slug) => (
                  <li key={slug}>
                    <Link href={`/templates/${slug}`} className="rounded-lg bg-surface-raised px-3 py-1.5 text-cyan-accent underline">
                      购买 {slug}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-text-muted">{error ? "Ownership status unavailable" : "Checking template ownership…"}</p>
          )}
        </div>
      </div>

      {loading && <p role="status" className="mt-4 text-sm text-text-muted">Checking purchase status…</p>}
      {!loading && statuses.length > 0 && !allOwned && (
        <p className="mt-4 text-sm text-text-muted">{ownedCount}/{templateSlugs.length} owned</p>
      )}
      {proEligible && <p className="mt-2 text-xs text-cyan-accent">Pro discount applied: {formatUsd(proPriceCents)} at checkout.</p>}
      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          <span>{error}</span>
          <button type="button" onClick={() => setRetryNonce((n) => n + 1)} className="rounded-lg bg-surface-raised px-3 py-1.5 font-medium text-text">
            Retry status
          </button>
        </div>
      )}
      {!statuses.length && !loading && !error && !allOwned && (
        <p className="mt-4 text-sm text-text-muted">{ownedCount}/{templateSlugs.length} owned</p>
      )}

      {allOwned && (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templateSlugs.map((slug) => (
            <li key={slug} className="flex items-center justify-between gap-3 rounded-xl bg-surface-raised p-3 text-sm">
              <a href={`/templates/${slug}`} className="font-medium text-text hover:underline">{slug}</a>
              <a href={`/api/templates/${slug}/download?format=zip`} className="text-cyan-accent hover:underline">Download ZIP</a>
            </li>
          ))}
        </ul>
      )}
    </section>
    </>
  );
}
