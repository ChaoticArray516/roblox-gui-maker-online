-- Sports Match Scoreboard & Stamina HUD (T09) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: local UI state only; scoring, match clock, overtime rules, stamina authority and skill cooldowns belong to your match scripts.
-- Config: STAMINA_DRAIN_RATE = 0.28, STAMINA_REGEN_RATE = 0.22 (local bar preview rates per second; adjustable via SetStaminaRates).
-- Config: BANNER_DURATION = 3 (seconds the goal banner stays on screen before sliding away).
-- Config: NARROW_WIDTH = 720 (viewport width in px that auto-enables the compact top-strip scoreboard).
-- Public BindableEvent: child "SportsMatchCommand" of the ScreenGui accepts UI commands from your client scripts.
-- Fire("SetScoreboard", homeName, awayName, homeScore, awayScore, homeRounds, awayRounds): updates teams, scores, round wins and draw style.
-- Fire("SetRoundTimer", secondsRemaining, isOvertime): updates timer text and overtime ("OVERTIME" badge) styling.
-- Fire("SetTimerVisible", isVisible): hides or shows the round timer and overtime badge.
-- Fire("SetStamina", ratio01) / Fire("SetStaminaRates", drainRate, regenRate): external stamina value and local preview rates.
-- Fire("SetCooldown", slotIndex, remainingSeconds, totalSeconds): updates one of 4 cooldown pips and its ring sweep indicator (slotIndex 1..4).
-- Fire("ShowGoalBanner", teamKey, detailText): slides the central goal banner in with homeColor (teamKey="home") or awayColor ("away").
-- Fire("SetCompact", isCompactOrNil): forces or releases manual mobile compact mode (nil restores automatic viewport breakpoint).
-- Local output BindableEvent: child "SportsMatchLocalEvent" emits "SkillPressed" (slotIndex) and "TimerVisibilityRequested" (isVisible).
-- Scoreboard contract: when homeScore equals awayScore, isDraw becomes true and applies neutral draw styling to the score label.
-- Cooldown contract: cooldownRings hold rotating ring hands driven only by remainingSeconds/totalSeconds passed from your script.
-- Goal banner contract: TweenService slides goalBanner to center; ReducedMotion or re-trigger cancels the previous tween cleanly.
-- Compact contract: applyLayout checks camera ViewportSize and compact override so mobile keeps a single top scoreboard strip.
-- Stamina preview contract: local drain/regen loop only animates bar feedback between SetStamina pushes and never validates skills.
-- Layout contract: UDim2 sizing, ScreenGui ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false).
-- Cleanup contract: connections, task threads and tweens are disconnected/cancelled on gui.Destroying; buttons use Activated.
-- Method contract: task.spawn/task.wait/task.delay only; Instance properties are assigned before setting Parent.
-- Dependencies: TweenService and Players only; no RemoteEvents, server scoring or physics checks included.
-- Authority boundary: skill availability, goal detection and overtime clock progression stay on your match scripts.
local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local STAMINA_DRAIN_RATE = 0.28
local STAMINA_REGEN_RATE = 0.22
local BANNER_DURATION = 3
local NARROW_WIDTH = 720
local homeColor = Color3.fromRGB(37, 99, 235)
local awayColor = Color3.fromRGB(225, 58, 68)

local connections: { RBXScriptConnection } = {}
local threads: { thread } = {}
local activeTween: Tween? = nil
local bannerThread: thread? = nil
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
local function roundBox(inst: Instance, r: number)
	make("UICorner", { CornerRadius = UDim.new(0, r) }, inst)
end

local oldGui = playerGui:FindFirstChild("SportsMatchHUD")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "SportsMatchHUD"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "SportsMatchCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "SportsMatchLocalEvent" }, gui)

