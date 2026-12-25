-- Anime Tower Defense Unit Placement & Upgrade HUD (T11) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: UI selection, preview and confirmation intents only; placement, currency, upgrades and wave logic stay on your server.
-- Config: DEFAULT_COOLDOWN = 3 (seconds used when a local cooldown duration is passed without a value).
-- Config: SELL_CONFIRM_WINDOW = 3 (seconds the Sell / Withdraw two-step buttons stay armed).
-- Public BindableEvent: child "TDCommand" of the ScreenGui accepts commands from your server-replicated client scripts.
-- Fire("SetUnitState", slotIndex, cost, cooldownRemaining, placedCount, maxCount): updates deploy card cost and cooldown overlay.
-- Fire("SetUpgradePreview", unitName, level, dmgNow, dmgNext, rngNow, rngNext): fills level and damage/range deltas.
-- Fire("SetSelectedUnit", unitKey, rangeRadiusPx): highlights selected deploy card and shows the range preview circle.
-- Fire("SetRangePreview", radiusPx, dropPointText): resizes the range preview circle and moves/labels the drop point.
-- Fire("SetWaveState", currentWave, totalWaves, remainingEnemies, nextWaveSeconds): updates wave, alive enemy and countdown labels.
-- Fire("SetSellEnabled", canSell, canWithdraw): enables or disables sell and withdraw buttons.
-- Public output BindableEvent: child "TDLocalEvent" fires intents for your own functions; the server stays authoritative.
-- Output "DeployUnit" (unitKey): user activated a deploy card whose local cooldown display has finished.
-- Output "ConfirmUpgrade" (selectedUnitKey): user pressed the confirm upgrade button.
-- Output "RequestSell" (selectedUnitKey) / "RequestWithdraw" (selectedUnitKey): fired only on the second confirming press.
-- UI-only timer contract: nextWaveSeconds and cooldown overlays count down locally between Command pushes.
-- Two-step confirm contract: first press arms Sell or Withdraw for SELL_CONFIRM_WINDOW; second press emits the intent.
-- Layout contract: UDim2 scale+offset sizing, ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false).
-- Responsive contract: deploy bar and side upgrade panel resize and stack when ViewportSize.X < NARROW_WIDTH.
-- Input contract: every TextButton uses Activated so mouse, touch and gamepad selection share one path.
-- Cleanup contract: all RBXScriptConnection objects and task threads are disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn/task.wait/task.delay only; properties are assigned before Parent via make().
-- Integration note: forward TDLocalEvent payloads to your server RemoteEvent after your own checks; never trust client stats.
-- Dependencies: Roblox Players service only; no external packages, asset IDs or RemoteEvents included.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local DEFAULT_COOLDOWN = 3
local SELL_CONFIRM_WINDOW = 3
local NARROW_WIDTH = 760
local UNIT_KEYS = { "BladeMage", "PyroLancer", "FrostDiva", "VoltArcher", "SolarKnight", "VoidSage" }
local UNIT_COSTS = { 250, 400, 350, 500, 650, 900 }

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
local function label(text: string, size: UDim2, pos: UDim2, parent: Instance, textSize: number?): TextLabel
	return make("TextLabel", { Size = size, Position = pos, BackgroundTransparency = 1, Text = text, TextColor3 = Color3.fromRGB(240, 240, 250), Font = Enum.Font.GothamBold, TextSize = textSize or 13, TextScaled = false }, parent) :: TextLabel
end
local function corner(parent: Instance, radius: number)
	make("UICorner", { CornerRadius = UDim.new(0, radius) }, parent)
end

local oldGui = playerGui:FindFirstChild("AnimeTDUnitHUD")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "AnimeTDUnitHUD"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "TDCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "TDLocalEvent" }, gui)
local PANEL_BG = Color3.fromRGB(22, 20, 38)
local ACCENT = Color3.fromRGB(167, 109, 255)

local waveBar = make("Frame", { Size = UDim2.new(0.46, 0, 0, 44), Position = UDim2.new(0.27, 0, 0, 8), BackgroundColor3 = PANEL_BG, BorderSizePixel = 0 }, gui)
corner(waveBar, 10)
local waveLabel = label("WAVE 1 / 20", UDim2.new(0.34, 0, 1, 0), UDim2.new(0.02, 0, 0, 0), waveBar, 16)
local remainingEnemiesLabel = label("Enemies: 0", UDim2.new(0.33, 0, 1, 0), UDim2.new(0.34, 0, 0, 0), waveBar, 13)
local nextWaveLabel = label("Next wave: --", UDim2.new(0.32, 0, 1, 0), UDim2.new(0.67, 0, 0, 0), waveBar, 12)

