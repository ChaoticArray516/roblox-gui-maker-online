-- Anime Gacha RNG Roll & Pity System UI (T02) - editable LocalScript presentation layer.
-- Placement: StarterPlayerScripts or StarterGui as a LocalScript.
-- Public scope: renders server-supplied results only; never rolls RNG, calculates odds or spends currency.
-- Config: RARITY_ORDER maps rarity names ("Rare", "Epic", "Legendary", "Secret") to sort/reveal rank.
-- Config: REVEAL_SOUND_ID = "" (replace with your licensed Roblox sound asset id; empty plays nothing).
-- Config: HISTORY_LIMIT = 20 (maximum local history rows retained for display).
-- Public interface: BindableEvent "AnimeGachaCommand" child of the ScreenGui receives display commands.
-- Command: Fire("ShowResults", resultsArray) where each item is { name = string, rarity = string }.
-- Command: Fire("SetPity", currentPulls, hardPityLimit) renders current count and remaining pulls.
-- Command: Fire("SetCurrencies", tickets, currency) updates the two currency bar slots externally.
-- Command: Fire("SetHistoryVisible", boolean) opens/closes the history panel.
-- Public interface: BindableEvent "AnimeGachaLocalEvent" emits "RollRequested", count (1 or 10).
-- Integration: connect RollRequested to your own RemoteEvent wrapper; pass server response to ShowResults.
-- Reveal contract: GlowLayer flash, UIScale Back ease and optional RevealSound playback per highest rarity.
-- Sort contract: ten-pull results are copied and sorted highest rarityRank first for card presentation.
-- Pity contract: SetPity displays current/hard cap and remaining = max(0, hardCap - current).
-- Currency contract: TicketLabel (券) and CurrencyLabel (currency) bind only to SetCurrencies payloads.
-- History contract: newest results prepend to local display history and trim to HISTORY_LIMIT; not persisted.
-- Layout contract: responsive UDim2 scale+offset layout, ResetOnSpawn=false, CoreUISafeInsets safe bounds.
-- Interaction contract: all buttons use Activated; task.spawn/task.delay only; pointer-only handlers omitted.
-- Cleanup contract: RBXScriptConnections disconnect and pending task threads cancel on gui.Destroying.
-- Customization: edit rarityColors, banner labels and card sizes directly in this LocalScript.
-- Safety boundary: client cannot verify rates or pity; server must return pity/currency after each roll.
-- Remote boundary: this script contains no RemoteEvent lookup; bridge AnimeGachaLocalEvent yourself.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
local RARITY_ORDER = { Rare = 1, Epic = 2, Legendary = 3, Secret = 4 }
local REVEAL_SOUND_ID, HISTORY_LIMIT = "", 20
local rarityColors = {
	Rare = Color3.fromRGB(96, 165, 250), Epic = Color3.fromRGB(192, 132, 252),
	Legendary = Color3.fromRGB(250, 204, 21), Secret = Color3.fromRGB(251, 113, 133),
}

local gui = Instance.new("ScreenGui")
gui.Name, gui.ResetOnSpawn, gui.IgnoreGuiInset = "AnimeGachaRNG", false, false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.Parent = playerGui
local commandEvent = Instance.new("BindableEvent")
commandEvent.Name, commandEvent.Parent = "AnimeGachaCommand", gui
local localEvent = Instance.new("BindableEvent")
localEvent.Name, localEvent.Parent = "AnimeGachaLocalEvent", gui
local revealSound = Instance.new("Sound")
revealSound.Name, revealSound.SoundId, revealSound.Parent = "RevealSound", REVEAL_SOUND_ID, gui

local function build(className, props, parent)
	local obj = Instance.new(className)
	for key, value in pairs(props or {}) do obj[key] = value end
	obj.Parent = parent
	return obj
end
local function corner(obj, radius)
	build("UICorner", { CornerRadius = UDim.new(0, radius or 10) }, obj)
end
local function label(parent, text, size, pos, bg)
	local l = build("TextLabel", { Size = size, Position = pos, BackgroundColor3 = bg or Color3.fromRGB(28, 22, 48),
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextScaled = true, Text = text }, parent)
	corner(l, 8)
	return l
end
local function button(parent, text, size, pos, bg)
	local b = build("TextButton", { Size = size, Position = pos, BackgroundColor3 = bg, AutoButtonColor = true,
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextScaled = true, Text = text }, parent)
	corner(b, 9)
	return b
end

local panel = build("Frame", { Size = UDim2.new(0.68, 0, 0.72, 0), Position = UDim2.new(0.16, 0, 0.14, 0),
	BackgroundColor3 = Color3.fromRGB(16, 14, 30) }, gui)
