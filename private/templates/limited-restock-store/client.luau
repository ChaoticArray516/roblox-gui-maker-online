-- Limited-Stock Restock & Live Auction Board UI (T03) - editable LocalScript UI layer.
-- Placement: StarterPlayerScripts or StarterGui as a LocalScript.
-- Public scope: local display and button feedback only; stock, bids and balances belong to your server.
-- Config: PRODUCTS array seeds item id, name, priceText, stock, maxStock and dropSeconds for cards.
-- Config: MAX_BID_FEED = 5 (exact number of recent auction bid rows displayed).
-- Config: BID_COOLDOWN = 2 (local anti-spam button cooldown seconds after clicking Bid).
-- Public interface: BindableEvent "LimitedRestockCommand" child of the ScreenGui receives server updates.
-- Command: Fire("SetRestock", remainingSeconds, restockCount) sets next restock countdown and cycle count.
-- Command: Fire("SetProductStock", productIndex, stock, maxStock, optionalDropSeconds) updates one card.
-- Command: Fire("SetAuction", highestBid, highBidder) updates current highest bid and bidder labels.
-- Command: Fire("PushBidFeed", bidsArray) replaces recent bids with up to 5 { bidder=..., amount=... } rows.
-- Command: Fire("SetBidState", state, detail) where state is "ready", "cooldown", "insufficient_funds" or "outbid".
-- Public interface: BindableEvent "LimitedRestockLocalEvent" emits "BuyRequested", productId.
-- Public interface: LocalEvent also emits "BidRequested", minimumNextBidHint (server still validates bid).
-- Reusable card contract: every product card exposes PriceLabel, StockLabel and CountdownLabel columns.
-- Sold-out contract: stock <= 0 switches stock text to SOLD OUT, greys card accents and marks buy button out.
-- Auction contract: highest/bidder come only from SetAuction; bid feed is presentation cache, not a ledger.
-- Failure contract: SetBidState renders insufficient funds or outbid explanations without inventing balances.
-- Countdown contract: local 1s ticker animates server-supplied numbers between pushes; never mutates stock.
-- Layout contract: UDim2 responsive card/auction columns, ResetOnSpawn=false and CoreUISafeInsets bounds.
-- Interaction contract: Activated on all buttons, task.wait/task.spawn/task.delay and full cleanup on Destroying.
-- Dependencies: Players only; no MarketplaceService prompts, DataStore writes or automatic RemoteEvent calls.
-- Server contract: bridge validated server pushes into LimitedRestockCommand from your own LocalScript.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
local MAX_BID_FEED, BID_COOLDOWN = 5, 2
local PRODUCTS = {
	{ id = "mythic_crate", name = "Mythic Crate", priceText = "12,500", stock = 12, maxStock = 50, dropSeconds = 272 },
	{ id = "neon_wings", name = "Cyber Wings", priceText = "45,000", stock = 3, maxStock = 20, dropSeconds = 272 },
	{ id = "void_brew", name = "Void Brew", priceText = "8,000", stock = 0, maxStock = 100, dropSeconds = 272 },
}

local gui = Instance.new("ScreenGui")
gui.Name, gui.ResetOnSpawn, gui.IgnoreGuiInset = "LimitedRestockStore", false, false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.Parent = playerGui
local commandEvent = Instance.new("BindableEvent")
commandEvent.Name, commandEvent.Parent = "LimitedRestockCommand", gui
local localEvent = Instance.new("BindableEvent")
localEvent.Name, localEvent.Parent = "LimitedRestockLocalEvent", gui

local function build(className, props, parent)
	local obj = Instance.new(className)
	for key, value in pairs(props or {}) do obj[key] = value end
	obj.Parent = parent
	return obj
end
local function label(parent, text, size, pos, bg)
	local l = build("TextLabel", { Size = size, Position = pos, BackgroundColor3 = bg or Color3.fromRGB(30, 41, 59),
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextScaled = true, Text = text }, parent)
	build("UICorner", { CornerRadius = UDim.new(0, 8) }, l)
	return l
end
local function button(parent, text, size, pos, bg)
	local b = build("TextButton", { Size = size, Position = pos, BackgroundColor3 = bg, AutoButtonColor = true,
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextScaled = true, Text = text }, parent)
	build("UICorner", { CornerRadius = UDim.new(0, 8) }, b)
	return b
end

local root = build("Frame", { Size = UDim2.new(0.84, 0, 0.72, 0), Position = UDim2.new(0.08, 0, 0.14, 0),
	BackgroundColor3 = Color3.fromRGB(15, 23, 42) }, gui)
