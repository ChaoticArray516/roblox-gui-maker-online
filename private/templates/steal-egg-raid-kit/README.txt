Steal-an-Egg Raid & Fuse UI Kit (T01)
Slug: steal-egg-raid-kit

Files
- client.luau: complete editable LocalScript (ScreenGui + local presentation state).
- preview.luau: exact first 25 lines of client.luau (public configuration/interface docs only).

Placement / Studio setup
1. Put client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "StealEggRaidKit" under PlayerGui with ResetOnSpawn=false, IgnoreGuiInset=false and ScreenInsets=CoreUISafeInsets.
3. Keep this script in private delivery storage; only steal-egg-raid-kit.jpg belongs in public/templates.

Game-logic integration
- Child BindableEvent "StealEggRaidKitCommand" accepts Fire(action, ...):
  - "SetShield", current, maximum (ratio and threshold colors)
  - "SetShieldCharging", boolean (local charge-rate preview using SHIELD_CHARGE_RATE; disable unless previewing)
  - "SetFuseState", stageName, remainingSeconds, totalSeconds and "SetFuseIcon", assetId
  - "SetBasket", count, optionalCapacity (positive deltas trigger the popup)
  - "TriggerTheftAlert", Vector3 direction or "north"/"south"/"east"/"west" (calls exposed triggerTheftAlert)
  - "SetLandmarks", baseVector3, fuseVector3 (drives BaseDistanceLabel/FuseDistanceLabel and ScreenGui attributes)
- Child BindableEvent "StealEggRaidKitLocalEvent" fires "FuseRequested" when the fuse button is Activated. Bridge it to your own RemoteEvent; the server must validate eggs, fuse progress, shield and theft rules and push results back.
- Direction angle is a screen-space approximation from Vector3; convert camera-relative bearings in your wrapper if desired.

Not tested in Roblox Studio
- Not tested in Roblox Studio: rendering, notch/top-bar CoreUISafeInsets insets on devices, tween-free pulse readability, gamepad Activated navigation and runtime Luau type diagnostics still need Studio verification.
- No selene or luau-lsp executable was found in the local environment; install/run them in CI or Studio tooling before release.