local scoreboard = make("Frame", { Name = "Scoreboard", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 10), Size = UDim2.new(0.36, 0, 0.11, 0), BackgroundColor3 = Color3.fromRGB(15, 23, 42), BorderSizePixel = 0 }, gui)
roundBox(scoreboard, 10)
local homeLabel = make("TextLabel", { Size = UDim2.new(0.27, 0, 0.58, 0), Position = UDim2.new(0.02, 0, 0.06, 0), BackgroundColor3 = homeColor, Text = "HOME", TextColor3 = Color3.new(1, 1, 1), TextSize = 15, Font = Enum.Font.GothamBlack }, scoreboard)
roundBox(homeLabel, 6)
local awayLabel = make("TextLabel", { Size = UDim2.new(0.27, 0, 0.58, 0), Position = UDim2.new(0.71, 0, 0.06, 0), BackgroundColor3 = awayColor, Text = "AWAY", TextColor3 = Color3.new(1, 1, 1), TextSize = 15, Font = Enum.Font.GothamBlack }, scoreboard)
roundBox(awayLabel, 6)
local scoreLabel = make("TextLabel", { Size = UDim2.new(0.4, 0, 0.58, 0), Position = UDim2.new(0.3, 0, 0.06, 0), BackgroundTransparency = 1, Text = "0 - 0", TextColor3 = Color3.new(1, 1, 1), TextSize = 22, Font = Enum.Font.GothamBlack }, scoreboard)
local roundLabel = make("TextLabel", { Size = UDim2.new(0.44, 0, 0.3, 0), Position = UDim2.new(0.02, 0, 0.66, 0), BackgroundTransparency = 1, Text = "ROUNDS 0 - 0", TextColor3 = Color3.fromRGB(180, 195, 220), TextSize = 12, Font = Enum.Font.GothamBold }, scoreboard)
local timerLabel = make("TextLabel", { Size = UDim2.new(0.52, -6, 0.3, 0), Position = UDim2.new(0.46, 0, 0.66, 0), BackgroundTransparency = 1, Text = "05:00", TextColor3 = Color3.fromRGB(255, 255, 255), TextSize = 13, Font = Enum.Font.GothamBlack, TextXAlignment = Enum.TextXAlignment.Right }, scoreboard)
local timerButton = make("TextButton", { Size = UDim2.new(0, 32, 0, 20), Position = UDim2.new(1, -36, 0, 4), BackgroundTransparency = 1, Text = "OT", TextColor3 = Color3.fromRGB(250, 204, 21), TextSize = 11, Font = Enum.Font.GothamBlack }, scoreboard)

local metersPanel = make("Frame", { Name = "MetersPanel", AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -16, 1, -16), Size = UDim2.new(0.25, 0, 0.2, 0), BackgroundColor3 = Color3.fromRGB(15, 23, 42), BorderSizePixel = 0 }, gui)
roundBox(metersPanel, 10)
local staminaFill: Frame
local staminaLabel = make("TextLabel", { Size = UDim2.new(0.92, 0, 0, 20), Position = UDim2.new(0.04, 0, 0.06, 0), BackgroundTransparency = 1, Text = "STAMINA 100%", TextColor3 = Color3.new(1, 1, 1), TextSize = 13, Font = Enum.Font.GothamBold }, metersPanel)
local staminaBg = make("Frame", { Size = UDim2.new(0.92, 0, 0, 14), Position = UDim2.new(0.04, 0, 0.24, 0), BackgroundColor3 = Color3.fromRGB(40, 52, 78), BorderSizePixel = 0 }, metersPanel)
roundBox(staminaBg, 5)
staminaFill = make("Frame", { Size = UDim2.new(1, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(56, 189, 248), BorderSizePixel = 0 }, staminaBg) :: Frame
roundBox(staminaFill, 5)
local sprintButton = make("TextButton", { Size = UDim2.new(0.92, 0, 0, 24), Position = UDim2.new(0.04, 0, 0.38, 0), BackgroundColor3 = Color3.fromRGB(38, 52, 80), Text = "Preview Drain: OFF", TextColor3 = Color3.new(1, 1, 1), TextSize = 11, Font = Enum.Font.GothamBold }, metersPanel)
roundBox(sprintButton, 5)

local cooldownRings: { Frame } = {}
local cooldownHands: { Frame } = {}
local cooldownLabels: { TextLabel } = {}
local pipRow = make("Frame", { Name = "CooldownPips", Size = UDim2.new(0.92, 0, 0, 54), Position = UDim2.new(0.04, 0, 0.5, 0), BackgroundTransparency = 1 }, metersPanel)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6) }, pipRow)
for i = 1, 4 do
	local slotBtn = make("TextButton", { Size = UDim2.new(0.25, -5, 1, 0), BackgroundColor3 = Color3.fromRGB(28, 40, 64), Text = "", LayoutOrder = i }, pipRow)
	roundBox(slotBtn, 8)
	local ring = make("Frame", { Name = "CooldownRing" .. i, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.42, 0), Size = UDim2.new(0, 28, 0, 28), BackgroundTransparency = 1, BorderSizePixel = 0 }, slotBtn)
	make("UICorner", { CornerRadius = UDim.new(1, 0) }, ring)
	make("UIStroke", { Color = Color3.fromRGB(56, 189, 248), Thickness = 2 }, ring)
	cooldownRings[i] = ring
	cooldownHands[i] = make("Frame", { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 0.5, 0), Size = UDim2.new(0, 2, 0.42, 0), BackgroundColor3 = Color3.fromRGB(250, 204, 21), BorderSizePixel = 0 }, ring) :: Frame
	cooldownLabels[i] = make("TextLabel", { Size = UDim2.new(1, 0, 0, 14), Position = UDim2.new(0, 0, 1, -15), BackgroundTransparency = 1, Text = "READY", TextColor3 = Color3.new(1, 1, 1), TextSize = 9, Font = Enum.Font.GothamBold }, slotBtn) :: TextLabel
	local idx = i
	track(slotBtn.Activated:Connect(function() notifyEvent:Fire("SkillPressed", idx) end))