local rangePreviewCircle = make("Frame", { Name = "RangePreviewCircle", Size = UDim2.new(0, 220, 0, 220), Position = UDim2.new(0.34, 0, 0.2, 0), BackgroundColor3 = ACCENT, BackgroundTransparency = 0.88, BorderSizePixel = 0, Visible = false }, gui)
make("UICorner", { CornerRadius = UDim.new(1, 0) }, rangePreviewCircle)
make("UIStroke", { Color = ACCENT, Thickness = 2 }, rangePreviewCircle)
local dropPointMarker = make("Frame", { Size = UDim2.new(0, 12, 0, 12), Position = UDim2.new(0.5, -6, 0.5, -6), BackgroundColor3 = ACCENT, BorderSizePixel = 0 }, rangePreviewCircle)
corner(dropPointMarker, 6)
local dropPointLabel = label("DROP POINT", UDim2.new(1, 0, 0, 18), UDim2.new(0, 0, 0.5, 10), rangePreviewCircle, 11)

local upgradePanel = make("Frame", { Name = "UpgradePanel", Size = UDim2.new(0, 244, 0, 292), Position = UDim2.new(1, -256, 0.14, 0), BackgroundColor3 = PANEL_BG, BorderSizePixel = 0 }, gui)
corner(upgradePanel, 12)
local titleLabel = label("Select a unit", UDim2.new(1, -20, 0, 28), UDim2.new(0, 10, 0, 8), upgradePanel, 15)
local levelLabel = label("LEVEL 1", UDim2.new(1, -20, 0, 22), UDim2.new(0, 10, 0, 40), upgradePanel, 13)
local damageDeltaLabel = label("DMG  -- -> --", UDim2.new(1, -20, 0, 22), UDim2.new(0, 10, 0, 66), upgradePanel, 13)
local rangeDeltaLabel = label("RNG  -- -> --", UDim2.new(1, -20, 0, 22), UDim2.new(0, 10, 0, 92), upgradePanel, 13)
local function actionButton(text: string, y: number, color: Color3): TextButton
	local b = make("TextButton", { Size = UDim2.new(1, -20, 0, 34), Position = UDim2.new(0, 10, 0, y), BackgroundColor3 = color, Text = text, TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 13, AutoButtonColor = true }, upgradePanel)
	corner(b, 8)
	return b :: TextButton
end
local confirmUpgradeButton = actionButton("CONFIRM UPGRADE", 122, Color3.fromRGB(109, 76, 190))
local sellButton = actionButton("SELL UNIT", 166, Color3.fromRGB(170, 62, 72))
local withdrawButton = actionButton("WITHDRAW (UNPLACE)", 208, Color3.fromRGB(62, 72, 105))

local deployBar = make("Frame", { Name = "DeployBar", Size = UDim2.new(0.84, 0, 0, 108), Position = UDim2.new(0.08, 0, 1, -118), BackgroundColor3 = PANEL_BG, BackgroundTransparency = 0.05, BorderSizePixel = 0 }, gui)
corner(deployBar, 12)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Center, VerticalAlignment = Enum.VerticalAlignment.Center, Padding = UDim.new(0, 8) }, deployBar)

local deployCards: { TextButton } = {}
local costLabels: { TextLabel } = {}
local cooldownOverlays: { Frame } = {}
local cooldownLabels: { TextLabel } = {}
local cooldownUntil: { number } = {}
local selectedIndex = 0
local selectedUnitKey: string? = nil
local nextWaveCountdown = -1

for i, key in ipairs(UNIT_KEYS) do
	cooldownUntil[i] = 0
	local card = make("TextButton", { Name = key, Size = UDim2.new(0, 112, 0, 88), BackgroundColor3 = Color3.fromRGB(38, 34, 64), Text = "", BorderSizePixel = 0 }, deployBar)
	corner(card, 8)
	local stroke = make("UIStroke", { Color = ACCENT, Thickness = 2, Transparency = 1 }, card)
	label(key, UDim2.new(1, 0, 0, 24), UDim2.new(0, 0, 0, 6), card, 11)
	costLabels[i] = label("$" .. UNIT_COSTS[i], UDim2.new(1, 0, 0, 22), UDim2.new(0, 0, 1, -28), card, 13)
	cooldownOverlays[i] = make("Frame", { Size = UDim2.new(1, 0, 0, 0), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.35, BorderSizePixel = 0 }, card)
	corner(cooldownOverlays[i], 8)
	cooldownLabels[i] = label("", UDim2.new(1, 0, 1, 0), UDim2.new(0, 0, 0, 0), cooldownOverlays[i], 18)
	deployCards[i] = card :: TextButton
	track(card.Activated:Connect(function()
		if cooldownUntil[i] > os.clock() then return end
		selectedIndex = i
		selectedUnitKey = key
		rangePreviewCircle.Visible = true
		titleLabel.Text = key
		for j, btn in ipairs(deployCards) do
			;(btn:FindFirstChildOfClass("UIStroke") :: UIStroke).Transparency = (j == selectedIndex) and 0 or 1
		end
		notifyEvent:Fire("DeployUnit", key)
	end))
end

local sellArmed = false
local withdrawArmed = false
local function resetSellArm()
	sellArmed = false
	sellButton.Text = "SELL UNIT"
end
local function resetWithdrawArm()
	withdrawArmed = false
	withdrawButton.Text = "WITHDRAW (UNPLACE)"
