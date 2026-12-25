import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();

const TEMPLATES: Array<{
  id: string;
  slug: string;
  guiName: string;
  seoPatterns: RegExp[];
  forbidden: RegExp[];
}> = [
  {
    id: "T06",
    slug: "coop-horror-escape-hud",
    guiName: "CoopHorrorEscapeHUD",
    seoPatterns: [
      /SetObjective/,
      /remainingCount/,
      /generatorFills/,
      /SetGenerator/,
      /STAMINA_DRAIN_RATE/,
      /STAMINA_REGEN_RATE/,
      /STAMINA_LOW_THRESHOLD/,
      /SetStaminaRates/,
      /SetDowned/,
      /reviveFill/,
      /rescuerName/,
      /SetTimerVisible/,
      /TIME UP/,
      /"injured"/,
      /"chased"/,
      /"lost_sight"/,
    ],
    forbidden: [/GetService\("Lighting"\)/, /AssemblyLinearVelocity/, /Humanoid\.Health\s*=/],
  },
  {
    id: "T07",
    slug: "forest-campfire-survival-hud",
    guiName: "ForestCampfireSurvivalHUD",
    seoPatterns: [
      /DAY_COLORS/,
      /NIGHT_COLORS/,
      /phaseRing/,
      /SetDayPhase/,
      /PhaseChanged/,
      /SetCampfireFuel/,
      /extinguishSeconds/,
      /SetWarmth/,
      /nearFire/,
      /WARM_THRESHOLD/,
      /itemSlots/,
      /SetItemCount/,
      /SetNightWarning/,
      /nightEdgeFrames/,
      /nightWarningLabel/,
    ],
    forbidden: [/Lighting\.ClockTime\s*=/, /GetService\("Lighting"\)/],
  },
  {
    id: "T09",
    slug: "sports-match-hud",
    guiName: "SportsMatchHUD",
    seoPatterns: [
      /SetScoreboard/,
      /homeRounds/,
      /awayRounds/,
      /isDraw/,
      /SetRoundTimer/,
      /overtime/,
      /SetTimerVisible/,
      /STAMINA_DRAIN_RATE/,
      /STAMINA_REGEN_RATE/,
      /cooldownRings/,
      /SetCooldown/,
      /ShowGoalBanner/,
      /goalBanner/,
      /homeColor/,
      /awayColor/,
      /compact/,
      /ViewportSize/,
    ],
    forbidden: [/AssemblyLinearVelocity/, /Humanoid\.Health\s*=/],
  },
  {
    id: "T10",
    slug: "street-racing-telemetry-hud",
    guiName: "StreetRacingTelemetryHUD",
    seoPatterns: [
      /SetSpeed/,
      /speedRing/,
      /SetSpeedUnit/,
      /"KMH"/,
      /"MPH"/,
      /SetDriftScore/,
      /driftMultiplier/,
      /SettleDrift/,
      /driftSettleBanner/,
      /SetGear/,
      /GEAR_FLASH_DURATION/,
      /SetBoost/,
      /SetLapTimes/,
      /bestLapLabel/,
      /deltaLabel/,
      /SetPosition/,
      /gapAhead/,
    ],
    forbidden: [/AssemblyLinearVelocity/, /HumanoidRootPart/, /IsKeyDown/],
  },
];

function assetPath(slug: string, name: string) {
  return path.join(ROOT, "private", "templates", slug, name);
}