end

local goalBanner = make("TextLabel", { Name = "GoalBanner", AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, -0.15, 0), Size = UDim2.new(0.4, 0, 0.1, 0), BackgroundColor3 = homeColor, BackgroundTransparency = 0.05, Text = "GOAL!", TextColor3 = Color3.new(1, 1, 1), TextSize = 34, Font = Enum.Font.GothamBlack, Visible = false }, gui)
roundBox(goalBanner, 14)

local staminaRatio, drainRate, regenRate, drainingPreview = 1, STAMINA_DRAIN_RATE, STAMINA_REGEN_RATE, false
local timerVisible, overtime = true, false
local homeScore, awayScore, homeRounds, awayRounds = 0, 0, 0, 0
local compactOverride: boolean? = nil
local compact = false

local function renderStamina()
	staminaFill.Size = UDim2.new(staminaRatio, 0, 1, 0)
	staminaLabel.Text = string.format("STAMINA %d%%", math.floor(staminaRatio * 100 + 0.5))
end
local function renderTimer(seconds: number)
	timerLabel.Visible = timerVisible
	local s = math.max(0, math.floor(seconds))
	timerLabel.Text = string.format("%s%02d:%02d", overtime and "OT " or "", math.floor(s / 60), s % 60)
	timerLabel.TextColor3 = overtime and Color3.fromRGB(250, 204, 21) or Color3.new(1, 1, 1)
end
local function renderScoreboard()
	scoreLabel.Text = string.format("%d - %d", homeScore, awayScore)
	roundLabel.Text = string.format("ROUNDS %d - %d", homeRounds, awayRounds)
	local isDraw = homeScore == awayScore
	scoreLabel.TextColor3 = isDraw and Color3.fromRGB(250, 204, 21) or Color3.new(1, 1, 1)
	roundLabel.TextColor3 = isDraw and Color3.fromRGB(230, 215, 160) or Color3.fromRGB(180, 195, 220)
end
local function applyLayout()
	local cam = workspace.CurrentCamera
	local narrow = (cam and cam.ViewportSize.X or 1280) < NARROW_WIDTH
	compact = if compactOverride ~= nil then compactOverride else narrow
	scoreboard.Size = compact and UDim2.new(1, -16, 0, 46) or UDim2.new(0.36, 0, 0.11, 0)
	roundLabel.Visible = not compact
	scoreLabel.Size = compact and UDim2.new(0.4, 0, 0.9, 0) or UDim2.new(0.4, 0, 0.58, 0)
	homeLabel.Size = compact and UDim2.new(0.27, 0, 0.9, 0) or UDim2.new(0.27, 0, 0.58, 0)
	awayLabel.Size = compact and UDim2.new(0.27, 0, 0.9, 0) or UDim2.new(0.27, 0, 0.58, 0)
