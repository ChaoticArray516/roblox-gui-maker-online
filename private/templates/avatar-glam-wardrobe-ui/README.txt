Avatar Glam, Makeup & Emote Studio Wardrobe (T13)
Slug: avatar-glam-wardrobe-ui

Files
- client.luau: complete LocalScript UI (outfit categories, makeup swatches + opacity slider, emote list + preview, saved looks, rotating runway stage).
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Studio setup
1. Put client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "AvatarGlamWardrobeUI" with ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets and IgnoreGuiInset=false.
3. The left Frame named "RunwayStage" is an empty container you can parent a ViewportFrame or WorldModel into for 3D avatar try-on rendering. The bottom marker rotation is only a local UI indicator.

Game-logic integration points
- Child BindableEvent "WardrobeCommand" on ScreenGui AvatarGlamWardrobeUI:
  - Fire("SetCatalog", "Headwear" | "HairColor" | "Tops" | "Accessories", { "ItemA", "ItemB", ... })
  - Fire("SetSavedLooks", { { name = "Daily", items = { Headwear = "Beret" } }, ... }) -- hydrate from your DataStore loader after PlayerAdded
  - Fire("SetRunwaySpin", boolean)
- Child BindableEvent "WardrobeLocalEvent" on the same ScreenGui (wire to your own apply and persistence functions; server remains authoritative over owned items and saved data):
  - "SelectItem" (category, itemName): apply accessories/clothing/hair color in your character customization scripts after validating ownership.
  - "MakeupPreview" (color3, opacity01): makeup color + opacity slider value (0..1); map to your own decal/SurfaceAppearance tinting or face preset system.
  - "EmotePreview" (emoteName): emitted when an emote row or the Preview button is Activated; play the AnimationTrack on the local player's Animator in your listener.
  - "SaveLook" (lookName, itemsTable): persists locally in savedLooks for the session AND fires this intent; send to your server RemoteEvent + DataStoreService if looks must survive rejoin.
  - "ApplyLook" (lookName, itemsTable) and "DeleteLook" (lookName): emitted on Wear and Del row buttons. DeleteLook also removes the row locally. Note: session-local row removal happens immediately for responsiveness; if your DataStore delete fails on the server, re-push SetSavedLooks to reconcile.
- Note: the script never touches HumanoidDescription, accessories, Animator or DataStoreService itself, so no avatar or economy state is forged.

Not tested in Studio
- Not tested in Studio or on devices: opacity slider drag on multi-touch screens vs scrolling/clicking, TextBox name input with mobile keyboard, narrow-screen layout crowding (panel fixed internal Y positions assume >=500px tall viewport), and RunwayStage ViewportFrame embedding are unverified.
- Local environment had no selene or luau-lsp binary; static Luau type-check/lint and Studio playtest remain for the integrator.