end
track(confirmUpgradeButton.Activated:Connect(function()
	notifyEvent:Fire("ConfirmUpgrade", selectedUnitKey)
end))
track(sellButton.Activated:Connect(function()
	if sellButton.BackgroundTransparency >= 0.5 then return end
	if not sellArmed then
		sellArmed = true
		sellButton.Text = "TAP AGAIN TO CONFIRM SELL"
		task.delay(SELL_CONFIRM_WINDOW, resetSellArm)
		return
	end
	resetSellArm()
	notifyEvent:Fire("RequestSell", selectedUnitKey)
end))
track(withdrawButton.Activated:Connect(function()
	if withdrawButton.BackgroundTransparency >= 0.5 then return end
	if not withdrawArmed then
		withdrawArmed = true
		withdrawButton.Text = "TAP AGAIN TO WITHDRAW"
		task.delay(SELL_CONFIRM_WINDOW, resetWithdrawArm)
		return
	end
	resetWithdrawArm()
	notifyEvent:Fire("RequestWithdraw", selectedUnitKey)
end))

track(commandEvent.Event:Connect(function(action: string, ...: any)
	local a, b, c, d, e, f = ...
	if action == "SetUnitState" then
		local i = tonumber(a) or 0
		if deployCards[i] then
			costLabels[i].Text = "$" .. tostring(b) .. ((d and e) and (" " .. tostring(d) .. "/" .. tostring(e)) or "")
			cooldownUntil[i] = os.clock() + math.max(0, tonumber(c) or 0)
		end
	elseif action == "SetUpgradePreview" then
		titleLabel.Text = tostring(a)
		levelLabel.Text = "LEVEL " .. tostring(b)
		damageDeltaLabel.Text = "DMG  " .. tostring(c) .. " -> " .. tostring(d) .. " (+" .. tostring((tonumber(d) or 0) - (tonumber(c) or 0)) .. ")"
		rangeDeltaLabel.Text = "RNG  " .. tostring(e) .. " -> " .. tostring(f) .. " (+" .. tostring((tonumber(f) or 0) - (tonumber(e) or 0)) .. ")"
	elseif action == "SetSelectedUnit" then
		selectedUnitKey = tostring(a)
		rangePreviewCircle.Visible = selectedUnitKey ~= ""
		local r = tonumber(b) or 110
		rangePreviewCircle.Size = UDim2.new(0, r * 2, 0, r * 2)
	elseif action == "SetRangePreview" then
		local r = math.max(10, tonumber(a) or 110)
		rangePreviewCircle.Visible = true
		rangePreviewCircle.Size = UDim2.new(0, r * 2, 0, r * 2)
		dropPointLabel.Text = tostring(b or "DROP POINT")
	elseif action == "SetWaveState" then
		waveLabel.Text = "WAVE " .. tostring(a) .. " / " .. tostring(b)
		remainingEnemiesLabel.Text = "Enemies: " .. tostring(c)
		nextWaveCountdown = tonumber(d) or -1
		nextWaveLabel.Text = nextWaveCountdown >= 0 and ("Next wave: " .. math.ceil(nextWaveCountdown) .. "s") or "Next wave: manual"
	elseif action == "SetSellEnabled" then
		sellButton.AutoButtonColor = a == true
		sellButton.BackgroundTransparency = a == false and 0.5 or 0
		withdrawButton.BackgroundTransparency = b == false and 0.5 or 0
	end
end))

local function applyLayout()
	local cam = workspace.CurrentCamera
	local narrow = (cam and cam.ViewportSize.X or 1280) < NARROW_WIDTH
	deployBar.Size = narrow and UDim2.new(0.98, 0, 0, 96) or UDim2.new(0.84, 0, 0, 108)
	deployBar.Position = narrow and UDim2.new(0.01, 0, 1, -104) or UDim2.new(0.08, 0, 1, -118)
	upgradePanel.Size = narrow and UDim2.new(0.4, -8, 0, 292) or UDim2.new(0, 244, 0, 292)
	upgradePanel.Position = narrow and UDim2.new(0.6, 0, 0.12, 0) or UDim2.new(1, -256, 0.14, 0)
end
applyLayout()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout)) end
track(workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(applyLayout))

table.insert(threads, task.spawn(function()
	while alive do
		task.wait(0.25)
		if nextWaveCountdown > 0 then
			nextWaveCountdown = math.max(0, nextWaveCountdown - 0.25)
			nextWaveLabel.Text = "Next wave: " .. math.ceil(nextWaveCountdown) .. "s"
		end
		for i = 1, #deployCards do
			local left = math.max(0, cooldownUntil[i] - os.clock())
			local ratio = left > 0 and math.clamp(left / DEFAULT_COOLDOWN, 0.08, 1) or 0
			cooldownOverlays[i].Size = UDim2.new(1, 0, ratio, 0)
			cooldownLabels[i].Text = left > 0 and string.format("%.1fs", left) or ""
		end
	end
end))

track(gui.Destroying:Connect(function()
	alive = false
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
