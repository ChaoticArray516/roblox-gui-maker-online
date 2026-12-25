-- Co-op Escape & Asymmetrical Horror HUD (T06) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: local UI state only; objectives, generator repair, stamina authority, revive checks and round win/loss belong to your server scripts.
-- Config: STAMINA_DRAIN_RATE = 0.18, STAMINA_REGEN_RATE = 0.25 (local bar preview rates per second; override live via SetStaminaRates).
-- Config: STAMINA_LOW_THRESHOLD = 0.25 (stamina ratio below which the bar turns danger red).
-- Config: NARROW_WIDTH = 720 (viewport width in px that switches to the full-width narrow layout).
-- Public BindableEvent: child "CoopHorrorCommand" of the ScreenGui accepts UI commands from your client scripts.
-- Fire("SetObjective", text, completedCount, totalCount): updates objective label, completed count and remainingCount.
-- Fire("SetGenerator", index, ratio01): updates one of 4 parallel generator progress bars (index 1..4).
-- Fire("SetStamina", ratio01) / Fire("SetStaminaRates", drainRate, regenRate): external stamina value and local preview rates.
-- Fire("SetDowned", isDowned, rescuerName, distanceMeters, reviveRatio01): toggles down/revive panel, ring progress and rescuer distance text.
-- Fire("SetReviveProgress", ratio01): updates the local revive progress bar/ring fill without running revive logic.
-- Fire("SetRoundTimer", secondsRemaining): displays MM:SS or TIME UP preset styling when countdown reaches zero.
-- Fire("SetTimerVisible", isVisible): hides or shows the round timer (Sprint/timer toggle buttons also use Activated).
-- Fire("SetStatusState", stateKey, isActive): stateKey is "injured", "chased" or "lost_sight" (three built-in status icons).
-- Local output BindableEvent: child "CoopHorrorLocalEvent" fires "StatusToggled" (stateKey, isActive) or "SprintPreviewToggled" (isOn).
-- UI feedback: status icon buttons toggle local highlight and emit StatusToggled for your game script to accept or reject.
-- Layout contract: UDim2 sizing, ScreenGui ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false).
-- Stamina preview contract: local drain/regen loop only animates the bar between server pushes; SetStamina always overwrites it.
-- Cleanup contract: every RBXScriptConnection and task thread is disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn/task.wait only, button clicks use Activated, Instance properties set before Parent.
-- Dependencies: Roblox Players service only; no RemoteEvents, asset IDs or server scripts included.
-- Parallel generator contract: generatorFills and generatorLabels arrays hold the 4 mechanism progress bars.
-- Down/revive contract: revivePanel shows rescuerName, distance in meters and reviveFill ratio passed from outside.
-- Round timer contract: timerExpired boolean and timerVisible flag only restyle labels; round end is never decided here.
local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local STAMINA_DRAIN_RATE = 0.18
local STAMINA_REGEN_RATE = 0.25
local STAMINA_LOW_THRESHOLD = 0.25
local NARROW_WIDTH = 720
local GENERATOR_COUNT = 4
local STATUS_KEYS = { "injured", "chased", "lost_sight" }
local STATUS_LABELS = { injured = "INJURED", chased = "CHASED", lost_sight = "NO LOS" }

local connections: { RBXScriptConnection } = {}
local threads: { thread } = {}
local alive = true
local function track(c: RBXScriptConnection): RBXScriptConnection
	table.insert(connections, c)
	return c
end
local function make(className: string, props: { [string]: any }, parent: Instance): Instance
	local inst = Instance.new(className)
	for k, v in pairs(props) do inst[k] = v end
	inst.Parent = parent
	return inst
end

