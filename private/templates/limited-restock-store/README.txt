Limited-Stock Restock & Live Auction Board UI (T03)
Slug: limited-restock-store

Files
- client.luau: editable LocalScript shop/auction interface.
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Placement / Studio setup
1. Place client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "LimitedRestockStore" under PlayerGui with ResetOnSpawn=false, IgnoreGuiInset=false and CoreUISafeInsets.
3. Edit PRODUCTS to set product IDs, display price strings, initial stock, maxStock and dropSeconds. Display strings are not currency objects.

Game-logic integration
- BindableEvent "LimitedRestockCommand" (child of ScreenGui):
  - Fire("SetRestock", remainingSeconds, restockCount): updates NextRestockLabel and RestockCountLabel. A local 1s display ticker interpolates countdowns between server pushes and never changes stock.
  - Fire("SetProductStock", productIndex1Based, stock, maxStock, optionalDropSeconds): updates PriceLabel/StockLabel/CountdownLabel columns and SOLD OUT styling. Product stock is never decremented by clicking Buy.
  - Fire("SetAuction", highestBid, highBidder): sets current highest bid and bidder.
  - Fire("PushBidFeed", bidsArray): renders up to MAX_BID_FEED (5) { bidder=..., amount=... } rows.
  - Fire("SetBidState", state, detail): presets "ready", "cooldown", "insufficient_funds" and "outbid" styles. After server responds to a bid, push the authoritative state (especially to clear local cooldown on success/failure).
- BindableEvent "LimitedRestockLocalEvent" emits "BuyRequested", productId and "BidRequested", highestBid+1 hint. Bridge to your own RemoteEvents. Server must validate currency, stock, bid minimums, outbid races and cooldowns, and use PromptProductPurchase only in your own purchase flow if selling for Robux (not included here).

Not tested in Roblox Studio
- Not tested in Roblox Studio: narrow-screen 3-column card text fit, auction feed overflow, color contrast of sold-out transparency and touch/gamepad Activated behavior need Studio playtesting.
- No selene or luau-lsp binary was found locally; run static analysis in your own environment.
