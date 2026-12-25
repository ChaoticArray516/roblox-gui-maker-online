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
    id: "P11",
    slug: "anime-td-unit-hud",
    guiName: "AnimeTDUnitHUD",
    seoPatterns: [
      /deployCards/,
      /unitCost|cost/,
      /cooldownOverlay|cooldownUntil/,
      /SetUpgradePreview/,
      /levelLabel/,
      /damageDeltaLabel|damageDelta/,
      /rangeDeltaLabel|rangeDelta/,
      /confirmUpgradeButton/,
      /rangePreviewCircle/,
      /dropPointMarker|dropPoint/,
      /SetWaveState/,
      /remainingEnemies/,
      /nextWaveCountdown|nextWaveSeconds/,
      /sellButton/,
      /withdrawButton/,
      /SELL_CONFIRM_WINDOW|CONFIRM_WINDOW/,
      /sellArmed|withdrawArmed/,
      /RequestSell/,
      /RequestWithdraw/,
      /ConfirmUpgrade/,
    ],
    forbidden: [/FireServer/, /DataStoreService/, /Humanoid\.Health\s*=/, /SetAttribute\("Level"/],
  },
  {
    id: "P12",
    slug: "tactical-radial-wheel",
    guiName: "TacticalRadialWheel",
    seoPatterns: [
      /MAX_SLOTS\s*=\s*8/,
      /slotButtons/,
      /EMPTY/,
      /ammoLabel/,
      /chargeLabel/,
      /cooldownArcs/,
      /cooldownUntil|cooldownRatio/,
      /UserInputService\.InputBegan/,
      /UserInputService\.InputEnded/,
      /Thumbstick1|Thumbstick2/,
      /Gamepad1/,
      /Touch/,
      /dimOverlay/,
      /SLOW_MO_ON_OPEN/,
      /slowMoEnabled/,
      /TimeScaleRequest/,
    ],
    forbidden: [/FireServer/, /Camera\.CFrame\s*=/, /Humanoid\.Health\s*=/, /Gravity\s*=/],
  },
  {
    id: "P13",
    slug: "avatar-glam-wardrobe-ui",
    guiName: "AvatarGlamWardrobeUI",
    seoPatterns: [
      /Headwear/,
      /HairColor/,
      /Tops/,
      /Accessories/,
      /outfitSlots|categoryButtons/,
      /swatchButtons|swatchGrid/,
      /opacitySlider|opacityFill/,
      /opacityValue/,
      /emoteList|emoteButtons/,
      /previewEmote|PlayPreview|Preview/,
      /savedLooks/,
      /nameInput/,
      /SaveLook|saveButton/,
      /deleteLook|DeleteLook/,
      /runwayStage|RunwayStage/,
      /runwaySpin|rotationAngle/,
    ],
    forbidden: [/FireServer/, /DataStoreService/, /HumanoidDescription.*ApplyDescription/, /LoadCharacter/],
  },
  {
    id: "P14",
    slug: "p2p-trading-escrow-ui",
    guiName: "P2PTradingEscrowUI",
    seoPatterns: [
      /myOfferColumn|myOfferList/,
      /partnerOfferColumn|partnerOfferList/,
      /RARITY_COLORS/,
      /UIStroke/,
      /myLocked/,
      /partnerLocked/,
      /canConfirm\s*=/,
      /CONFIRM_COUNTDOWN/,
      /confirmRemaining/,
      /cancelButton|CancelConfirm/,
      /resetLocks|ResetLocks/,
      /Decline|declineButton/,
      /timeout|Timeout|TIMEOUT/,
      /reasonLabel|reasonText/,
      /RequestEscrowComplete/,
    ],
    forbidden: [/FireServer/, /DataStoreService/, /LoadCharacter/, /Backpack.*Parent\s*=/],
  },
  {
    id: "P15",
    slug: "party-vote-round-ui",
    guiName: "PartyVoteRoundUI",
    seoPatterns: [
      /playerCards/,
      /AvatarHeadShot/,
      /ready|READY/,
      /HOST/,
      /mapOptions|voteCards/,
      /voteBars/,
      /voteTimerLabel|voteSeconds/,
      /currentRound/,
      /totalRounds/,
      /transitionBanner/,
      /spectateTargets|spectateIndex/,
      /FollowCamera|followButton/,
      /SpectateTarget/,
      /roomCodeBox|roomCodeLabel/,
      /CopyRoomCode|copyButton/,
    ],
    forbidden: [/FireServer/, /DataStoreService/, /Camera\.CFrame\s*=/, /CameraType\s*=/],
  },
];

function assetPath(slug: string, name: string) {
  return path.join(ROOT, "private", "templates", slug, name);
}

test("T11-T15 client.luau files cover every SEO feature within 120-280 lines and Roblox hygiene", async () => {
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
      `${tpl.id}_${tpl.slug}.jpg`,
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
  const leakedLuau = publicFiles.filter((f) => /\.(luau|lua)$/i.test(f) && /anime-td-unit-hud|tactical-radial-wheel|avatar-glam-wardrobe-ui|p2p-trading-escrow-ui|party-vote-round-ui/i.test(f));
  assert.deepEqual(leakedLuau, []);
  const anyPaidSource = publicFiles.filter((f) => /(?:client|server|module)\.luau$/i.test(f));
  assert.deepEqual(anyPaidSource, []);
});
