import test from "node:test";
import assert from "node:assert/strict";
import {
  PAID_TEMPLATES,
  TIER_CONFIG,
  BUNDLE_CONFIG,
  getPaidTemplateBySlug,
  resolvePaidProduct,
} from "../../src/lib/paid-template-catalog";

test("15 unique paid templates with expected tiers and prices", () => {
  assert.equal(PAID_TEMPLATES.length, 15);
  assert.equal(new Set(PAID_TEMPLATES.map((t) => t.slug)).size, 15);
  assert.equal(new Set(PAID_TEMPLATES.map((t) => t.id)).size, 15);
  const bySlug = new Map(PAID_TEMPLATES.map((t) => [t.slug, t]));
  for (const s of ["steal-egg-raid-kit", "anime-gacha-rng-ui", "coop-horror-escape-hud", "anime-td-unit-hud"]) {
    assert.equal(bySlug.get(s)?.tier, 3);
    assert.equal(bySlug.get(s)?.standardPriceCents, 1499);
  }
  for (const s of ["limited-restock-store", "physics-ragdoll-spawner", "sandbox-blueprint-builder", "forest-campfire-survival-hud", "sports-match-hud", "avatar-glam-wardrobe-ui", "p2p-trading-escrow-ui"]) {
    assert.equal(bySlug.get(s)?.tier, 2);
    assert.equal(bySlug.get(s)?.standardPriceCents, 1199);
  }
  for (const s of ["job-horror-shift-monitor", "street-racing-telemetry-hud", "tactical-radial-wheel", "party-vote-round-ui"]) {
    assert.equal(bySlug.get(s)?.tier, 1);
    assert.equal(bySlug.get(s)?.standardPriceCents, 799);
  }
});

test("tier config prices, pro discount and env keys", () => {
  assert.equal(TIER_CONFIG.tier1.standardPriceCents, 799);
  assert.equal(TIER_CONFIG.tier1.proPriceCents, 559);
  assert.equal(TIER_CONFIG.tier2.standardPriceCents, 1199);
  assert.equal(TIER_CONFIG.tier2.proPriceCents, 839);
  assert.equal(TIER_CONFIG.tier3.standardPriceCents, 1499);
  assert.equal(TIER_CONFIG.tier3.proPriceCents, 1049);
  assert.equal(TIER_CONFIG.track.standardPriceCents, 2499);
  assert.equal(TIER_CONFIG.track.proPriceCents, 1749);
  assert.equal(TIER_CONFIG.all.standardPriceCents, 7999);
  assert.equal(TIER_CONFIG.all.proPriceCents, 5599);
  assert.equal(TIER_CONFIG.tier1.standardEnvKey, "CREEM_PRODUCT_TIER1_STANDARD");
  assert.equal(TIER_CONFIG.tier1.proEnvKey, "CREEM_PRODUCT_TIER1_PRO");
  assert.equal(TIER_CONFIG.track.standardEnvKey, "CREEM_PRODUCT_BUNDLE_TRACK_STANDARD");
  assert.equal(TIER_CONFIG.all.proEnvKey, "CREEM_PRODUCT_BUNDLE_ALL_PRO");
});

test("Free/Pro productRef isolation and resolve prices", () => {
  const std = resolvePaidProduct({ kind: "template", templateSlug: "steal-egg-raid-kit", isPro: false });
  const pro = resolvePaidProduct({ kind: "template", templateSlug: "steal-egg-raid-kit", isPro: true });
  assert.ok(std && pro);
  assert.notEqual(std.productRef, pro.productRef);
  assert.equal(std.productRef, "steal-egg-raid-kit:standard");
  assert.equal(pro.productRef, "steal-egg-raid-kit:pro");
  assert.equal(std.priceCents, 1499);
  assert.equal(pro.priceCents, 1049);
  assert.equal(pro.envKey, "CREEM_PRODUCT_TIER3_PRO");
  assert.deepEqual(pro.templateSlugs, ["steal-egg-raid-kit"]);
});

test("bundles expand server-side to exact template slugs", () => {
  assert.deepEqual(BUNDLE_CONFIG["simulation-3-pack"].templateSlugs, ["steal-egg-raid-kit", "anime-gacha-rng-ui", "limited-restock-store"]);
  const track = resolvePaidProduct({ kind: "bundle", bundleSlug: "simulation-3-pack", isPro: true });
  assert.ok(track);
  assert.equal(track.priceCents, 1749);
  assert.equal(track.templateSlugs.length, 3);
  assert.equal(track.envKey, "CREEM_PRODUCT_BUNDLE_TRACK_PRO");
  assert.equal(track.itemType, "bundle");
  const all = resolvePaidProduct({ kind: "bundle", bundleSlug: "all-templates", isPro: false });
  assert.ok(all);
  assert.equal(all.priceCents, 7999);
  assert.equal(all.templateSlugs.length, 15);
  assert.equal(all.itemType, "bundle");
  assert.equal(all.productRef, "all-templates:standard");
});

test("invalid inputs return null", () => {
  assert.equal(getPaidTemplateBySlug("unknown-slug"), null);
  assert.equal(getPaidTemplateBySlug(""), null);
  assert.equal(resolvePaidProduct({ kind: "template", templateSlug: "evil-slug", isPro: false }), null);
  assert.equal(resolvePaidProduct({ kind: "bundle", bundleSlug: "other-pack", isPro: false }), null);
  assert.equal(resolvePaidProduct({ kind: "track" as never, templateSlug: "steal-egg-raid-kit", isPro: false }), null);
});
