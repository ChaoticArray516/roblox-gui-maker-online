-- P2P Safe Item Trading & Anti-Scam Escrow UI (T14) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: two-column trade UI, lock badges, countdown and decline/timeout flows; item validation and transfer MUST run on your server.
-- Config: CONFIRM_COUNTDOWN = 3 (seconds of final countdown after both offers are locked; cancellable with Cancel).
-- Config: TRADE_TIMEOUT_SECONDS = 180 (seconds of inactivity before the local UI shows a timeout banner and emits Timeout).
-- Config: SLOTS_PER_SIDE = 6 (maximum item slots rendered in each offer column).
-- Public BindableEvent: child "TradeEscrowCommand" of the ScreenGui accepts authoritative state pushes from your client bridge.
-- Fire("SetOfferItems", "me" | "partner", itemsTable): items are {name=..., rarity="Common"|"Rare"|"Epic"|"Legendary"}; resets all locks.
-- Fire("SetPartnerLock", isLocked) or Fire("SetLockState", myLocked, partnerLocked): authoritative lock flags from your server.
-- Fire("SetPartnerName", displayName): sets partner column heading.
-- Fire("EndTrade", outcome, reason): server-driven finish with outcome "completed" | "declined" | "timeout" | "cancelled" and reason text.
-- Public output BindableEvent: child "TradeEscrowLocalEvent" emits intents for your server bridge (never moves items itself).
-- Output "RequestLock" (isLocked) / "RequestUnlock": local player pressed Lock or Unlock; server validates and echoes SetLockState.
-- Output "CancelConfirm": local player cancelled the confirmation countdown (cancel state also sent when countdown cancels).
-- Output "RequestEscrowComplete": fired ONCE when confirmation countdown reaches 0; server must verify both locks and ownership.
-- Output "Decline" and "Timeout" (reasonText): emitted on decline click or local inactivity timeout.
-- Change-reset contract: SetOfferItems on EITHER side (or NotifyOfferChanged) calls resetLocks(), zeroing both lock flags and countdown.
-- Two-step contract: Lock step sets lock flags; Confirm button is enabled (canConfirm) ONLY when myLocked and partnerLocked are both true.
-- Countdown contract: confirmRemaining counts down locally for UI only; RequestEscrowComplete is a request, not proof of trade success.
-- Layout contract: UDim2 sizing, ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false), rarity UIStroke borders.
-- Input contract: Lock, Confirm, Cancel and Decline buttons all use Activated so mouse, touch and gamepad share behavior.
-- Cleanup contract: all RBXScriptConnection objects and task threads are disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn/task.wait/task.delay only; properties are assigned before Parent via make().
-- Dependencies: Roblox Players service only; no RemoteEvents, DataStores or item-moving code included.
-- Public signature recap: Command SetOfferItems / SetLockState / SetPartnerLock / SetPartnerName / EndTrade.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local CONFIRM_COUNTDOWN = 3
local TRADE_TIMEOUT_SECONDS = 180
local SLOTS_PER_SIDE = 6
local RARITY_COLORS = {
	Common = Color3.fromRGB(148, 163, 184), Uncommon = Color3.fromRGB(74, 222, 128),
	Rare = Color3.fromRGB(56, 189, 248), Epic = Color3.fromRGB(192, 132, 252),
	Legendary = Color3.fromRGB(250, 204, 21),
}

local connections: { RBXScriptConnection } = {}
local threads: { thread } = {}
local alive = true
local function track(c: RBXScriptConnection): RBXScriptConnection
	table.insert(connections, c)
	return c
end
local function make(className: string, props: { [string]: any }, parent: Instance): Instance
	local inst = Instance.new(className)
	for k, v in pairs(props) do (inst :: any)[k] = v end
	inst.Parent = parent
	return inst
end
local function corner(parent: Instance, r: number)
	make("UICorner", { CornerRadius = UDim.new(0, r) }, parent)
