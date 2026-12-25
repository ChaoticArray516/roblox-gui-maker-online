Sandbox World Builder & Blueprint Toolbar (T05)
Slug: sandbox-blueprint-builder

Files
- client.luau: editable LocalScript palette/snap/transform/slot toolbar; builds no parts and writes no DataStores.
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Placement / Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "SandboxBlueprintBuilder" under PlayerGui with ResetOnSpawn=false, IgnoreGuiInset=false and CoreUISafeInsets.
3. Edit PALETTE_ITEMS ({ category, name, icon assetId }), SNAP_STEPS, ROT_STEPS and SLOT_COUNT (re-run script after changing SLOT_COUNT; rows are built at startup).

Game-logic integration
- BindableEvent "BlueprintBuilderLocalEvent" (child of ScreenGui) emits:
  - "PlacementSettingsChanged", { item, snapEnabled, snapStep, rotationAngle, scale }: apply these in your placement controller/ghost preview. PlacementHighlight is a 2D screen-space preview indicator, not a 3D selection box; pair it with your own 3D ghost part or Highlight instance.
  - "BlueprintSlotAction", { action, slot, name }: action is "save", "overwrite", "load" or "delete". Send to your server via your own RemoteEvent; validate slot ownership, quota and serialized part limits server-side.
  - "DragModeChanged", boolean: use this to gate your placement raycast/drag controller so toolbar buttons do not place objects.
- BindableEvent "BlueprintBuilderCommand":
  - Fire("SetSlotState", index, name, occupied) updates NameInput and Save/Overwrite label ONLY after your server confirms persistence. Slots start unoccupied in local UI and are not auto-loaded from DataStore.
  - Fire("SetSelectedItem", name) and Fire("SetDragMode", boolean) sync external controller state.
- Drag mode hides topBar and shows EXIT DRAG MODE pill; screens narrower than NARROW_WIDTH move/expand topBar into a compact responsive row.

Not tested in Roblox Studio
- Not tested in Roblox Studio: narrow topBar button compression (6 controls in one row), TextBox focus vs game controls, palette UIGridLayout scrolling and mobile touch hit targets need Studio/device verification.
- No selene or luau-lsp binary was found locally; run lint/type checks in CI before release.