local oldGui = playerGui:FindFirstChild("CoopHorrorEscapeHUD")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "CoopHorrorEscapeHUD"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "CoopHorrorCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "CoopHorrorLocalEvent" }, gui)
local root = make("Frame", { Name = "MainPanel", Size = UDim2.new(0.31, 0, 0.56, 0), Position = UDim2.new(0, 16, 0, 12), BackgroundColor3 = Color3.fromRGB(20, 18, 26), BackgroundTransparency = 0.08, BorderSizePixel = 0 }, gui)
make("UICorner", { CornerRadius = UDim.new(0, 10) }, root)
make("UIStroke", { Color = Color3.fromRGB(120, 45, 55), Thickness = 1 }, root)
make("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, root)
make("UIPadding", { PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10) }, root)

local function label(text: string, height: number, order: number, parent: Instance): TextLabel
	return make("TextLabel", { Size = UDim2.new(1, 0, 0, height), BackgroundTransparency = 1, Text = text, TextColor3 = Color3.fromRGB(238, 240, 248), TextSize = 14, Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = order }, parent) :: TextLabel
end

local timerLabel = label("04:00", 30, 1, root)
timerLabel.BackgroundTransparency = 0
timerLabel.BackgroundColor3 = Color3.fromRGB(38, 32, 44)
timerLabel.TextXAlignment = Enum.TextXAlignment.Center
local timerVisible = true
local timerToggle = make("TextButton", { Size = UDim2.new(1, 0, 0, 26), Text = "Toggle Timer Visibility", BackgroundColor3 = Color3.fromRGB(45, 40, 55), TextColor3 = Color3.new(1, 1, 1), TextSize = 12, Font = Enum.Font.GothamBold, LayoutOrder = 2 }, root)
make("UICorner", { CornerRadius = UDim.new(0, 6) }, timerToggle)

local objectiveLabel = label("OBJECTIVE: Repair the generators", 22, 3, root)
local objectiveCountLabel = label("DONE 0 / 4  |  LEFT 4", 20, 4, root)

local generatorRows = make("Frame", { Name = "Generators", Size = UDim2.new(1, 0, 0, 116), BackgroundTransparency = 1, LayoutOrder = 5 }, root)
make("UIListLayout", { Padding = UDim.new(0, 4) }, generatorRows)
local generatorFills: { Frame } = {}
local generatorLabels: { TextLabel } = {}
for i = 1, GENERATOR_COUNT do
	local row = make("Frame", { Size = UDim2.new(1, 0, 0, 26), BackgroundColor3 = Color3.fromRGB(34, 30, 42), LayoutOrder = i }, generatorRows)
	make("UICorner", { CornerRadius = UDim.new(0, 5) }, row)
	generatorFills[i] = make("Frame", { Size = UDim2.new(0, 1), BackgroundColor3 = Color3.fromRGB(180, 55, 65), BorderSizePixel = 0 }, row) :: Frame
	generatorLabels[i] = label("GEN " .. i .. "   0%", 26, 1, row)
	generatorLabels[i].Position = UDim2.new(0, 8, 0, 0)
	generatorLabels[i].Size = UDim2.new(1, -16, 1, 0)
	generatorLabels[i].ZIndex = 2
end

local staminaFill: Frame
local staminaLabel = label("STAMINA 100%", 20, 6, root)
local staminaBg = make("Frame", { Size = UDim2.new(1, 0, 0, 18), BackgroundColor3 = Color3.fromRGB(36, 32, 44), LayoutOrder = 7 }, root)
staminaFill = make("Frame", { Size = UDim2.new(1, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(240, 200, 75), BorderSizePixel = 0 }, staminaBg) :: Frame
make("UICorner", { CornerRadius = UDim.new(0, 5) }, staminaFill)
local sprintButton = make("TextButton", { Size = UDim2.new(1, 0, 0, 28), Text = "Preview Drain: OFF (local UI only)", BackgroundColor3 = Color3.fromRGB(45, 40, 55), TextColor3 = Color3.new(1, 1, 1), TextSize = 12, Font = Enum.Font.GothamBold, LayoutOrder = 8 }, root)
make("UICorner", { CornerRadius = UDim.new(0, 6) }, sprintButton)

local statusRow = make("Frame", { Name = "StatusIcons", Size = UDim2.new(1, 0, 0, 34), BackgroundTransparency = 1, LayoutOrder = 9 }, root)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6) }, statusRow)
local statusButtons: { [string]: TextButton } = {}
local statusFlags: { [string]: boolean } = { injured = false, chased = false, lost_sight = false }
for i, key in ipairs(STATUS_KEYS) do
	statusButtons[key] = make("TextButton", { Size = UDim2.new(0.33, -4, 1, 0), BackgroundColor3 = Color3.fromRGB(38, 34, 48), Text = STATUS_LABELS[key], TextColor3 = Color3.fromRGB(210, 214, 224), TextSize = 12, Font = Enum.Font.GothamBold, LayoutOrder = i }, statusRow) :: TextButton
