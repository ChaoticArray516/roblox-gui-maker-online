P2P Safe Item Trading & Anti-Scam Escrow UI (T14)
Slug: p2p-trading-escrow-ui

Files
- client.luau: complete LocalScript UI (dual offer columns with rarity borders, two-step lock, cancellable confirm countdown, change-reset, decline/timeout with reason).
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Studio setup
1. Put client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "P2PTradingEscrowUI" with ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets and IgnoreGuiInset=false.
3. No item movement, ownership validation, DataStore or currency code is included. ALL item validation and transfer must happen on your server after re-verifying both offers and both lock tokens.

Game-logic integration points
- Child BindableEvent "TradeEscrowCommand" on ScreenGui P2PTradingEscrowUI (drive from your server-replicated RemoteEvents):
  - Fire("SetOfferItems", "me" | "partner", { { name = "Sword", rarity = "Legendary" }, ... }) -- any call on EITHER side calls resetLocks() and emits LockReset.
  - Fire("NotifyOfferChanged") -- for quantity/stat mutations that also reset locks.
  - Fire("SetPartnerLock", boolean) or Fire("SetLockState", myLocked, partnerLocked) -- server-authoritative lock flags. Prefer SetLockState for the local player's flag too, so your server confirms RequestLock before the UI shows locked.
  - Fire("SetPartnerName", displayName)
  - Fire("EndTrade", "completed" | "declined" | "timeout" | "cancelled", reasonString) -- final outcome banner and reasonLabel text come from your server result.
- Child BindableEvent "TradeEscrowLocalEvent" on the same ScreenGui (forward to your server RemoteEvent; server stays authoritative):
  - "RequestLock" (isLockedBool): emitted on Lock/Unlock toggle (myLocked also flips locally for responsive UI; SetLockState reconciles).
  - "ConfirmStarted" (seconds) / "CancelConfirm": fired when the confirm countdown begins or is cancelled via Cancel button (or reset by unlock/item change).
  - "RequestEscrowComplete": fired ONCE when confirmRemaining reaches 0 after both myLocked and partnerLocked were true. Server must re-check locks, item UUIDs and ownership before committing and then push EndTrade.
  - "LockReset" (reason): fired when offer items change and lock states reset to zero; server should invalidate its lock tokens on item mutation regardless of whether the client reports it.
  - "Decline" / "Timeout" (reasonText): fired on Decline Activated or after TRADE_TIMEOUT_SECONDS (180s) of local inactivity. Local timeout only shows a local timeout banner until your server confirms EndTrade; document that to players in your server handler.

Not tested in Studio
- Not tested in Studio or on devices: long item name wrapping in 3x2 slot grids, narrow portrait phone scaling (modal is 0.74 x 0.72 of safe area), rapid lock/unlock + SetOfferItems races with your server, and partner title string replacement when custom SetPartnerName names contain the word LOCKED.
- Local environment had no selene or luau-lsp binary; static Luau type-check/lint and Studio playtest remain for the integrator.
