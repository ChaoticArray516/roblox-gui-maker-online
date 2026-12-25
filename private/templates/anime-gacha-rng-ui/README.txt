Anime Gacha RNG Roll & Pity System UI (T02)
Slug: anime-gacha-rng-ui

Files
- client.luau: complete editable LocalScript UI; no RNG, rate tables or economy logic.
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Placement / Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "AnimeGachaRNG" under PlayerGui with ResetOnSpawn=false, IgnoreGuiInset=false and CoreUISafeInsets.
3. Edit RARITY_ORDER, rarityColors, REVEAL_SOUND_ID and banner text near the top/config or helper sections. Leave REVEAL_SOUND_ID empty until you supply a permitted sound asset.

Game-logic integration
- BindableEvent "AnimeGachaCommand" (child of ScreenGui):
  - Fire("ShowResults", resultsArray): each entry { name = "...", rarity = "Rare"|"Epic"|"Legendary"|"Secret" } (custom rarities render with default color and rank 0). Results are copied, sorted by rarity for display and cached for the last HISTORY_LIMIT history lines.
  - Fire("SetPity", currentPulls, hardPityLimit): displays current pity and remaining pulls.
  - Fire("SetCurrencies", tickets, currency): populates TicketLabel and CurrencyLabel slots.
  - Fire("SetHistoryVisible", boolean): toggles the history panel.
- BindableEvent "AnimeGachaLocalEvent" fires "RollRequested", 1 or 10. Bridge this to your own RemoteEvent wrapper. Your server must roll RNG, validate funds/pity, update DataStores and return both ShowResults and updated SetPity/SetCurrencies values. The UI never increments pity or deducts currency on click.

Not tested in Roblox Studio
- Not tested in Roblox Studio: 10-card grid legibility on small phone screens, Back-ease UIScale reveal, GlowLayer overlap, sound asset permissions and touch/gamepad Activated navigation require Studio/device testing.
- No selene or luau-lsp binary was available locally; run lint/type checks in your toolchain.
