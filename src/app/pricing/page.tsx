import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PRICING_PLANS } from "@/lib/constants";
import { PRICING_FAQ } from "@/lib/pricing-faq";
import { SUPPORT_EMAIL } from "@/lib/site-config";
import { PricingJsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";
import { PRODUCTS } from "@/lib/creem";
import { CheckoutButton } from "@/components/pricing/CheckoutButton";

const OG = OG_PAGES["/pricing"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/pricing" },
  ...buildPageOpenGraph({ url: "/pricing", ...OG }), // SOP-3W-02
};

// Feature comparison rows — Free vs Pro
const COMPARISON_ROWS: { label: string; free: string; pro: string }[] = [
  { label: "Drag-and-drop editor", free: "Yes", pro: "Yes" },
  { label: "AI generation credits", free: "50 / month", pro: "Unlimited" },
  { label: "Luau code export", free: "Yes", pro: "Yes" },
  { label: "Free templates (13 included)", free: "Yes", pro: "Yes" },
  { label: "Figma → Roblox import", free: "Planned", pro: "Planned" },
  { label: "Studio plugin", free: "Coming soon", pro: "Coming soon" },
  { label: "Support", free: "Community", pro: "Priority email" },
];

export default function PricingPage() {
  return (
    <>
      <head>
        <PricingJsonLd />
      </head>
      <main className="bg-ambient-mesh flex-1">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-6 py-20">
      <header className="space-y-4 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
          Roblox GUI Maker Pricing — Free & Pro Plans
        </h1>
        <p className="text-text-muted">
          Start free, upgrade when your project takes off.
        </p>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        {PRICING_PLANS.map((plan) => (
          <article
            key={plan.id}
            className={cn(
              "relative flex flex-col gap-4 rounded-2xl p-8",
              plan.highlighted ? "glass-card-glow" : "glass-card",
            )}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full border border-glass-border bg-bg/60 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                {plan.highlighted ? "Pro Tier" : "Free Tier"}
              </span>
              {plan.highlighted && (
                <span className="rounded-full bg-gradient-to-r from-brand-500 to-cyan-accent px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                  Most Popular
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-semibold text-text">{plan.name}</h2>
            <p className="text-3xl font-semibold text-text">
              ${plan.priceUSD}
              <span className="text-sm font-normal text-text-muted">/month</span>
            </p>
            <ul className="flex flex-1 flex-col gap-2 text-sm text-text-muted">
              {plan.features.map((feature) => (
                <li key={feature}>• {feature}</li>
              ))}
            </ul>
            {plan.id === "pro" && PRODUCTS.PRO_MONTHLY ? (
              <CheckoutButton
                href={`/api/checkout?productId=${PRODUCTS.PRO_MONTHLY}`}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "btn-glow-cyan-brand rounded-xl",
                )}
              >
                {plan.ctaLabel}
              </CheckoutButton>
            ) : plan.id === "pro" ? (
              // CREEM_PRODUCT_PRO_MONTHLY 未配置时提供人工咨询，不渲染必 503 的 checkout 链接
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=Roblox%20GUI%20Maker%20Pro%20inquiry`}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "btn-glow-cyan-brand rounded-xl",
                )}
              >
                Contact support about Pro
              </a>
            ) : (
              <Link
                href={plan.ctaHref}
                className={cn(
                  buttonVariants({ size: "lg", variant: "outline" }),
                  "glass-card rounded-xl hover:border-cyan-accent/50",
                )}
              >
                {plan.ctaLabel}
              </Link>
            )}
          </article>
        ))}
      </div>

      {/* Feature comparison table */}
      <section>
        <h2 className="text-center font-display text-2xl font-semibold tracking-tight text-text">
          Compare plans
        </h2>
        <div className="glass-card mt-6 overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-raised text-text">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Feature
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Free
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Pro
                </th>
              </tr>
            </thead>
            <tbody className="text-text-muted">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label} className="border-t border-glass-border">
                  <th scope="row" className="px-4 py-3 font-normal text-text">
                    {row.label}
                  </th>
                  <td className="px-4 py-3">{row.free}</td>
                  <td className="px-4 py-3 text-cyan-accent">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-text-muted">
          Figma → Roblox import and the Studio plugin are not available yet and
          are not included in the current Pro plan.
        </p>
      </section>

      {/* Pricing FAQ — native <details> accordion */}
      <section>
        <h2 className="text-center font-display text-2xl font-semibold tracking-tight text-text">
          Pricing questions
        </h2>
        <div className="mx-auto mt-6 flex max-w-2xl flex-col gap-3">
          {PRICING_FAQ.map((item) => (
            <details
              key={item.q}
              className="glass-card rounded-xl p-4"
            >
              <summary className="cursor-pointer font-medium text-text">
                {item.q}
              </summary>
              <p className="mt-3 text-sm text-text-muted">{item.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-text-muted">
          More questions?{" "}
          <Link href="/faq" className="text-cyan-accent hover:underline">
            Check our FAQ
          </Link>
          .
        </p>
      </section>
      </div>
    </main>
    </>
  );
}