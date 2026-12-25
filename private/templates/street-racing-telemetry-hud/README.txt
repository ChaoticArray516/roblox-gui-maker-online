Racing Telemetry & Drift Gauge HUD (T10) - Street Racing Telemetry HUD
Slug: street-racing-telemetry-hud

Files
- client.luau: complete LocalScript (UI + local display state only).
- preview.luau: exact first 25 lines of client.luau (public interface comments only).

Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "StreetRacingTelemetryHUD" under PlayerGui with ResetOnSpawn=false, ScreenInsets=Enum.ScreenInsets.CoreUISafeInsets and IgnoreGuiInset=false.
3. The script does NOT read vehicle assemblies or keyboard input, and never simulates nitro drain. Your server/vehicle scripts are authoritative for physics and scoring and push display values.

Game-logic integration points
Forward telemetry from your vehicle client script (e.g. sampled on Heartbeat then throttled as needed) into BindableEvent "RacingTelemetryCommand" (child of the ScreenGui):
- Fire("SetSpeed", speedKmh) and Fire("SetSpeedUnit", "KMH" | "MPH") -- digital speedometer plus speedRing rotating needle (MAX_SPEED_KMH=280 scale); unit conversion is display-only. A local unit button with Activated also toggles KMH/MPH.
- Fire("SetDriftScore", points, multiplier) and Fire("SettleDrift", points, multiplier) -- live driftMultiplier/score readout and a timed driftSettleBanner popup showing banked total points (points * multiplier) for SETTLE_DURATION
- Fire("SetGear", gearNumber) and Fire("SetBoost", boostRatio01) -- gear badge with gear-shift flash (GEAR_FLASH_DURATION=0.18s) and external nitro/boost meter
- Fire("SetLapTimes", currentLapSeconds, bestLapSeconds, deltaSeconds) -- current lap, bestLapLabel and deltaLabel (green negative = faster than best, red positive = slower)
- Fire("SetPosition", position, totalRacers, gapAheadMeters) -- live position bar and distance gapAhead to the car ahead

Local output BindableEvent "RacingTelemetryLocalEvent" (child of the ScreenGui)
- "SpeedUnitChanged" (unit): emitted when the player clicks the unit button so your vehicle wrapper knows which unit preference the UI is showing (SetSpeed always takes km/h).

Not tested in Studio (local authoring environment only)
- Not executed inside Roblox Studio: needle sweep readability on small phone screens, narrow-screen cluster resizing (NARROW_WIDTH=720) and overlap with touch throttle/brake controls, gear flash cadence under rapid SetGear pushes, and drift banner overlap with other center HUD elements are unverified on device/emulator.
- Static check note: no selene or luau-lsp binary was available locally; run Luau static checks and Studio Play tests with your vehicle telemetry source before shipping.
- For high-frequency speed updates, throttle your wrapper's command calls (e.g. 10-20 Hz) to avoid unnecessary text layout churn on low-end mobile devices.
