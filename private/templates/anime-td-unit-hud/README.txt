Anime Tower Defense Unit Placement & Upgrade HUD (T11)
Slug: anime-td-unit-hud

Files
- client.luau: complete LocalScript UI (deploy bar, upgrade panel, range preview, wave counter, two-step sell/withdraw).
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Studio setup
1. Put client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "AnimeTDUnitHUD" under PlayerGui with ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets and IgnoreGuiInset=false.
3. No ServerScript, ModuleScript, RemoteEvent or asset ID is bundled.

Game-logic integration points
- Child BindableEvent "TDCommand" of ScreenGui AnimeTDUnitHUD (call from your client bridge after server-validated RemoteEvents):
  - Fire("SetUnitState", slotIndex, cost, cooldownRemainingSeconds, placedCount, maxCount) -- optional cost suffix / cooldown seconds; use SetUpgradePreview to display placed limits if needed.
  - Fire("SetUpgradePreview", unitName, level, dmgNow, dmgNext, rngNow, rngNext)
  - Fire("SetSelectedUnit", unitKey, rangeRadiusPx) and Fire("SetRangePreview", radiusPx, dropPointText)
  - Fire("SetWaveState", currentWave, totalWaves, remainingEnemies, nextWaveSeconds) -- pass -1 for manual wave start
  - Fire("SetSellEnabled", canSell, canWithdraw)
- Child BindableEvent "TDLocalEvent" emits UI intents for your own functions / RemoteEvent bridge:
  - "DeployUnit" (unitKey): user selected a deploy card (actual placement must be validated and executed by your server).
  - "ConfirmUpgrade" (selectedUnitKey): upgrade purchase/upgrade execution belongs to your scripts.
  - "RequestSell" (selectedUnitKey) and "RequestWithdraw" (selectedUnitKey): emitted only on the second press within SELL_CONFIRM_WINDOW (3s). Note: cooldown timer and two-step arms are UI feedback only; your server remains authoritative over currency, refunds, unit levels, upgrades and wave state. Arm timeout callbacks run on task.delay (not individually cancellable, but are no-ops after Destroy or when reset).

Not tested in Studio
- Not tested in Studio or on physical devices/emulators: range circle overlay scale vs world studs, narrow-screen ViewportSize resizing, touch/gamepad Activated navigation and text fit are unverified.
- Local environment had no selene or luau-lsp binary installed; static Luau lint/type-check and Roblox Studio playtest are left to the integrator.