end

local function showGoalBanner(teamKey: string, detailText: string)
	goalBanner.BackgroundColor3 = teamKey == "away" and awayColor or homeColor
	goalBanner.Text = (teamKey == "away" and "AWAY GOAL" or "HOME GOAL") .. (detailText and detailText ~= "" and ("\n" .. detailText) or "")
	goalBanner.Visible = true
	if activeTween then activeTween:Cancel() end
	if bannerThread then pcall(task.cancel, bannerThread) end
	local targetPos = UDim2.new(0.5, 0, 0.24, 0)
	if game:GetService("GuiService").ReducedMotionEnabled then
		goalBanner.Position = targetPos
	else
		goalBanner.Position = UDim2.new(0.5, 0, -0.15, 0)
		activeTween = TweenService:Create(goalBanner, TweenInfo.new(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Position = targetPos })
		activeTween:Play()
	end
	bannerThread = task.delay(BANNER_DURATION, function()
		goalBanner.Visible = false
	end)
	table.insert(threads, bannerThread)
end

track(timerButton.Activated:Connect(function()
	timerVisible = not timerVisible
	notifyEvent:Fire("TimerVisibilityRequested", timerVisible)
	renderTimer(tonumber(timerLabel:GetAttribute("Seconds")) or 300)
end))
track(sprintButton.Activated:Connect(function()
	drainingPreview = not drainingPreview
	sprintButton.Text = drainingPreview and "Preview Drain: ON" or "Preview Drain: OFF"
end))
timerLabel:SetAttribute("Seconds", 300)

track(commandEvent.Event:Connect(function(action: string, a: any, b: any, c: any, d: any, e: any, f: any)
	if action == "SetScoreboard" then
		homeLabel.Text = tostring(a)
		awayLabel.Text = tostring(b)
		homeScore, awayScore = tonumber(c) or 0, tonumber(d) or 0
		homeRounds, awayRounds = tonumber(e) or 0, tonumber(f) or 0
		renderScoreboard()
	elseif action == "SetRoundTimer" then
		overtime = b == true
		timerLabel:SetAttribute("Seconds", math.max(0, tonumber(a) or 0))
		renderTimer(tonumber(a) or 0)
	elseif action == "SetTimerVisible" then
		timerVisible = a == true
		renderTimer(tonumber(timerLabel:GetAttribute("Seconds")) or 0)
	elseif action == "SetStamina" then
		staminaRatio = math.clamp(tonumber(a) or 0, 0, 1)
		renderStamina()
	elseif action == "SetStaminaRates" then
		drainRate, regenRate = math.max(0, tonumber(a) or STAMINA_DRAIN_RATE), math.max(0, tonumber(b) or STAMINA_REGEN_RATE)
	elseif action == "SetCooldown" then
		local i = tonumber(a) or 0
		local remaining, total = math.max(0, tonumber(b) or 0), math.max(0.001, tonumber(c) or 1)
		if cooldownRings[i] then
			local ratio = math.clamp(remaining / total, 0, 1)
			cooldownHands[i].Rotation = (1 - ratio) * 360
			cooldownRings[i].UIStroke.Color = ratio > 0 and Color3.fromRGB(245, 158, 11) or Color3.fromRGB(56, 189, 248)
			cooldownLabels[i].Text = ratio > 0 and string.format("%.1fs", remaining) or "READY"
		end
	elseif action == "ShowGoalBanner" then
		showGoalBanner(tostring(a), tostring(b or ""))
	elseif action == "SetCompact" then
		compactOverride = if type(a) == "boolean" then a else nil
		applyLayout()
	end
end))

applyLayout()
renderScoreboard()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout)) end
table.insert(threads, task.spawn(function()
	while alive do
		task.wait(0.1)
		staminaRatio = math.clamp(staminaRatio + (drainingPreview and -drainRate or regenRate) * 0.1, 0, 1)
		renderStamina()
	end
end))

track(gui.Destroying:Connect(function()
	alive = false
	if activeTween then activeTween:Cancel() end
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
