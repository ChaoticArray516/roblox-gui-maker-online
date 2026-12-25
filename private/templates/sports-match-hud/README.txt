Sports Match Scoreboard & Stamina HUD (T09) - Sports Match HUD
Slug: sports-match-hud

Files
- client.luau: complete LocalScript (UI + local display state only).
- preview.luau: exact first 25 lines of client.luau (public interface comments only).

Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. It creates ScreenGui "SportsMatchHUD" under PlayerGui with ResetOnSpawn=false, ScreenInsets=Enum.ScreenInsets.CoreUISafeInsets and IgnoreGuiInset=false.
3. Scoring, match clock, overtime rules, physics and skill cooldowns are NOT computed here. Feed validated values from your match scripts.

Game-logic integration points
Forward server-validated values from your client wrapper into BindableEvent "SportsMatchCommand" (child of the ScreenGui):
- Fire("SetScoreboard", homeName, awayName, homeScore, awayScore, homeRounds, awayRounds) -- team names, scores, round win counts and automatic draw styling (isDraw highlights the score amber)
- Fire("SetRoundTimer", secondsRemaining, isOvertime) and Fire("SetTimerVisible", isVisible) -- timer text, overtime ("OT") color/prefix and hide/show (also a small corner button via Activated)
- Fire("SetStamina", ratio01) and Fire("SetStaminaRates", drainRate, regenRate) -- stamina bar and adjustable local preview drain/recharge rates
- Fire("SetCooldown", slotIndex, remainingSeconds, totalSeconds) -- 4 cooldown pips with cooldownRings sweep hands and remaining-second labels (slotIndex 1..4)
- Fire("ShowGoalBanner", teamKey, detailText) -- central goal banner slides in via TweenService and auto-switches between homeColor ("home") and awayColor ("away"); honors GuiService.ReducedMotionEnabled
- Fire("SetCompact", isCompactOrNil) -- force or release mobile compact layout (scoreboard collapses to a single 46px top strip; narrow viewports below NARROW_WIDTH=720 auto-enable it)

Local output BindableEvent "SportsMatchLocalEvent" (child of the ScreenGui)
- "SkillPressed" (slotIndex): emitted from the cooldown slot button Activated event. Forward to your server RemoteEvent as an intent only; server must check cooldown, stamina and possession before executing the skill.
- "TimerVisibilityRequested" (isVisible): local hide/show preference. The "Preview Drain" button only animates local bar drain for layout testing; server SetStamina values overwrite it.

Not tested in Studio (local authoring environment only)
- Not executed inside Roblox Studio: goal banner tween path (Back easing from above screen), cooldown ring sweep readability at 4 slots, narrow-screen single-strip alignment of homeLabel/scoreLabel/awayLabel, and gamepad focus order across pip buttons are unverified on device/emulator.
- Static check note: no selene or luau-lsp binary was available locally; run Luau type/lint checks and Studio Play tests (two-team payloads, overtime toggle, rapid goal banners) before shipping.
- Cooldown ring uses a rotating hand over a circular stroke as a lightweight ring-progress indicator; replace with an ImageLabel radial progress asset if you want a filled radial wipe.