end

local revivePanel = make("Frame", { Name = "RevivePanel", Visible = false, AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -18), Size = UDim2.new(0.34, 0, 0.13, 0), BackgroundColor3 = Color3.fromRGB(28, 18, 24), BorderSizePixel = 0 }, gui)
make("UICorner", { CornerRadius = UDim.new(0, 10) }, revivePanel)
make("UIStroke", { Color = Color3.fromRGB(235, 80, 90), Thickness = 2 }, revivePanel)
local reviveRing = make("Frame", { Name = "ReviveRing", Size = UDim2.new(0, 44, 1, -12), Position = UDim2.new(0, 8, 0, 6), BackgroundColor3 = Color3.fromRGB(70, 25, 32), BorderSizePixel = 0 }, revivePanel)
make("UICorner", { CornerRadius = UDim.new(1, 0) }, reviveRing)
local reviveFill = make("Frame", { Size = UDim2.new(1, -10, 1, -10), Position = UDim2.new(0, 5, 0, 5), BackgroundColor3 = Color3.fromRGB(235, 80, 90), BorderSizePixel = 0 }, reviveRing)
make("UICorner", { CornerRadius = UDim.new(1, 0) }, reviveFill)
local reviveInfoLabel = make("TextLabel", { Size = UDim2.new(1, -112, 1, 0), Position = UDim2.new(0, 62, 0, 0), BackgroundTransparency = 1, Text = "", TextColor3 = Color3.fromRGB(250, 235, 238), TextSize = 14, Font = Enum.Font.GothamBold, TextWrapped = true, TextXAlignment = Enum.TextXAlignment.Left }, revivePanel)

local staminaRatio, drainRate, regenRate, localDrainActive = 1, STAMINA_DRAIN_RATE, STAMINA_REGEN_RATE, false
local roundRemaining, timerExpired = 240, false
local remainingCount = 4
local rescuerName, rescuerDistance = "Nobody", 0

local function renderStamina()
	staminaFill.Size = UDim2.new(staminaRatio, 0, 1, 0)
	staminaFill.BackgroundColor3 = staminaRatio < STAMINA_LOW_THRESHOLD and Color3.fromRGB(235, 65, 75) or Color3.fromRGB(240, 200, 75)
	staminaLabel.Text = string.format("STAMINA %d%%", math.floor(staminaRatio * 100 + 0.5))
end
local function renderStatus()
	for key, btn in pairs(statusButtons) do
		btn.BackgroundColor3 = statusFlags[key] and Color3.fromRGB(165, 45, 60) or Color3.fromRGB(38, 34, 48)
	end
end
local function renderTimer()
	timerLabel.Visible = timerVisible
	timerToggle.Text = timerVisible and "Hide Round Timer" or "Show Round Timer"
	if timerExpired then
		timerLabel.Text = "TIME UP"
		timerLabel.BackgroundColor3 = Color3.fromRGB(150, 30, 40)
	else
		local s = math.max(0, math.floor(roundRemaining))
		timerLabel.Text = string.format("%02d:%02d", math.floor(s / 60), s % 60)
		timerLabel.BackgroundColor3 = Color3.fromRGB(38, 32, 44)
	end