corner(panel, 16)
build("UIStroke", { Thickness = 2, Color = Color3.fromRGB(168, 85, 247) }, panel)
label(panel, "CELESTIAL BANNER  //  RESULT PRESENTER", UDim2.new(0.62, 0, 0.08, 0), UDim2.new(0.03, 0, 0.025, 0), Color3.fromRGB(35, 28, 64))
local currencyBar = build("Frame", { Size = UDim2.new(0.3, 0, 0.08, 0), Position = UDim2.new(0.67, 0, 0.025, 0),
	BackgroundColor3 = Color3.fromRGB(35, 28, 64) }, panel)
local TicketLabel = label(currencyBar, "Tickets: --", UDim2.new(0.49, 0, 1, 0), UDim2.new(0, 0, 0, 0), Color3.fromRGB(60, 48, 105))
local CurrencyLabel = label(currencyBar, "Gems: --", UDim2.new(0.49, 0, 1, 0), UDim2.new(0.51, 0, 0, 0), Color3.fromRGB(60, 48, 105))

local stage = build("Frame", { Size = UDim2.new(0.94, 0, 0.46, 0), Position = UDim2.new(0.03, 0, 0.13, 0),
	BackgroundColor3 = Color3.fromRGB(24, 20, 42), ClipsDescendants = true }, panel)
local GlowLayer = build("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(250, 204, 21),
	BackgroundTransparency = 1, ZIndex = 5 }, stage)
local cardGrid = build("Frame", { Size = UDim2.new(0.96, 0, 0.86, 0), Position = UDim2.new(0.02, 0, 0.07, 0),
	BackgroundTransparency = 1 }, stage)
local gridLayout = build("UIGridLayout", { CellSize = UDim2.new(0.185, 0, 0.46, 0), CellPadding = UDim2.new(0.01, 0, 0.04, 0) }, cardGrid)
local cardPool = {}
for i = 1, 10 do
	cardPool[i] = label(cardGrid, "", UDim2.new(0.185, 0, 0.46, 0), UDim2.new(0, 0, 0, 0), Color3.fromRGB(40, 32, 72))
end

local PityLabel = label(panel, "Pity: --", UDim2.new(0.44, 0, 0.075, 0), UDim2.new(0.03, 0, 0.63, 0))
local PityFillBg = build("Frame", { Size = UDim2.new(0.47, 0, 0.035, 0), Position = UDim2.new(0.03, 0, 0.715, 0),
	BackgroundColor3 = Color3.fromRGB(44, 36, 76) }, panel)
