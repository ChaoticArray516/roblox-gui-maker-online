Co-op Escape & Asymmetrical Horror HUD (T06) - Co-op Escape HUD
Slug: coop-horror-escape-hud

Files
- client.luau: complete LocalScript (UI + local display state only).
- preview.luau: exact first 25 lines of client.luau (public interface comments only).

Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "CoopHorrorEscapeHUD" under PlayerGui with ResetOnSpawn=false, ScreenInsets=Enum.ScreenInsets.CoreUISafeInsets and IgnoreGuiInset=false (safe for the Roblox top bar and mobile notches).
3. Nothing leaves the client automatically. This package contains no ServerScript, ModuleScript or RemoteEvent; server authority stays with your game.

Game-logic integration points
Forward server-validated RemoteEvent payloads from your own client wrapper into BindableEvent "CoopHorrorCommand" (child of the ScreenGui):
- Fire("SetObjective", text, completedCount, totalCount) -- current objective, completed count and remainingCount (total - done)
- Fire("SetGenerator", index, ratio01) -- index 1..4, four parallel mechanism progress bars
- Fire("SetStamina", ratio01) and Fire("SetStaminaRates", drainRate, regenRate) -- external stamina value plus adjustable local bar preview rates
- Fire("SetDowned", isDowned, rescuerName, distanceMeters, reviveRatio01) and Fire("SetReviveProgress", ratio01) -- down/revive panel, reviveFill progress and "who revives you + distance" text
- Fire("SetRoundTimer", secondsRemaining) and Fire("SetTimerVisible", boolean) -- MM:SS display, TIME UP preset at <=0, hideable timer
- Fire("SetStatusState", stateKey, isActive) -- "injured", "chased" or "lost_sight" built-in status icons

Local output BindableEvent "CoopHorrorLocalEvent" (child of the ScreenGui)
- "StatusToggled" (stateKey, isActive): player clicked a status icon with Activated; forward to your server if relevant, which must validate.
- "SprintPreviewToggled" (isOn): toggled only the local stamina bar drain/regen preview loop. Your server stamina stays authoritative; SetStamina overwrites local values at any time.

Not tested in Studio (local authoring environment only)
- Not executed inside Roblox Studio: CoreUISafeInsets on physical notches, narrow-screen breakpoint (NARROW_WIDTH=720) layout overlap with touch thumbstick/jump controls, multi-player UI lifecycles and gamepad navigation are untested on device/emulator.
- Static check note: no selene or luau-lsp binary was available in the local environment; Luau type-check/lint and Studio Play testing remain to be run by the integrator.
- Adjust panel offsets in Explorer/runtime if the status row or revive panel overlaps your game's own touch buttons.
