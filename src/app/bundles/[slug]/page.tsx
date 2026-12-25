import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { buildPageOpenGraph } from "@/components/seo";
import BundlePurchasePanel from "@/components/templates/BundlePurchasePanel";
import { BUNDLE_CONFIG, TIER_CONFIG, getPaidTemplateBySlug, resolvePaidProduct } from "@/lib/paid-template-catalog";
import { TEMPLATES } from "@/lib/templates";
import { SITE_URL } from "@/lib/site-config";

const BUNDLE_PAGES = {
  "simulation-3-pack": {
    title: "Roblox GUI 3-Template Bundle — $24.99 Once",
    description: "Three Roblox GUI templates in one bundle for $24.99, one-time. Preview each free, then download the full Luau. No subscription or Pro unlock.",
    intro: "Three simulation-ready paid templates — Steal Egg Raid Kit, Anime Gacha RNG UI, and Limited Restock Store — in one one-time purchase. Buy the bundle instead of three separate templates and keep the same complete Luau files.",
  },
  "all-templates": {
    title: "All 15 Roblox GUI Templates Bundle — $79.99",
    description: "All 15 Roblox GUI templates in one one-time $79.99 bundle. Preview every template free, then download the full Luau. No subscription required.",
    intro: "All 15 newly released paid GUI templates in one one-time purchase. The 13 existing free templates stay free and are not part of this paid bundle.",
  },
} as const;

type BundleSlug = keyof typeof BUNDLE_PAGES;

function isBundleSlug(value: string): value is BundleSlug {
  return value in BUNDLE_PAGES && value in BUNDLE_CONFIG;
}

export function generateStaticParams() {
  return Object.keys(BUNDLE_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isBundleSlug(slug)) return {};
  const config = BUNDLE_PAGES[slug];
  const path = `/bundles/${slug}`;
  return {
    title: config.title,
    description: config.description,
    alternates: { canonical: path },
    ...buildPageOpenGraph({ url: path, title: config.title, description: config.description }),
  };
}

export default async function BundlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isBundleSlug(slug)) return null;
  const page = BUNDLE_PAGES[slug];
  const bundle = BUNDLE_CONFIG[slug];
  const standard = resolvePaidProduct({ kind: "bundle", bundleSlug: slug, isPro: false });
  const pro = resolvePaidProduct({ kind: "bundle", bundleSlug: slug, isPro: true });
  const standardCents = standard?.priceCents ?? TIER_CONFIG[bundle.tierKey].standardPriceCents;
  const proCents = pro?.priceCents ?? TIER_CONFIG[bundle.tierKey].proPriceCents;
  const separateCents = bundle.templateSlugs.reduce((sum, itemSlug) => sum + (getPaidTemplateBySlug(itemSlug)?.standardPriceCents ?? 0), 0);
  const price = (standardCents / 100).toFixed(2);
  const faqs = [
    { q: "Which templates are included?", a: `${bundle.templateSlugs.length} paid templates are included, matching the individual products exactly with no reduced code or missing files.` },
    { q: "Can I preview before buying?", a: "Yes. Every template page lets you preview images, features, and interface preview lines for free before you pay." },
    { q: "Does Pro unlock this bundle?", a: "No. Pro gives a 30% discount on the bundle and paid templates; it does not include them for free." },
    { q: "Is server or full game logic included?", a: "The bundle delivers UI-layer Luau. Game rules, economy logic, and backend services remain in your own game scripts." },
  ];
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: page.title,
    description: page.description,
    url: `${SITE_URL}/bundles/${slug}`,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/bundles/${slug}`,
      price,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c") }} />
      <main className="bg-ambient-mesh flex-1">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-20">
          <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
            <Link href="/" className="hover:underline">Home</Link> / <Link href="/templates" className="hover:underline">Templates</Link> / <span>{slug}</span>
          </nav>
          <header className="space-y-4">
            <h1 className="font-display text-4xl font-semibold tracking-tight text-text">{page.title}</h1>
            <p className="max-w-3xl text-lg text-text-muted">{page.intro}</p>
            <div className="flex flex-wrap gap-3 text-sm">
              <span className="rounded-full bg-surface-raised px-3 py-1.5 font-semibold text-cyan-accent">${price} one-time</span>
              <span className="rounded-full bg-surface-raised px-3 py-1.5 text-text-muted">Separate value ${(separateCents / 100).toFixed(2)}</span>
              <span className="rounded-full bg-surface-raised px-3 py-1.5 text-text-muted">Pro 30% discount · not free with Pro</span>
            </div>
          </header>

          <BundlePurchasePanel
            bundleSlug={slug}
            templateSlugs={bundle.templateSlugs}
            standardPriceCents={standardCents}
            proPriceCents={proCents}
          />

          <section>
            <h2 className="font-display text-2xl font-semibold text-text">Preview every included template</h2>
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {bundle.templateSlugs.map((itemSlug) => {
                const tpl = TEMPLATES[itemSlug];
                const paid = getPaidTemplateBySlug(itemSlug);
                const itemPrice = ((paid?.standardPriceCents ?? 0) / 100).toFixed(2);
                return (
                  <li key={itemSlug} className="glass-card flex flex-col overflow-hidden rounded-2xl">
                    {tpl?.previewImage && (
                      <Image src={tpl.previewImage} alt={`${tpl.name} Roblox GUI template preview`} width={640} height={360} className="h-auto w-full object-cover" />
                    )}
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <h3 className="font-display text-lg font-semibold text-text">{tpl?.name ?? itemSlug}</h3>
                      <p className="text-sm text-text-muted">One-time ${itemPrice} individually · Preview free</p>
                      <Link href={`/templates/${itemSlug}`} className="mt-auto text-sm font-medium text-cyan-accent hover:underline">
                        Preview {tpl?.name ?? itemSlug} free →
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-text">Bundle FAQ</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {faqs.map((faq) => (
                <details key={faq.q} className="glass-card rounded-xl p-4">
                  <summary className="cursor-pointer font-medium text-text">{faq.q}</summary>
                  <p className="mt-2 text-sm leading-6 text-text-muted">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
