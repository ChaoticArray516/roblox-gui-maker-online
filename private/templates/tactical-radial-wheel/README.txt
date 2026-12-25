3D Tactical Radial Weapon & Ability Wheel (T12)
Slug: tactical-radial-wheel

Files
- client.luau: complete LocalScript UI (up to 8 radial slots, ammo/charge readout, cooldown arcs, gamepad/touch/mouse input, slow-mo dim toggle).
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Studio setup
1. Put client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "TacticalRadialWheel" with ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets and IgnoreGuiInset=false.
3. No weapon, tool or physics logic runs inside this package; weapon switching and ability casting stay in your scripts.

Game-logic integration points
- Child BindableEvent "RadialWheelCommand" on ScreenGui TacticalRadialWheel:
  - Fire("OpenWheel", boolean) / Fire("ToggleWheel") / Fire("SetSlowMoEnabled", boolean)
  - Fire("SetSlot", index 1..8, label, iconGlyphText, ammo, charge01, cooldownRatio01) -- empty iconGlyphText renders the EMPTY style
  - Fire("SetAmmo", index, ammo, reserve) and Fire("SetCharge", index, charge01)
  - Fire("SetCooldown", index, cooldownRatio01): ratio > 0 draws the cooldownArcs overlay and blocks selection.
- Child BindableEvent "RadialWheelLocalEvent" on the same ScreenGui:
  - "SlotConfirmed" (slotIndex, slotKey): forward to your server-authoritative equip or ability RemoteEvent; your server decides whether equip/cast succeeds and supplies cooldown/ammo updates back via RadialWheelCommand.
  - "TimeScaleRequest" (number): emitted as 0.25 on open and 1 on close/destroy when SLOW_MO_ON_OPEN (or SetSlowMoEnabled) is on. Roblox LocalScripts cannot set server timeScale; connect this event in your game code to your chosen time-scale system. dimOverlay dimming is applied locally and immediately.
- Input summary: Tab / ButtonL2 / ButtonR2 hold to open and release to confirm; Thumbstick1 or Thumbstick2 direction (and touch drag from initial touch point) highlights a sector; touch or mouse Activated on a slot confirms immediately. Cooldown arcs use 16 perimeter arc segments per slot lit in proportion to cooldownRatio; ratios are pushed by your script rather than timed locally, so cooling slots stay locked until your script pushes 0.

Not tested in Studio
- Not tested in Studio or on devices: gamepad thumbstick deadzones and release confirmation, multi-touch drag + tap Activated interactions, 16-segment cooldown arc visual fidelity and small phone screen scaling are unverified.
- Local environment had no selene or luau-lsp binary; static Luau type-check/lint and Studio playtest remain for the integrator.