end
local function renderRevive(ratio: number)
	local r = math.clamp(ratio, 0, 1)
	reviveFill.Position = UDim2.new(0, 5, 0, 5)
	reviveFill.Size = UDim2.new(math.max(0.05, r), -10, 1, -10)
	reviveInfoLabel.Text = string.format("DOWNED - Revive by %s (%.1fm)\nProgress %d%%", rescuerName, rescuerDistance, math.floor(r * 100 + 0.5))
end

track(timerToggle.Activated:Connect(function()
	timerVisible = not timerVisible
	renderTimer()
end))
track(sprintButton.Activated:Connect(function()
	localDrainActive = not localDrainActive
	sprintButton.Text = localDrainActive and "Preview Drain: ON (local UI only)" or "Preview Drain: OFF (local UI only)"
	notifyEvent:Fire("SprintPreviewToggled", localDrainActive)
end))
for key, btn in pairs(statusButtons) do
	track(btn.Activated:Connect(function()
		statusFlags[key] = not statusFlags[key]
		renderStatus()
		notifyEvent:Fire("StatusToggled", key, statusFlags[key])
	end))
end

track(commandEvent.Event:Connect(function(action: string, a: any, b: any, c: any, d: any)
	if action == "SetObjective" then
		local done, total = tonumber(b) or 0, tonumber(c) or 0
		remainingCount = math.max(0, total - done)
		objectiveLabel.Text = "OBJECTIVE: " .. tostring(a)
		objectiveCountLabel.Text = string.format("DONE %d / %d  |  LEFT %d", done, total, remainingCount)
	elseif action == "SetGenerator" then
		local i, ratio = tonumber(a) or 0, math.clamp(tonumber(b) or 0, 0, 1)
		if generatorFills[i] then
			generatorFills[i].Size = UDim2.new(ratio, 0, 1, 0)
			generatorLabels[i].Text = string.format("GEN %d   %d%%", i, math.floor(ratio * 100 + 0.5))
		end
	elseif action == "SetStamina" then
		staminaRatio = math.clamp(tonumber(a) or 0, 0, 1)
		renderStamina()
	elseif action == "SetStaminaRates" then
		drainRate = math.max(0, tonumber(a) or STAMINA_DRAIN_RATE)
		regenRate = math.max(0, tonumber(b) or STAMINA_REGEN_RATE)
	elseif action == "SetDowned" then
		local isDown = a == true
		rescuerName = tostring(b or "Nobody")
		rescuerDistance = tonumber(c) or 0
		revivePanel.Visible = isDown
		if isDown then renderRevive(tonumber(d) or 0) end
	elseif action == "SetReviveProgress" then
		renderRevive(tonumber(a) or 0)
	elseif action == "SetRoundTimer" then
		roundRemaining = tonumber(a) or 0
		timerExpired = roundRemaining <= 0
		renderTimer()
	elseif action == "SetTimerVisible" then
		timerVisible = a == true
		renderTimer()
	elseif action == "SetStatusState" and statusFlags[a] ~= nil then
		statusFlags[a] = b == true
		renderStatus()
	end
end))

local function applyLayout()
	local cam = workspace.CurrentCamera
	local narrow = (cam and cam.ViewportSize.X or 1280) < NARROW_WIDTH
	root.Size = narrow and UDim2.new(1, -24, 0, 360) or UDim2.new(0.31, 0, 0.56, 0)
end
applyLayout()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout)) end
track(workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(applyLayout))

table.insert(threads, task.spawn(function()
	while alive do
		task.wait(0.1)
		local delta = localDrainActive and -drainRate or regenRate
		staminaRatio = math.clamp(staminaRatio + delta * 0.1, 0, 1)
		renderStamina()
	end
end))

track(gui.Destroying:Connect(function()
	alive = false
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