local PityFill = build("Frame", { Size = UDim2.new(0, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(250, 204, 21) }, PityFillBg)
local HistoryPanel = build("ScrollingFrame", { Size = UDim2.new(0.44, 0, 0.2, 0), Position = UDim2.new(0.53, 0, 0.62, 0),
	BackgroundColor3 = Color3.fromRGB(24, 20, 42), AutomaticCanvasSize = Enum.AutomaticSize.Y,
	CanvasSize = UDim2.new(0, 0, 0, 0), ScrollBarThickness = 4 }, panel)
local HistoryListText = label(HistoryPanel, "History: no results yet", UDim2.new(1, -10, 0, 0), UDim2.new(0, 4, 0, 0), Color3.fromRGB(24, 20, 42))
HistoryListText.BackgroundTransparency, HistoryListText.AutomaticSize = 1, Enum.AutomaticSize.Y
HistoryListText.TextScaled, HistoryListText.TextSize, HistoryListText.TextWrapped = false, 12, true
HistoryListText.TextXAlignment, HistoryListText.TextYAlignment = Enum.TextXAlignment.Left, Enum.TextYAlignment.Top
local HistoryShowBtn = button(panel, "HISTORY", UDim2.new(0.2, 0, 0.06, 0), UDim2.new(0.77, 0, 0.545, 0), Color3.fromRGB(71, 60, 120))

local singleBtn = button(panel, "SINGLE x1", UDim2.new(0.2, 0, 0.12, 0), UDim2.new(0.03, 0, 0.84, 0), Color3.fromRGB(99, 102, 241))
local tenBtn = button(panel, "TEN x10", UDim2.new(0.2, 0, 0.12, 0), UDim2.new(0.25, 0, 0.84, 0), Color3.fromRGB(99, 102, 241))
local rollBtn = button(panel, "ROLL (EXTERNAL)", UDim2.new(0.47, 0, 0.12, 0), UDim2.new(0.5, 0, 0.84, 0), Color3.fromRGB(234, 179, 8))
local modeLabel = label(panel, "Mode: single", UDim2.new(0.44, 0, 0.045, 0), UDim2.new(0.03, 0, 0.775, 0), Color3.fromRGB(16, 14, 30))

local rollMode = "single"
local historyVisible, pityCurrent, pityHard = false, 0, 90
local historyItems, connections, threads, alive = {}, {}, {}, true
local function rarityRank(rarity) return RARITY_ORDER[tostring(rarity)] or 0 end
local function setMode(mode)
	rollMode = mode
	singleBtn.BackgroundColor3 = mode == "single" and Color3.fromRGB(139, 92, 246) or Color3.fromRGB(99, 102, 241)
	tenBtn.BackgroundColor3 = mode == "ten" and Color3.fromRGB(234, 179, 8) or Color3.fromRGB(99, 102, 241)
	modeLabel.Text = "Mode: " .. mode
end
local function renderHistory()
	local lines = { string.format("Recent %d results (display cache only):", HISTORY_LIMIT) }
	for i = 1, math.min(#historyItems, HISTORY_LIMIT) do
		local item = historyItems[i]
		table.insert(lines, string.format("%d. [%s] %s", i, tostring(item.rarity), tostring(item.name)))
	end
	HistoryListText.Text = table.concat(lines, "\n")
end
local function setPity(current, hardLimit)
	pityCurrent, pityHard = math.max(0, tonumber(current) or 0), math.max(1, tonumber(hardLimit) or pityHard)
	local remainingPity = math.max(0, pityHard - pityCurrent)
	PityLabel.Text = string.format("PITY %d/%d  •  %d LEFT", pityCurrent, pityHard, remainingPity)
	PityFill.Size = UDim2.new(math.clamp(pityCurrent / pityHard, 0, 1), 0, 1, 0)
end
local function playReveal(bestRarity)
	local color = rarityColors[bestRarity] or rarityColors.Rare
	GlowLayer.BackgroundColor3, GlowLayer.BackgroundTransparency = color, 0.45
	TweenService:Create(GlowLayer, TweenInfo.new(0.55), { BackgroundTransparency = 1 }):Play()
	local scale = Instance.new("UIScale")
	scale.Scale, scale.Parent = 0.78, stage
	TweenService:Create(scale, TweenInfo.new(0.32, Enum.EasingStyle.Back), { Scale = 1 }):Play()
	local th = task.delay(0.5, function() scale:Destroy() end)
	table.insert(threads, th)
	if REVEAL_SOUND_ID ~= "" then revealSound:Play() end
end
local function showResults(results)
	if type(results) ~= "table" then return end
	local sorted = {}
	for _, item in ipairs(results) do
		if type(item) == "table" then table.insert(sorted, { name = item.name, rarity = item.rarity }) end
	end
	table.sort(sorted, function(a, b) return rarityRank(a.rarity) > rarityRank(b.rarity) end)
	local best = "Rare"
	for i, item in ipairs(sorted) do
		if i <= 10 then
			local card = cardPool[i]
			card.Text = string.format("%s\n%s", tostring(item.rarity), tostring(item.name))
			card.BackgroundColor3 = rarityColors[item.rarity] or rarityColors.Rare
			card.Visible = true
		end
		if rarityRank(item.rarity) > rarityRank(best) then best = item.rarity end
		table.insert(historyItems, 1, item)
	end
	for i = #sorted + 1, 10 do cardPool[i].Visible = false end
	while #historyItems > HISTORY_LIMIT do table.remove(historyItems) end
	renderHistory()
	if #sorted > 0 then playReveal(best) end
end
setMode("single")
setPity(0, 90)
track(singleBtn.Activated:Connect(function() setMode("single") end))
track(tenBtn.Activated:Connect(function() setMode("ten") end))
track(rollBtn.Activated:Connect(function() localEvent:Fire("RollRequested", rollMode == "ten" and 10 or 1) end))
track(HistoryShowBtn.Activated:Connect(function()
	historyVisible = not historyVisible
	HistoryPanel.Visible = historyVisible
	HistoryShowBtn.Text = historyVisible and "HIDE LOG" or "HISTORY"
end))
HistoryPanel.Visible = false
track(commandEvent.Event:Connect(function(action, a, b)
	if action == "ShowResults" then showResults(a)
	elseif action == "SetPity" then setPity(a, b)
	elseif action == "SetCurrencies" then TicketLabel.Text, CurrencyLabel.Text = "Tickets: " .. tostring(a), "Gems: " .. tostring(b)
	elseif action == "SetHistoryVisible" then historyVisible = not not a; HistoryPanel.Visible = historyVisible end
end))
gui.Destroying:Connect(function()
	alive = false
	for _, conn in ipairs(connections) do conn:Disconnect() end
	for _, th in ipairs(threads) do if coroutine.status(th) ~= "dead" then task.cancel(th) end end
end)
