"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PaidTemplateCodeViewer } from "./PaidTemplateCodeViewer";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trackTemplateBeginCheckout, trackTemplatePurchaseOnce, type PurchaseAnalyticsStatus } from "@/lib/analytics";

export interface TemplateStatusPayload extends PurchaseAnalyticsStatus {
  authenticated: boolean;
  owned: boolean;
  access: string;
  proEligible?: boolean;
  standardPriceCents?: number;
  proPriceCents?: number;
  checkoutUrl?: string;
  orderId?: string;
  discountApplied?: boolean;
  priceCents?: number;
}

export interface PaidTemplateFiles {
  client: string;
  server?: string;
  module?: string;
  readme?: string;
}

interface PollOptions {
  maxAttempts?: number;
  intervalMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function pollForOwnership(
  fetchStatus: () => Promise<TemplateStatusPayload>,
  options: PollOptions = {},
): Promise<TemplateStatusPayload | null> {
  const maxAttempts = Math.min(5, Math.max(1, options.maxAttempts ?? 5));
  const intervalMs = options.intervalMs ?? 1500;
  const sleep = options.sleep ?? defaultSleep;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const current = await fetchStatus();
    if (current.owned === true) return current;
    if (attempt < maxAttempts - 1) await sleep(intervalMs);
  }
  return null;
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function PaidTemplateExperience({
  slug,
  templateName,
  previewCode,
  previewMedia,
  standardPriceCents,
  proPriceCents,
}: {
  slug: string;
  templateName: string;
  previewCode: string;
  previewMedia: React.ReactNode;
  standardPriceCents: number;
  proPriceCents: number;
}) {
  const [statusInfo, setStatusInfo] = useState<TemplateStatusPayload | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [files, setFiles] = useState<PaidTemplateFiles | null>(null);
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeRetryNonce, setCodeRetryNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const checkoutSuccess = new URLSearchParams(window.location.search).get("checkout") === "success";
    setStatusLoading(true);
    setStatusError(null);

    const fetchStatus = async (): Promise<TemplateStatusPayload> => {
      const response = await fetch(`/api/templates/${slug}/download?format=status`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Status request failed (${response.status})`);
      const payload = (await response.json()) as TemplateStatusPayload;
      if (!cancelled) {
        setStatusInfo(payload);
        setStatusLoading(false);
      }
      return payload;
    };

    pollForOwnership(fetchStatus, {
      maxAttempts: checkoutSuccess ? 5 : 1,
      intervalMs: 1500,
    })
      .catch(() => {
        if (!cancelled) {
          setStatusLoading(false);
          setStatusError("Could not verify purchase status. Please retry.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, retryNonce]);

  const isOwned = statusInfo?.owned === true;

  useEffect(() => {
    if (!isOwned) {
      setFiles(null);
      setCodeError(null);
      return;
    }
    let cancelled = false;
    setCodeLoading(true);
    setCodeError(null);
    fetch(`/api/templates/${slug}/download?format=json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Code request failed (${response.status})`);
        const data = (await response.json()) as { files?: PaidTemplateFiles };
        if (!data.files || typeof data.files.client !== "string") {
          throw new Error("Full client source is unavailable");
        }
        if (!cancelled) setFiles(data.files);
      })
      .catch(() => {
        if (!cancelled) setCodeError("Could not load the full source. Please retry.");
      })
      .finally(() => {
        if (!cancelled) setCodeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOwned, slug, codeRetryNonce]);

  const fullFiles = isOwned ? files : null;
  const proEligible = statusInfo?.proEligible === true && !isOwned;
  const standardCents = statusInfo?.standardPriceCents ?? standardPriceCents;
  const proCents = statusInfo?.proPriceCents ?? proPriceCents;
  const activePriceCents = proEligible ? proCents : standardCents;
  const isRevoked = statusInfo?.access === "access_revoked";
  const checkoutUrl = `/api/checkout?itemType=template&templateSlug=${encodeURIComponent(slug)}`;
  const zipUrl = `/api/templates/${slug}/download?format=zip`;

  useEffect(() => {
    trackTemplatePurchaseOnce({
      checkoutSuccess: new URLSearchParams(window.location.search).get("checkout") === "success",
      status: statusInfo,
      slug,
      activePriceCents,
    });
  }, [statusInfo, slug, activePriceCents]);

  return (
    <>
      <aside aria-label="Digital license and refund notice" className="glass-card rounded-xl border-cyan-accent/25 px-4 py-3 text-xs leading-6 text-text-muted">
        <strong className="text-text">Digital License &amp; Refund Notice</strong>: You are purchasing a one-time digital license to download and use the listed Roblox Luau/GUI template files under Section 3 of our{" "}
        <Link href="/terms" className="text-cyan-accent underline">Terms of Service</Link>{" "}
        (not a transfer of copyright ownership). Because digital source files are delivered immediately, paid template and bundle sales are final and non-refundable (Pro 14-day guarantee does not apply), except for verified defective files or where required by law. A full refund or chargeback revokes your license to the refunded template(s) immediately.
      </aside>
    <section aria-labelledby="paid-template-access-heading" className="glass-card rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="paid-template-access-heading" className="font-display text-2xl font-semibold text-text">
            {isOwned ? "Full template source" : "Get the full Luau template"}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {isOwned
              ? "One-time purchase verified for this account. All source files and ZIP download are unlocked."
              : "One-time purchase. Anomaly detection and scoring stay in your game scripts."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isOwned ? (
            <>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-semibold text-emerald-400">Owned</span>
              <a href={zipUrl} className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>Download ZIP</a>
            </>
          ) : (
            <>
              {proEligible && (
                <span className="text-sm text-text-muted">
                  <span className="line-through">{formatUsd(standardCents)}</span>{" "}
                  <strong className="text-cyan-accent">{formatUsd(proCents)}</strong> Pro price
                </span>
              )}
              <a
                href={checkoutUrl}
                onClick={() => trackTemplateBeginCheckout(slug, activePriceCents, proEligible)}
                className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary rounded-xl")}
              >
                {isRevoked ? `Restore purchase · ${formatUsd(activePriceCents)}` : `Buy Template · ${formatUsd(activePriceCents)}`}
              </a>
            </>
          )}
        </div>
      </div>

      {statusLoading && <p role="status" className="mt-4 text-sm text-text-muted">Checking purchase status…</p>}
      {!statusLoading && statusInfo?.access === "unauthenticated" && !isOwned && (
        <p className="mt-4 text-xs text-text-muted">Log in at checkout to link this one-time purchase to your account.</p>
      )}
      {isRevoked && !isOwned && (
        <p className="mt-4 text-sm text-amber-300">This purchase was revoked and is not active. Repurchase to restore access.</p>
      )}
      {statusError && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
          <span>{statusError}</span>
          <button type="button" onClick={() => setRetryNonce((n) => n + 1)} className="rounded-lg bg-surface-raised px-3 py-1.5 font-medium text-text">
            Retry status
          </button>
        </div>
      )}
      {!statusLoading && statusInfo && !isOwned && statusInfo.authenticated && (
        <p className="mt-3 text-xs text-text-muted">
          If you just completed checkout, we check confirmed ownership only. You can also{" "}
          <button type="button" onClick={() => setRetryNonce((n) => n + 1)} className="underline">Refresh purchase status</button>.
        </p>
      )}

      <div className="mt-6">
        {isOwned && codeLoading && <p role="status" className="mb-3 text-sm text-text-muted">Loading full source…</p>}
        {isOwned && codeError && (
          <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-sm text-red-200">
            <span>{codeError}</span>
            <button type="button" onClick={() => setCodeRetryNonce((n) => n + 1)} className="rounded-lg bg-surface-raised px-3 py-1.5 text-text">
              Retry full code
            </button>
          </div>
        )}
        <PaidTemplateCodeViewer
          templateName={templateName}
          previewComponent={previewMedia}
          clientCode={fullFiles ? fullFiles.client : previewCode}
          serverCode={fullFiles ? fullFiles.server : undefined}
          moduleCode={fullFiles ? fullFiles.module : undefined}
          previewOnly={!isOwned}
        />
        {isOwned && fullFiles?.readme && (
          <details className="mt-4 rounded-xl bg-surface-raised p-4 text-sm text-text-muted">
            <summary className="cursor-pointer font-medium text-text">README.txt</summary>
            <pre className="mt-3 overflow-auto whitespace-pre-wrap">{fullFiles.readme}</pre>
          </details>
        )}
      </div>
    </section>
    </>
  );
}