end

local oldGui = playerGui:FindFirstChild("P2PTradingEscrowUI")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "P2PTradingEscrowUI"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local commandEvent = make("BindableEvent", { Name = "TradeEscrowCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "TradeEscrowLocalEvent" }, gui)

local modal = make("Frame", { Size = UDim2.new(0.74, 0, 0.72, 0), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.5, 0), BackgroundColor3 = Color3.fromRGB(15, 23, 42), BorderSizePixel = 0 }, gui)
corner(modal, 14)
local titleLabel = make("TextLabel", { Size = UDim2.new(1, -32, 0, 28), Position = UDim2.new(0, 16, 0, 10), BackgroundTransparency = 1, Text = "SAFE P2P TRADE ESCROW", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextSize = 17 }, modal)
local statusBanner = make("Frame", { Size = UDim2.new(0.94, 0, 0, 38), Position = UDim2.new(0.03, 0, 0, 44), BackgroundColor3 = Color3.fromRGB(30, 41, 59), BorderSizePixel = 0 }, modal)
corner(statusBanner, 8)
local reasonLabel = make("TextLabel", { Size = UDim2.new(1, -16, 1, 0), Position = UDim2.new(0, 8, 0, 0), BackgroundTransparency = 1, Text = "Review items. Both players must lock before confirming.", TextColor3 = Color3.fromRGB(226, 232, 240), Font = Enum.Font.GothamBold, TextSize = 13, TextWrapped = true }, statusBanner)

local myOfferColumn = make("Frame", { Name = "MyOfferColumn", Size = UDim2.new(0.45, 0, 0.54, 0), Position = UDim2.new(0.04, 0, 0, 92), BackgroundTransparency = 1 }, modal)
local partnerOfferColumn = make("Frame", { Name = "PartnerOfferColumn", Size = UDim2.new(0.45, 0, 0.54, 0), Position = UDim2.new(0.51, 0, 0, 92), BackgroundTransparency = 1 }, modal)
local myLockBadge = make("TextLabel", { Size = UDim2.new(0.5, 0, 0, 26), BackgroundTransparency = 1, Text = "YOUR OFFER: UNLOCKED", TextColor3 = Color3.fromRGB(250, 204, 21), Font = Enum.Font.GothamBold, TextSize = 12, TextXAlignment = Enum.TextXAlignment.Left }, myOfferColumn)
local partnerTitle = make("TextLabel", { Size = UDim2.new(1, 0, 0, 26), BackgroundTransparency = 1, Text = "PARTNER OFFER: UNLOCKED", TextColor3 = Color3.fromRGB(148, 163, 184), Font = Enum.Font.GothamBold, TextSize = 12, TextXAlignment = Enum.TextXAlignment.Left }, partnerOfferColumn)
local myOfferList = make("Frame", { Size = UDim2.new(1, 0, 1, -30), Position = UDim2.new(0, 0, 0, 30), BackgroundTransparency = 1 }, myOfferColumn)
local partnerOfferList = make("Frame", { Size = UDim2.new(1, 0, 1, -30), Position = UDim2.new(0, 0, 0, 30), BackgroundTransparency = 1 }, partnerOfferColumn)

local function makeSlotGrid(parentFrame: Instance): { Frame }
	local slots: { Frame } = {}
	for i = 1, SLOTS_PER_SIDE do
		local col = (i - 1) % 3
		local row = math.floor((i - 1) / 3)
		local slot = make("Frame", { Size = UDim2.new(0.32, -4, 0.47, 0), Position = UDim2.new(col * 0.34, 0, row * 0.51, 0), BackgroundColor3 = Color3.fromRGB(30, 41, 59), BorderSizePixel = 0 }, parentFrame)
		corner(slot, 8)
		make("UIStroke", { Color = RARITY_COLORS.Common, Thickness = 2 }, slot)
		make("TextLabel", { Name = "ItemName", Size = UDim2.new(1, -8, 1, -8), Position = UDim2.new(0, 4, 0, 4), BackgroundTransparency = 1, Text = "Empty", TextColor3 = Color3.fromRGB(148, 163, 184), Font = Enum.Font.GothamBold, TextSize = 11, TextWrapped = true }, slot)
		slots[i] = slot :: Frame
	end
	return slots
end
local mySlotFrames = makeSlotGrid(myOfferList)
local partnerSlotFrames = makeSlotGrid(partnerOfferList)

local lockButton = make("TextButton", { Size = UDim2.new(0.29, 0, 0, 40), Position = UDim2.new(0.04, 0, 1, -108), BackgroundColor3 = Color3.fromRGB(37, 99, 235), Text = "1. LOCK MY OFFER", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, modal)
local confirmButton = make("TextButton", { Size = UDim2.new(0.34, 0, 0, 40), Position = UDim2.new(0.34, 0, 1, -108), BackgroundColor3 = Color3.fromRGB(22, 163, 74), Text = "2. CONFIRM (BOTH LOCK)", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, modal)
local cancelButton = make("TextButton", { Size = UDim2.new(0.25, 0, 0, 40), Position = UDim2.new(0.69, 0, 1, -108), BackgroundColor3 = Color3.fromRGB(100, 116, 139), Text = "CANCEL TIMER", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, modal)
local declineButton = make("TextButton", { Size = UDim2.new(0.92, 0, 0, 36), Position = UDim2.new(0.04, 0, 1, -56), BackgroundColor3 = Color3.fromRGB(185, 28, 28), Text = "DECLINE TRADE", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 13, BorderSizePixel = 0 }, modal)
for _, b in ipairs({ lockButton, confirmButton, cancelButton, declineButton }) do corner(b, 8) end

local myLocked = false
local partnerLocked = false
local confirmRemaining = 0
local tradeState = "open"
local idleSeconds = 0
local canConfirm = false
local partnerBaseName = "PARTNER OFFER"

local function renderLocks()
	canConfirm = myLocked and partnerLocked and tradeState == "open" and confirmRemaining <= 0
	myLockBadge.Text = (myLocked and "YOUR OFFER: LOCKED" or "YOUR OFFER: UNLOCKED")
	myLockBadge.TextColor3 = myLocked and Color3.fromRGB(74, 222, 128) or Color3.fromRGB(250, 204, 21)
	partnerTitle.Text = partnerBaseName .. ": " .. (partnerLocked and "LOCKED" or "UNLOCKED")
	lockButton.Text = myLocked and "UNLOCK MY OFFER" or "1. LOCK MY OFFER"
	confirmButton.BackgroundTransparency = canConfirm and 0 or 0.55
	if confirmRemaining <= 0 and tradeState == "open" then
		confirmButton.Text = canConfirm and ("2. CONFIRM NOW") or "2. LOCK BOTH SIDES FIRST"
	end
end

local function resetLocks()
	myLocked = false
	partnerLocked = false
	confirmRemaining = 0
	idleSeconds = 0
	renderLocks()
end

local function populateSlots(slotFrames: { Frame }, items: any)
	for i = 1, SLOTS_PER_SIDE do
		local slot = slotFrames[i]
		local lbl = slot:FindFirstChild("ItemName") :: TextLabel
		local item = type(items) == "table" and items[i] or nil
		if item then
			lbl.Text = tostring(item.name or "Item")
			local r = RARITY_COLORS[tostring(item.rarity)] or RARITY_COLORS.Common
			;(slot:FindFirstChildOfClass("UIStroke") :: UIStroke).Color = r
			lbl.TextColor3 = r
		else
			lbl.Text = "Empty"
			lbl.TextColor3 = Color3.fromRGB(148, 163, 184)
			;(slot:FindFirstChildOfClass("UIStroke") :: UIStroke).Color = RARITY_COLORS.Common
		end
	end
end

local function finishTrade(outcome: string, reasonText: string)
	tradeState = outcome
	confirmRemaining = 0
	reasonLabel.Text = string.upper(outcome) .. ": " .. reasonText
	reasonLabel.TextColor3 = outcome == "completed" and Color3.fromRGB(74, 222, 128) or Color3.fromRGB(252, 165, 165)
	confirmButton.Text = string.upper(outcome)
	confirmButton.BackgroundTransparency = 0.55
	lockButton.BackgroundTransparency = 0.55
end

track(lockButton.Activated:Connect(function()
	if tradeState ~= "open" then return end
	myLocked = not myLocked
	if not myLocked then confirmRemaining = 0 end
	idleSeconds = 0
	renderLocks()
	notifyEvent:Fire("RequestLock", myLocked)
end))
track(confirmButton.Activated:Connect(function()
	if not canConfirm then return end
	confirmRemaining = CONFIRM_COUNTDOWN
	confirmButton.Text = "CONFIRMING... " .. tostring(math.ceil(confirmRemaining)) .. "s"
	notifyEvent:Fire("ConfirmStarted", CONFIRM_COUNTDOWN)
end))
track(cancelButton.Activated:Connect(function()
	if confirmRemaining <= 0 then return end
	confirmRemaining = 0
	idleSeconds = 0
	renderLocks()
	notifyEvent:Fire("CancelConfirm")
end))
track(declineButton.Activated:Connect(function()
	if tradeState ~= "open" then return end
	finishTrade("declined", "Declined by you; awaiting server confirmation.")
	notifyEvent:Fire("Decline")
end))

track(commandEvent.Event:Connect(function(action: string, ...: any)
	local a, b = ...
	if action == "SetOfferItems" then
		if a == "me" then populateSlots(mySlotFrames, b) elseif a == "partner" then populateSlots(partnerSlotFrames, b) end
		resetLocks()
		if tradeState == "open" then reasonLabel.Text = "Offer items changed: both lock states reset to zero." end
		notifyEvent:Fire("LockReset", "Offer items changed")
	elseif action == "NotifyOfferChanged" then
		resetLocks()
		notifyEvent:Fire("LockReset", "Offer modified")
	elseif action == "SetPartnerLock" then
		partnerLocked = a == true
		if not partnerLocked then confirmRemaining = 0 end
		renderLocks()
	elseif action == "SetLockState" then
		myLocked = a == true
		partnerLocked = b == true
		if not (myLocked and partnerLocked) then confirmRemaining = 0 end
		renderLocks()
	elseif action == "SetPartnerName" then
		partnerBaseName = string.upper(tostring(a or "PARTNER")) .. " OFFER"
		renderLocks()
	elseif action == "EndTrade" then
		finishTrade(tostring(a or "cancelled"), tostring(b or "Session ended."))
	end
end))

renderLocks()
table.insert(threads, task.spawn(function()
	while alive do
		task.wait(0.1)
		if tradeState == "open" then
			idleSeconds = idleSeconds + 0.1
			if confirmRemaining > 0 then
				confirmRemaining = math.max(0, confirmRemaining - 0.1)
				confirmButton.Text = confirmRemaining > 0 and ("CONFIRMING... " .. string.format("%.1f", confirmRemaining) .. "s (or Cancel)") or "CHECKING..."
				if confirmRemaining <= 0 then
					canConfirm = false
					confirmButton.Text = "AWAITING SERVER..."
					notifyEvent:Fire("RequestEscrowComplete")
				end
			elseif idleSeconds >= TRADE_TIMEOUT_SECONDS then
				finishTrade("timeout", "No activity for " .. TRADE_TIMEOUT_SECONDS .. "s; local UI timed out.")
				notifyEvent:Fire("Timeout", reasonLabel.Text)
			end
		end
	end
end))

track(gui.Destroying:Connect(function()
	alive = false
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
