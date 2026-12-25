Job Horror Shift Monitor (T08) - Anomaly Checklist UI
Slug: job-horror-shift-monitor

Files
- client.luau: complete LocalScript (UI + local interaction state).
- preview.luau: first 25 lines of client.luau (public docs/signatures only).

Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. The script creates ScreenGui "JobHorrorShiftMonitor" under PlayerGui with ResetOnSpawn=false and CoreUISafeInsets (includes Roblox top bar safe area).
3. Nothing leaves the client automatically; this package contains no ServerScript or ModuleScript.

Game-logic integration points
- BindableEvent "ShiftMonitorCommand" (child of the ScreenGui): fire from your own LocalScript wrapper after receiving server-validated RemoteEvent payloads:
  - :Fire("SetShiftState", "entering" | "running" | "ended")
  - :Fire("SetTaskState", taskIndex, "pending" | "complete" | "skipped")
  - :Fire("SetCollapsed", booleanOrNil) -- nil restores automatic narrow-screen behavior
- ScreenGui attribute "Grade": set gui:SetAttribute("Grade", "S" | "A" | "B" | "C" | "D") from your settlement handler to restyle the grade panel.
- BindableEvent "ShiftMonitorLocalEvent" (child of the ScreenGui): emits "Flag" when a 1.2s hold completes locally, and "Undo" when undone inside the undo window. Forward these to your server RemoteEvent if desired; the server MUST validate cooldown, rate limits and whether any anomaly exists.
- Note: the local cooldown/undo timers and shift clock run for UI feedback only. Your server clock/score stays authoritative.

Not tested in Studio (local authoring environment only)
- Not executed inside Roblox Studio: rendering, CoreUISafeInsets (includes Roblox top bar safe area) on physical notches, multi-touch hold + early release, and gamepad/keyboard Activated paths are untested on device/emulator.
- Hold confirmation uses InputBegan/InputEnded (MouseButton1/Touch) for hold accuracy; standard click buttons (task complete/skip, collapse, undo) use Activated.
- No selene or luau-lsp binary was available locally; Luau type-check/lint and Studio playtest remain to be run by integrator.

Flagged state: after a 1.2s hold completes locally, anomalyFlagged=true and the button shows FLAGGED (with cooldown countdown combined). Undo within the window restores anomalyFlagged=false, clears hold progress and cooldown, and fires Undo.
