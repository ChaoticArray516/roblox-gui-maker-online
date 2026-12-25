import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CASES: { slug: string; jpg: string; patterns: RegExp[] }[] = [
  {
    slug: "steal-egg-raid-kit",
    jpg: "P01_steal-egg-raid-kit.jpg",
    patterns: [
      /SHIELD_MAX/, /SHIELD_CHARGE_RATE/, /shieldThresholds|SHIELD_THRESHOLDS/,
      /FuseStageLabel/, /FuseProgressFill/, /FuseIcon/, /setFuseState/,
      /BASKET_CAPACITY/, /BasketPopup/, /setBasketCount/,
      /function triggerTheftAlert/, /TheftEdgeFlash/, /TheftDirectionArrow/, /Rotation/,
      /BaseDistanceLabel/, /FuseDistanceLabel/, /PROXIMITY_DISTANCE/,
      /TriggerTheftAlert/, /StealEggRaidKitCommand/,
    ],
  },
  {
    slug: "anime-gacha-rng-ui",
    jpg: "P02_anime-gacha-rng-ui.jpg",
    patterns: [
      /rollMode\s*=\s*"single"/, /"ten"/, /table\.sort/, /rarityRank/,
      /GlowLayer/, /UIScale/, /REVEAL_SOUND_ID/, /Sound/,
      /SetPity/, /pityRemaining|remainingPity/, /HISTORY_LIMIT/, /HistoryPanel/, /historyVisible/,
      /TicketLabel/, /CurrencyLabel/, /SetCurrencies/, /AnimeGachaCommand/,
    ],
  },
  {
    slug: "limited-restock-store",
    jpg: "P03_limited-restock-store.jpg",
    patterns: [
      /NextRestockLabel/, /RestockCountLabel/, /restockCount/,
      /SOLD OUT/, /soldOut|stock\s*<=\s*0/, /PriceLabel/, /StockLabel/, /CountdownLabel/,
      /MAX_BID_FEED\s*=\s*5/, /HighestBidLabel/, /HighBidderLabel/, /BidFeedRow/,
      /insufficient_funds/, /outbid/, /cooldown/, /SetBidState/, /LimitedRestockCommand/,
    ],
  },
  {
    slug: "physics-ragdoll-spawner",
    jpg: "P04_physics-ragdoll-spawner.jpg",
    patterns: [
      /"ragdoll"/, /"prop"/, /"physics"/, /addCatalogItem/, /removeCatalogItem/,
      /mass/, /gravity/, /force/, /size/, /step/, /stepSlider/,
      /SetSpawnState/, /"cooldown"/, /"failed"/, /SpawnRequested/,
      /presets/, /SavePreset/, /RecallPreset/, /collapsed/, /bottomDrawer|BottomDrawer/,
      /PhysicsSpawnerCommand/,
    ],
  },
  {
    slug: "sandbox-blueprint-builder",
    jpg: "P05_sandbox-blueprint-builder.jpg",
    patterns: [
      /PALETTE_ITEMS/, /category/, /UIGridLayout/, /Icon/,
      /snapEnabled/, /SNAP_STEPS/, /PlacementHighlight/,
      /ROT_STEPS/, /rotStep/, /scaleStep|ScaleStep/, /ResetTransform/, /rotationAngle/,
      /SLOT_COUNT/, /NameInput/, /Overwrite|overwrite/, /DeleteSlot/, /SetSlotState/, /BlueprintSlotAction/,
      /dragMode/, /topBar\.Visible/, /NARROW_WIDTH/, /BlueprintBuilderCommand/,
    ],
  },
];

test("T01-T05 client.luau implement every SEO feature contract and Roblox hygiene", async () => {
  for (const item of CASES) {
    const code = await readFile(path.join(ROOT, "private", "templates", item.slug, "client.luau"), "utf8");
    const count = code.trimEnd().split(/\r?\n/).length;
    assert.ok(count >= 120 && count <= 280, `${item.slug} line count ${count} outside 120-280`);
    for (const pattern of item.patterns) assert.match(code, pattern, `${item.slug} missing ${pattern}`);
    assert.match(code, /ResetOnSpawn\s*=\s*false/);
    assert.match(code, /ScreenInsets\s*=\s*Enum\.ScreenInsets\.CoreUISafeInsets/);
    assert.match(code, /UDim2\.(new|fromScale)\(/);
    assert.match(code, /\.Activated:Connect/);
    assert.doesNotMatch(code, /MouseButton1Click/);
    assert.match(code, /Destroying:Connect/);
    assert.match(code, /:Disconnect\(\)/);
    assert.match(code, /task\.(spawn|wait|delay)/);
    assert.doesNotMatch(code, /(?<![.\w])wait\s*\(/);
    assert.doesNotMatch(code, /math\.random|DataStoreService|PromptProductPurchase/);
    assert.doesNotMatch(code, /IgnoreGuiInset\s*=\s*true/);
    const parentLine = code.indexOf("\ngui.Parent = playerGui");
    assert.ok(parentLine > 0);
  }
});

test("T01-T05 preview, README and public preview jpg contracts", async () => {
  for (const item of CASES) {
    const dir = path.join(ROOT, "private", "templates", item.slug);
    const code = await readFile(path.join(dir, "client.luau"), "utf8");
    const preview = await readFile(path.join(dir, "preview.luau"), "utf8");
    const lines = code.replace(/\r\n/g, "\n").trimEnd().split("\n");
    const previewLines = preview.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
    assert.equal(previewLines.length, 25, item.slug);
    assert.deepEqual(previewLines, lines.slice(0, 25), item.slug);
    for (const line of previewLines) assert.match(line, /^\s*--/, `${item.slug} preview non-comment`);
    const readme = await readFile(path.join(dir, "README.txt"), "utf8");
    assert.match(readme, /StarterPlayerScripts|StarterGui/);
    assert.match(readme, /BindableEvent|LocalEvent/);
    assert.match(readme, /Not tested in Roblox Studio|未在 Roblox Studio 实测/);
    await access(path.join(ROOT, "public", "templates", `${item.slug}.jpg`));
  }
  const publicFiles: string[] = [];
  async function walk(dir: string) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) await walk(full);
      else publicFiles.push(full);
    }
  }
  await walk(path.join(ROOT, "public"));
  assert.deepEqual(publicFiles.filter((f) => f.endsWith(".luau")), []);
});
