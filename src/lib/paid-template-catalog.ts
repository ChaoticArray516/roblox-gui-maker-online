export type PaidTier = 1 | 2 | 3;

export interface PaidTemplate {
  id: string;
  slug: string;
  tier: PaidTier;
  standardPriceCents: number;
}

const RAW_TEMPLATES: Array<[string, string, PaidTier, number]> = [
  ["t01", "steal-egg-raid-kit", 3, 1499],
  ["t02", "anime-gacha-rng-ui", 3, 1499],
  ["t03", "limited-restock-store", 2, 1199],
  ["t04", "physics-ragdoll-spawner", 2, 1199],
  ["t05", "sandbox-blueprint-builder", 2, 1199],
  ["t06", "coop-horror-escape-hud", 3, 1499],
  ["t07", "forest-campfire-survival-hud", 2, 1199],
  ["t08", "job-horror-shift-monitor", 1, 799],
  ["t09", "sports-match-hud", 2, 1199],
  ["t10", "street-racing-telemetry-hud", 1, 799],
  ["t11", "anime-td-unit-hud", 3, 1499],
  ["t12", "tactical-radial-wheel", 1, 799],
  ["t13", "avatar-glam-wardrobe-ui", 2, 1199],
  ["t14", "p2p-trading-escrow-ui", 2, 1199],
  ["t15", "party-vote-round-ui", 1, 799],
];

export const PRO_DISCOUNT = 0.3;

export const PAID_TEMPLATES: readonly PaidTemplate[] = RAW_TEMPLATES.map(
  ([id, slug, tier, standardPriceCents]) => ({ id, slug, tier, standardPriceCents }),
);

export const TIER_CONFIG = {
  tier1: { standardPriceCents: 799, proPriceCents: 559, standardEnvKey: "CREEM_PRODUCT_TIER1_STANDARD", proEnvKey: "CREEM_PRODUCT_TIER1_PRO" },
  tier2: { standardPriceCents: 1199, proPriceCents: 839, standardEnvKey: "CREEM_PRODUCT_TIER2_STANDARD", proEnvKey: "CREEM_PRODUCT_TIER2_PRO" },
  tier3: { standardPriceCents: 1499, proPriceCents: 1049, standardEnvKey: "CREEM_PRODUCT_TIER3_STANDARD", proEnvKey: "CREEM_PRODUCT_TIER3_PRO" },
  track: { standardPriceCents: 2499, proPriceCents: 1749, standardEnvKey: "CREEM_PRODUCT_BUNDLE_TRACK_STANDARD", proEnvKey: "CREEM_PRODUCT_BUNDLE_TRACK_PRO" },
  all: { standardPriceCents: 7999, proPriceCents: 5599, standardEnvKey: "CREEM_PRODUCT_BUNDLE_ALL_STANDARD", proEnvKey: "CREEM_PRODUCT_BUNDLE_ALL_PRO" },
} as const;

const ALL_SLUGS = PAID_TEMPLATES.map((t) => t.slug);

export const BUNDLE_CONFIG = {
  "simulation-3-pack": {
    tierKey: "track",
    templateSlugs: ["steal-egg-raid-kit", "anime-gacha-rng-ui", "limited-restock-store"],
  },
  "all-templates": {
    tierKey: "all",
    templateSlugs: ALL_SLUGS,
  },
} as const;

const BY_SLUG = new Map(PAID_TEMPLATES.map((t) => [t.slug, t]));

export function getPaidTemplateBySlug(slug: string): PaidTemplate | null {
  if (typeof slug !== "string" || !slug) return null;
  return BY_SLUG.get(slug) ?? null;
}

export interface ResolvePaidProductInput {
  kind: "template" | "bundle";
  templateSlug?: string;
  bundleSlug?: string;
  isPro: boolean;
}

export interface ResolvedPaidProduct {
  productRef: string;
  priceCents: number;
  envKey: string;
  itemType: "template" | "bundle";
  templateSlugs: string[];
}

export function resolvePaidProduct(input: ResolvePaidProductInput): ResolvedPaidProduct | null {
  if (!input || typeof input.isPro !== "boolean") return null;
  if (input.kind === "template") {
    if (typeof input.templateSlug !== "string") return null;
    const tpl = getPaidTemplateBySlug(input.templateSlug);
    if (!tpl) return null;
    const cfg = TIER_CONFIG[`tier${tpl.tier}` as const];
    return {
      productRef: `${tpl.slug}:${input.isPro ? "pro" : "standard"}`,
      priceCents: input.isPro ? cfg.proPriceCents : cfg.standardPriceCents,
      envKey: input.isPro ? cfg.proEnvKey : cfg.standardEnvKey,
      itemType: "template",
      templateSlugs: [tpl.slug],
    };
  }
  if (input.kind === "bundle") {
    if (input.bundleSlug === "simulation-3-pack") {
      const b = BUNDLE_CONFIG["simulation-3-pack"];
      return {
        productRef: `simulation-3-pack:${input.isPro ? "pro" : "standard"}`,
        priceCents: input.isPro ? TIER_CONFIG.track.proPriceCents : TIER_CONFIG.track.standardPriceCents,
        envKey: input.isPro ? TIER_CONFIG.track.proEnvKey : TIER_CONFIG.track.standardEnvKey,
        itemType: "bundle",
        templateSlugs: [...b.templateSlugs],
      };
    }
    if (input.bundleSlug === "all-templates") {
      const b = BUNDLE_CONFIG["all-templates"];
      return {
        productRef: `all-templates:${input.isPro ? "pro" : "standard"}`,
        priceCents: input.isPro ? TIER_CONFIG.all.proPriceCents : TIER_CONFIG.all.standardPriceCents,
        envKey: input.isPro ? TIER_CONFIG.all.proEnvKey : TIER_CONFIG.all.standardEnvKey,
        itemType: "bundle",
        templateSlugs: [...b.templateSlugs],
      };
    }
  }
  return null;
}