test("client.luau files cover every SEO feature within 120-280 lines and Roblox hygiene", async () => {
  for (const tpl of TEMPLATES) {
    const code = await readFile(assetPath(tpl.slug, "client.luau"), "utf8");
    const lineCount = code.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n").length;
    assert.ok(lineCount >= 120 && lineCount <= 280, `${tpl.slug} line count ${lineCount} outside 120-280`);
    assert.match(code, new RegExp(`gui\\.Name\\s*=\\s*"${tpl.guiName}"`));
    assert.match(code, /ResetOnSpawn\s*=\s*false/);
    assert.match(code, /ScreenInsets\s*=\s*Enum\.ScreenInsets\.CoreUISafeInsets/);
    assert.match(code, /IgnoreGuiInset\s*=\s*false/);
    assert.match(code, /UDim2\.new\(/);
    assert.match(code, /\.Activated:Connect/);
    assert.match(code, /Destroying:Connect/);
    assert.match(code, /task\.(spawn|wait|delay)/);
    assert.match(code, /BindableEvent/);
    assert.doesNotMatch(code, /(?<![.\w])wait\s*\(/);
    for (const pattern of tpl.seoPatterns) {
      assert.match(code, pattern, `${tpl.slug} missing SEO contract ${pattern}`);
    }
    for (const pattern of tpl.forbidden) {
      assert.doesNotMatch(code, pattern, `${tpl.slug} must not fake authoritative logic ${pattern}`);
    }
  }
});

test("preview.luau files are exactly the 25-line pure-comment public header", async () => {
  for (const tpl of TEMPLATES) {
    const code = (await readFile(assetPath(tpl.slug, "client.luau"), "utf8")).replace(/\r\n/g, "\n");
    const preview = (await readFile(assetPath(tpl.slug, "preview.luau"), "utf8")).replace(/\r\n/g, "\n");
    const lines = code.replace(/\n$/, "").split("\n");
    const previewLines = preview.replace(/\n$/, "").split("\n");
    assert.equal(previewLines.length, 25, `${tpl.slug} preview must be 25 lines`);
    assert.deepEqual(previewLines, lines.slice(0, 25));
    for (const line of previewLines) {
      assert.match(line, /^\s*--/, `${tpl.slug} preview lines must be comments only`);
    }
    assert.match(preview, /--.*LocalScript/);
  }
});

test("README.txt documents integration, authority boundary and untested Studio status", async () => {
  for (const tpl of TEMPLATES) {
    const readme = await readFile(assetPath(tpl.slug, "README.txt"), "utf8");
    assert.match(readme, /LocalScript/);
    assert.match(readme, /StarterPlayerScripts/);
    assert.match(readme, /Command/);
    assert.match(readme, /Not tested in Studio/);
    assert.match(readme, /authoritative|server/i);
    assert.match(readme, new RegExp(tpl.guiName));
  }
});

test("preview images are copied to public/templates/<slug>.jpg without leaking paid Luau", async () => {
  for (const tpl of TEMPLATES) {
    const jpg = path.join(ROOT, "public", "templates", `${tpl.slug}.jpg`);
    const info = await stat(jpg);
    assert.ok(info.size > 100_000, `${tpl.slug}.jpg looks missing or tiny`);
    const buf = await readFile(jpg);
    assert.equal(buf[0], 0xff);
    assert.equal(buf[1], 0xd8);

    const src = path.join(
      ROOT,
      "..",
      "prompt",
      "dev_pipeline",
      "additional",
      "ai_optimization_2026-12-23",
      "previews_paid_templates",
      `P${tpl.id.slice(1)}_${tpl.slug}.jpg`,
    );
    assert.ok(buf.equals(await readFile(src)), `${tpl.slug}.jpg must be an exact copy of source preview`);
  }

  async function walk(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const out: string[] = [];
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...(await walk(full)));
      else out.push(full);
    }
    return out;
  }
  const publicFiles = await walk(path.join(ROOT, "public"));
  const leakedLuau = publicFiles.filter((f) => /\.(luau|lua)$/i.test(f) && /private|templates[\\/](coop-horror|forest-campfire|sports-match|street-racing)/i.test(f));
  assert.deepEqual(leakedLuau, []);
  const anyPaidSource = publicFiles.filter((f) => /(?:client|server|module)\.luau$/i.test(f));
  assert.deepEqual(anyPaidSource, []);
});
