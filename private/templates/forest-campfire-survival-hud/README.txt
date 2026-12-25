Campfire Survival & Day-Night Tracker HUD (T07) - Campfire Survival HUD
Slug: forest-campfire-survival-hud

Files
- client.luau: complete LocalScript (UI + local display state only).
- preview.luau: exact first 25 lines of client.luau (public interface comments only).

Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "ForestCampfireSurvivalHUD" under PlayerGui with ResetOnSpawn=false, ScreenInsets=Enum.ScreenInsets.CoreUISafeInsets and IgnoreGuiInset=false.
3. The script never touches Lighting.ClockTime, atmosphere, creatures or DataStores. All survival numbers come from your scripts.

Game-logic integration points
Forward server-validated values from your client wrapper into BindableEvent "CampfireCommand" (child of the ScreenGui):
- Fire("SetDayPhase", phase, progressRatio01, dayNumber) -- phase is "day" or "night"; switches DAY_COLORS / NIGHT_COLORS palettes, day-night ring hand (phaseRing) and clock label
- Fire("SetCampfireFuel", fuelRatio01, extinguishSeconds) -- campfire fuel meter plus formatted extinguish countdown (MM:SS); extinguishSeconds is display-only
- Fire("SetWarmth", warmthRatio01, nearFire) -- warmth bar with WARM_THRESHOLD (0.65) and COLD_THRESHOLD (0.35) styles and near-fire warming state
- Fire("SetWoodCount", count) and Fire("SetItemCount", slotIndex, count) -- 4 compact icon+number itemSlots (1=wood, 2=stone, 3=berries, 4=torch)
- Fire("SetNightWarning", isEnabled) -- switches night edge darkening (4 nightEdgeFrames) and nightWarningLabel text on/off

Local output BindableEvent "CampfireLocalEvent" (child of the ScreenGui)
- "PhaseChanged" (phase): emitted when the displayed phase changes via SetDayPhase or the local Preview Day/Night button. Use it to trigger your own client-side VFX hooks if desired; actual day-night lighting and phase transitions stay on your server script.
- "NightWarningToggled" (isEnabled): emitted when the local warning toggle button is Activated. Server-driven SetNightWarning calls still override the local toggle.

Not tested in Studio (local authoring environment only)
- Not executed inside Roblox Studio: ring hand rotation visuals, edge darkening layering (ZIndex) against your game's other ScreenGuis, narrow-screen repositioning of topPanel/controlBar/statsPanel, and touch button placement are unverified on device/emulator.
- Static check note: no selene or luau-lsp binary was available in the local environment; run selene/luau-lsp and Studio Play mode (including respawn, since ResetOnSpawn=false) before shipping.
- Night edge strips are non-interactive Frames; if your HUD uses custom ZIndexBehavior or high-ZIndex modals, raise nightEdgeFrames/nightWarningLabel ZIndex to suit your hierarchy.
