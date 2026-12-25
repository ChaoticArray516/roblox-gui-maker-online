Physics Sandbox & Ragdoll Spawner Menu (T04)
Slug: physics-ragdoll-spawner

Files
- client.luau: editable LocalScript spawner parameter panel; creates no characters, parts or constraints.
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Placement / Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "PhysicsRagdollSpawner" with BottomDrawer panel, ResetOnSpawn=false, IgnoreGuiInset=false and CoreUISafeInsets.
3. Edit CATALOG (ragdoll/prop/physics arrays) and SLIDER_DEFS (mass, gravity, force, size min/max/step/value) directly.

Game-logic integration
- BindableEvent "PhysicsSpawnerCommand" (child of ScreenGui):
  - Fire("AddItem", category, name) / Fire("RemoveItem", category, name) updates the catalog list.
  - Fire("SetSlider", key, value) clamps and steps a slider value.
  - Fire("SetSpawnState", "ready"|"cooldown"|"failed", detailOrSeconds): external systems can report spawn failure reason or server cooldown. Pass the reason string as the second argument for "failed", or cooldown seconds for "cooldown", e.g. Fire("SetSpawnState", "failed", "limit reached") or Fire("SetSpawnState", "cooldown", 2).
  - Fire("SetCollapsed", booleanOrNil): manual bottom-drawer state (nil releases to default responsive state).
- BindableEvent "PhysicsSpawnerLocalEvent" fires:
  - "SpawnRequested", { category, item, mass, gravity, force, size }: connect to your own server RemoteEvent wrapper. Server must validate permissions/rate limits and instantiate physics objects itself.
  - "ClearRequested": optional hook for your own clear-objects flow; template does not delete workspace objects.
- Presets (3 slots) are held in the `presets` Lua table in memory only and are lost when the player leaves; they are not DataStore saves. Slider track click steps upward by one step; use - / + for exact stepping.

Not tested in Roblox Studio
- Not tested in Roblox Studio: bottom-drawer expansion overlap on landscape phones, ScrollingFrame canvas sizing, ViewportSizeChanged wiring and gamepad focus navigation need Studio playtests.
- No selene or luau-lsp executable was found locally; run linter/type checker before shipping.