build("UICorner", { CornerRadius = UDim.new(0, 16) }, root)
label(root, "LIMITED STOCK MERCHANT", UDim2.new(0.4, 0, 0.08, 0), UDim2.new(0.03, 0, 0.03, 0), Color3.fromRGB(15, 23, 42))
local NextRestockLabel = label(root, "NEXT RESTOCK --:--", UDim2.new(0.28, 0, 0.08, 0), UDim2.new(0.43, 0, 0.03, 0), Color3.fromRGB(245, 158, 11))
NextRestockLabel.TextColor3 = Color3.fromRGB(15, 23, 42)
local RestockCountLabel = label(root, "Restocks: 0", UDim2.new(0.22, 0, 0.08, 0), UDim2.new(0.74, 0, 0.03, 0))

local cardsRow = build("Frame", { Size = UDim2.new(0.94, 0, 0.52, 0), Position = UDim2.new(0.03, 0, 0.14, 0),
	BackgroundTransparency = 1 }, root)
local cardRefs = {}
for i, item in ipairs(PRODUCTS) do
	local card = build("Frame", { Name = "ProductCard" .. i, Size = UDim2.new(0.325, 0, 1, 0),
		Position = UDim2.new((i - 1) * 0.338, 0, 0, 0), BackgroundColor3 = Color3.fromRGB(30, 41, 59) }, cardsRow)
	build("UICorner", { CornerRadius = UDim.new(0, 12) }, card)
	label(card, item.name, UDim2.new(0.88, 0, 0.18, 0), UDim2.new(0.06, 0, 0.05, 0), Color3.fromRGB(51, 65, 85))
	local PriceLabel = label(card, "", UDim2.new(0.3, 0, 0.14, 0), UDim2.new(0.05, 0, 0.31, 0), Color3.fromRGB(45, 65, 90))
	local StockLabel = label(card, "", UDim2.new(0.3, 0, 0.14, 0), UDim2.new(0.35, 0, 0.31, 0), Color3.fromRGB(45, 65, 90))
	local CountdownLabel = label(card, "", UDim2.new(0.28, 0, 0.14, 0), UDim2.new(0.66, 0, 0.31, 0), Color3.fromRGB(45, 65, 90))
	local stockBarBg = build("Frame", { Size = UDim2.new(0.88, 0, 0.06, 0), Position = UDim2.new(0.06, 0, 0.52, 0),
		BackgroundColor3 = Color3.fromRGB(15, 23, 42) }, card)
	local stockFill = build("Frame", { Size = UDim2.new(0.5, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(56, 189, 248) }, stockBarBg)
	local statusStamp = label(card, "", UDim2.new(0.88, 0, 0.13, 0), UDim2.new(0.06, 0, 0.61, 0), Color3.fromRGB(15, 23, 42))
	local buyBtn = button(card, "BUY", UDim2.new(0.88, 0, 0.17, 0), UDim2.new(0.06, 0, 0.78, 0), Color3.fromRGB(34, 197, 94))
	cardRefs[i] = { item = item, card = card, PriceLabel = PriceLabel, StockLabel = StockLabel,
		CountdownLabel = CountdownLabel, stockFill = stockFill, statusStamp = statusStamp, buyBtn = buyBtn }
end

local auctionPanel = build("Frame", { Size = UDim2.new(0.94, 0, 0.29, 0), Position = UDim2.new(0.03, 0, 0.68, 0),
	BackgroundColor3 = Color3.fromRGB(20, 30, 50) }, root)
local HighestBidLabel = label(auctionPanel, "Highest: --", UDim2.new(0.38, 0, 0.22, 0), UDim2.new(0.02, 0, 0.05, 0), Color3.fromRGB(51, 65, 85))
local HighBidderLabel = label(auctionPanel, "Leader: --", UDim2.new(0.38, 0, 0.22, 0), UDim2.new(0.02, 0, 0.29, 0), Color3.fromRGB(51, 65, 85))
local BidStateLabel = label(auctionPanel, "Bid status: ready", UDim2.new(0.38, 0, 0.2, 0), UDim2.new(0.02, 0, 0.53, 0), Color3.fromRGB(15, 23, 42))
local BidButton = button(auctionPanel, "PLACE BID", UDim2.new(0.38, 0, 0.21, 0), UDim2.new(0.02, 0, 0.76, 0), Color3.fromRGB(16, 185, 129))
local bidRows = {}
for i = 1, MAX_BID_FEED do
	local BidFeedRow = label(auctionPanel, "Bid #" .. i .. ": --", UDim2.new(0.55, 0, 0.16, 0),
		UDim2.new(0.43, 0, 0.04 + (i - 1) * 0.185, 0), Color3.fromRGB(30, 41, 59))
	bidRows[i] = BidFeedRow
end

local restockRemaining, restockCount = 299, 0
local highestBid, bidState, bidCooldown = 0, "ready", 0
local connections, threads, alive = {}, {}, true
local function fmtTime(seconds)
	seconds = math.max(0, math.floor(seconds))
	return string.format("%02d:%02d", math.floor(seconds / 60), seconds % 60)
end
local function renderProduct(ref)
	local item = ref.item
	local soldOut = item.stock <= 0
	ref.PriceLabel.Text = "Price\n" .. item.priceText
	ref.StockLabel.Text = soldOut and "SOLD OUT" or string.format("Left\n%d/%d", item.stock, item.maxStock)
	ref.CountdownLabel.Text = "Drop\n" .. fmtTime(item.dropSeconds or restockRemaining)
	ref.stockFill.Size = UDim2.new(math.clamp(item.stock / math.max(1, item.maxStock), 0, 1), 0, 1, 0)
	ref.statusStamp.Text = soldOut and "SOLD OUT — awaiting server restock" or "Limited allocation (server verified)"
	ref.buyBtn.Text = soldOut and "OUT OF STOCK" or ("BUY  " .. item.priceText)
	ref.buyBtn.BackgroundColor3 = soldOut and Color3.fromRGB(71, 85, 105) or Color3.fromRGB(34, 197, 94)
	ref.card.BackgroundTransparency = soldOut and 0.3 or 0
end
local function renderAll() for _, ref in ipairs(cardRefs) do renderProduct(ref) end end
local function setBidState(state, detail)
	bidState = state or "ready"
	if bidState == "cooldown" and type(detail) == "number" then bidCooldown = detail end
	local messages = { ready = "Bid status: ready", cooldown = string.format("Bid cooling down (%.1fs)", math.max(0, bidCooldown)),
		insufficient_funds = "FAILED: insufficient funds (server)", outbid = "FAILED: outbid by another player" }
	BidStateLabel.Text = (messages[bidState] or "Bid status: " .. bidState) .. (detail and (" • " .. tostring(detail)) or "")
	BidButton.BackgroundColor3 = bidState == "ready" and Color3.fromRGB(16, 185, 129)
		or (bidState == "insufficient_funds" or bidState == "outbid") and Color3.fromRGB(185, 45, 65) or Color3.fromRGB(100, 116, 139)
	BidButton.Text = bidState == "cooldown" and string.format("COOLDOWN %.1fs", math.max(0, bidCooldown)) or "PLACE BID"
end
local function applyCommand(action, a, b, c, d)
	if action == "SetRestock" then restockRemaining, restockCount = tonumber(a) or 0, tonumber(b) or restockCount
	elseif action == "SetProductStock" then
		local ref = cardRefs[tonumber(a) or 1]
		if ref then ref.item.stock, ref.item.maxStock = tonumber(b) or 0, tonumber(c) or ref.item.maxStock
			if d ~= nil then ref.item.dropSeconds = tonumber(d) end; renderProduct(ref) end
	elseif action == "SetAuction" then
		highestBid = tonumber(a) or 0
		HighestBidLabel.Text, HighBidderLabel.Text = "Highest: " .. tostring(a), "Leader: " .. tostring(b)
	elseif action == "PushBidFeed" and type(a) == "table" then
		for i = 1, MAX_BID_FEED do
			local entry = a[i]
			bidRows[i].Text = entry and string.format("%s  •  %s", tostring(entry.bidder), tostring(entry.amount)) or ("Bid #" .. i .. ": --")
		end
	elseif action == "SetBidState" then setBidState(a, b) end
end
renderAll()
NextRestockLabel.Text = "NEXT RESTOCK " .. fmtTime(restockRemaining)
RestockCountLabel.Text = "Restocks: " .. restockCount
for i, ref in ipairs(cardRefs) do
	table.insert(connections, ref.buyBtn.Activated:Connect(function() localEvent:Fire("BuyRequested", ref.item.id) end))
end
table.insert(connections, BidButton.Activated:Connect(function()
	if bidState ~= "ready" then return end
	localEvent:Fire("BidRequested", highestBid + 1)
	bidCooldown = BID_COOLDOWN
	setBidState("cooldown")
end))
table.insert(connections, commandEvent.Event:Connect(applyCommand))
table.insert(threads, task.spawn(function()
	while alive and gui.Parent do
		task.wait(1)
		if not alive then break end
		restockRemaining = math.max(0, restockRemaining - 1)
		NextRestockLabel.Text = "NEXT RESTOCK " .. fmtTime(restockRemaining)
		RestockCountLabel.Text = "Restocks: " .. restockCount
		if bidCooldown > 0 then bidCooldown = math.max(0, bidCooldown - 1); if bidState == "cooldown" and bidCooldown == 0 then setBidState("ready") else setBidState(bidState) end end
		for _, ref in ipairs(cardRefs) do ref.item.dropSeconds = math.max(0, (ref.item.dropSeconds or 0) - 1); renderProduct(ref) end
	end
end))
gui.Destroying:Connect(function()
	alive = false
	for _, conn in ipairs(connections) do conn:Disconnect() end
	for _, th in ipairs(threads) do if coroutine.status(th) ~= "dead" then task.cancel(th) end end
end)
