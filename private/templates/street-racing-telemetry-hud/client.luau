-- Racing Telemetry & Drift Gauge HUD (T10) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: local UI state only; vehicle velocity, gear physics, nitro amount, lap timing, drift scoring and race position are computed by your scripts.
-- Config: MAX_SPEED_KMH = 280 (speedometer scale maximum used to rotate the speedRing needle; input SetSpeed is always km/h).
-- Config: GEAR_FLASH_DURATION = 0.18 (seconds the gear badge flashes on gear change).
-- Config: SETTLE_DURATION = 2.6 (seconds the drift settlement banner stays visible).
-- Config: NARROW_WIDTH = 720 (viewport width in px that switches to the compact full-width telemetry strip).
-- Public BindableEvent: child "RacingTelemetryCommand" of the ScreenGui accepts UI commands from your client scripts.
-- Fire("SetSpeed", speedKmh): updates the digital speedometer and speedRing needle (converted to MPH locally when unit is MPH).
-- Fire("SetSpeedUnit", unit): unit is "KMH" or "MPH"; switches displayed unit label and conversion.
-- Fire("SetDriftScore", points, multiplier): updates live drift score and driftMultiplier ("DRIFT x2.5 +1250").
-- Fire("SettleDrift", points, multiplier): pops up driftSettleBanner with the banked total (points * multiplier) for SETTLE_DURATION.
-- Fire("SetGear", gearNumber): updates gear badge and flashes it for GEAR_FLASH_DURATION whenever the value changes.
-- Fire("SetBoost", boostRatio01): updates the external nitro/boost meter width and percent text (no local key drain).
-- Fire("SetLapTimes", currentLapSeconds, bestLapSeconds, deltaSeconds): updates current lap, bestLapLabel and colored deltaLabel.
-- Fire("SetPosition", position, totalRacers, gapAheadMeters): updates position bar and gapAhead text (distance to car ahead).
-- Local output BindableEvent: child "RacingTelemetryLocalEvent" emits "SpeedUnitChanged" (unit) when the unit button is clicked.
-- Speed contract: speedRing is a circular gauge with a rotating needle; SetSpeedUnit converts display values only.
-- Drift contract: driftMultiplier and driftSettleBanner only visualize numbers passed in; combo banking rules live outside.
-- Boost contract: SetBoost is the sole writer of the nitro bar; the script never polls keys or vehicle assemblies.
-- Lap contract: negative deltaSeconds is colored green (faster than best) and positive deltaSeconds red; times format M:SS.cc.
-- Layout contract: UDim2 sizing, ScreenGui ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false).
-- Cleanup contract: connections and task threads (flash and banner timers) are cancelled on gui.Destroying.
-- Method contract: task.delay used for visual flashes/banners; unit toggle button uses Activated; Parent set last.
-- Dependencies: Roblox Players service only; zero reads of vehicle physics parts, assemblies or Lighting.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local MAX_SPEED_KMH = 280
local GEAR_FLASH_DURATION = 0.18
local SETTLE_DURATION = 2.6
local NARROW_WIDTH = 720

local connections: { RBXScriptConnection } = {}
local threads: { thread } = {}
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
local function neonCorner(inst: Instance, r: number)
	make("UICorner", { CornerRadius = UDim.new(0, r) }, inst)
end

local oldGui = playerGui:FindFirstChild("StreetRacingTelemetryHUD")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "StreetRacingTelemetryHUD"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "RacingTelemetryCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "RacingTelemetryLocalEvent" }, gui)

local raceBar = make("Frame", { Name = "PositionLapBar", Size = UDim2.new(0.3, 0, 0.09, 0), Position = UDim2.new(0, 16, 0, 12), BackgroundColor3 = Color3.fromRGB(10, 15, 26), BorderSizePixel = 0 }, gui)
neonCorner(raceBar, 10)
make("UIStroke", { Color = Color3.fromRGB(34, 211, 238), Thickness = 2 }, raceBar)
local positionLabel = make("TextLabel", { Size = UDim2.new(0.94, 0, 0.44, 0), Position = UDim2.new(0.03, 0, 0.06, 0), BackgroundTransparency = 1, Text = "POS 1 / 1", TextColor3 = Color3.fromRGB(34, 211, 238), TextSize = 18, Font = Enum.Font.GothamBlack, TextXAlignment = Enum.TextXAlignment.Left }, raceBar)
local gapLabel = make("TextLabel", { Size = UDim2.new(0.94, 0, 0.44, 0), Position = UDim2.new(0.03, 0, 0.5, 0), BackgroundTransparency = 1, Text = "GAP AHEAD --", TextColor3 = Color3.fromRGB(226, 232, 240), TextSize = 13, Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Left }, raceBar)

local cluster = make("Frame", { Name = "TelemetryCluster", AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -16, 1, -16), Size = UDim2.new(0.26, 0, 0.27, 0), BackgroundColor3 = Color3.fromRGB(10, 15, 26), BorderSizePixel = 0 }, gui)
neonCorner(cluster, 12)
make("UIStroke", { Color = Color3.fromRGB(34, 211, 238), Thickness = 2 }, cluster)

local speedRing = make("Frame", { Name = "SpeedRing", Size = UDim2.new(0, 92, 0, 92), Position = UDim2.new(0, 10, 0, 10), BackgroundColor3 = Color3.fromRGB(18, 26, 42), BorderSizePixel = 0 }, cluster)
make("UICorner", { CornerRadius = UDim.new(1, 0) }, speedRing)
make("UIStroke", { Color = Color3.fromRGB(34, 211, 238), Thickness = 3 }, speedRing)
local speedNeedle = make("Frame", { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 0.5, 0), Size = UDim2.new(0, 3, 0.4, 0), BackgroundColor3 = Color3.fromRGB(244, 114, 182), BorderSizePixel = 0 }, speedRing)
local speedValueLabel = make("TextLabel", { Size = UDim2.new(0.56, -12, 0, 42), Position = UDim2.new(0, 108, 0, 12), BackgroundTransparency = 1, Text = "0", TextColor3 = Color3.fromRGB(248, 250, 252), TextSize = 34, Font = Enum.Font.GothamBlack, TextXAlignment = Enum.TextXAlignment.Left }, cluster)
local unitButton = make("TextButton", { Size = UDim2.new(0, 56, 0, 24), Position = UDim2.new(0, 110, 0, 58), BackgroundColor3 = Color3.fromRGB(24, 40, 62), Text = "KMH", TextColor3 = Color3.fromRGB(34, 211, 238), TextSize = 13, Font = Enum.Font.GothamBlack }, cluster)
neonCorner(unitButton, 5)
local gearLabel = make("TextLabel", { Size = UDim2.new(0, 54, 0, 40), Position = UDim2.new(1, -64, 0, 12), BackgroundColor3 = Color3.fromRGB(34, 211, 238), Text = "G1", TextColor3 = Color3.fromRGB(8, 15, 24), TextSize = 20, Font = Enum.Font.GothamBlack }, cluster)
neonCorner(gearLabel, 8)

local boostBg = make("Frame", { Size = UDim2.new(0.9, 0, 0, 14), Position = UDim2.new(0.05, 0, 0, 112), BackgroundColor3 = Color3.fromRGB(30, 41, 59), BorderSizePixel = 0 }, cluster)
neonCorner(boostBg, 5)
local boostFill = make("Frame", { Size = UDim2.new(1, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(56, 189, 248), BorderSizePixel = 0 }, boostBg)
neonCorner(boostFill, 5)
local lapCurrentLabel = make("TextLabel", { Size = UDim2.new(0.5, 0, 0, 20), Position = UDim2.new(0.05, 0, 0, 134), BackgroundTransparency = 1, Text = "LAP 0:00.00", TextColor3 = Color3.new(1, 1, 1), TextSize = 12, Font = Enum.Font.GothamBold }, cluster)
local bestLapLabel = make("TextLabel", { Size = UDim2.new(0.48, 0, 0, 20), Position = UDim2.new(0.47, 0, 0, 134), BackgroundTransparency = 1, Text = "BEST --", TextColor3 = Color3.fromRGB(148, 163, 184), TextSize = 11, Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Right }, cluster)
local deltaLabel = make("TextLabel", { Size = UDim2.new(0.9, 0, 0, 18), Position = UDim2.new(0.05, 0, 0, 156), BackgroundTransparency = 1, Text = "DELTA --", TextColor3 = Color3.fromRGB(148, 163, 184), TextSize = 12, Font = Enum.Font.GothamBold }, cluster)
local driftLabel = make("TextLabel", { Name = "DriftScoreBanner", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 12), Size = UDim2.new(0.32, 0, 0, 42), BackgroundColor3 = Color3.fromRGB(28, 14, 38), BackgroundTransparency = 0.12, Text = "DRIFT x1.0  +0", TextColor3 = Color3.fromRGB(244, 114, 182), TextSize = 18, Font = Enum.Font.GothamBlack, Visible = false }, gui)
neonCorner(driftLabel, 10)
local driftSettleBanner = make("TextLabel", { Name = "DriftSettleBanner", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -20), Size = UDim2.new(0.3, 0, 0, 44), BackgroundColor3 = Color3.fromRGB(190, 40, 110), Text = "", TextColor3 = Color3.new(1, 1, 1), TextSize = 20, Font = Enum.Font.GothamBlack, Visible = false }, gui)
neonCorner(driftSettleBanner, 12)

local speedUnit, speedKmhValue, driftMultiplier = "KMH", 0, 1
local gapAhead, lastGear = 0, 1
local gearFlashThread: thread? = nil
local settleThread: thread? = nil

local function formatLap(sec: number): string
	local s = math.max(0, sec)
	local mins = math.floor(s / 60)
	local rem = s - mins * 60
	return string.format("%d:%05.2f", mins, rem)
end
local function renderSpeed()
	local shown = speedUnit == "MPH" and speedKmhValue * 0.621371 or speedKmhValue
	speedValueLabel.Text = tostring(math.floor(shown + 0.5))
	unitButton.Text = speedUnit
	speedNeedle.Rotation = -120 + math.clamp(speedKmhValue / MAX_SPEED_KMH, 0, 1) * 240
end
local function setSpeedUnit(unit: string)
	speedUnit = unit == "MPH" and "MPH" or "KMH"
	renderSpeed()
end

track(unitButton.Activated:Connect(function()
	setSpeedUnit(speedUnit == "KMH" and "MPH" or "KMH")
	notifyEvent:Fire("SpeedUnitChanged", speedUnit)
end))

track(commandEvent.Event:Connect(function(action: string, a: any, b: any, c: any)
	if action == "SetSpeed" then
		speedKmhValue = math.max(0, tonumber(a) or 0)
		renderSpeed()
	elseif action == "SetSpeedUnit" then
		setSpeedUnit(tostring(a))
	elseif action == "SetDriftScore" then
		driftMultiplier = math.max(0, tonumber(b) or 1)
		driftLabel.Visible = true
		driftLabel.Text = string.format("DRIFT x%.1f  +%d", driftMultiplier, math.floor(tonumber(a) or 0))
	elseif action == "SettleDrift" then
		local pts, mult = math.floor(tonumber(a) or 0), math.max(0, tonumber(b) or 1)
		driftLabel.Visible = false
		driftSettleBanner.Text = string.format("BANKED +%d PTS  (x%.1f)", math.floor(pts * mult + 0.5), mult)
		driftSettleBanner.Visible = true
		if settleThread then pcall(task.cancel, settleThread) end
		settleThread = task.delay(SETTLE_DURATION, function() driftSettleBanner.Visible = false end)
		table.insert(threads, settleThread)
	elseif action == "SetGear" then
		local gear = math.max(0, math.floor(tonumber(a) or 1))
		gearLabel.Text = "G" .. gear
		if gear ~= lastGear then
			lastGear = gear
			gearLabel.BackgroundColor3 = Color3.fromRGB(250, 204, 21)
			if gearFlashThread then pcall(task.cancel, gearFlashThread) end
			gearFlashThread = task.delay(GEAR_FLASH_DURATION, function() gearLabel.BackgroundColor3 = Color3.fromRGB(34, 211, 238) end)
			table.insert(threads, gearFlashThread)
		end
	elseif action == "SetBoost" then
		local ratio = math.clamp(tonumber(a) or 0, 0, 1)
		boostFill.Size = UDim2.new(ratio, 0, 1, 0)
	elseif action == "SetLapTimes" then
		local current, best, delta = tonumber(a) or 0, tonumber(b) or 0, tonumber(c) or 0
		lapCurrentLabel.Text = "LAP " .. formatLap(current)
		bestLapLabel.Text = "BEST " .. (best > 0 and formatLap(best) or "--")
		deltaLabel.Text = string.format("DELTA %+.2fs", delta)
		deltaLabel.TextColor3 = delta < 0 and Color3.fromRGB(74, 222, 128) or (delta > 0 and Color3.fromRGB(248, 113, 113) or Color3.fromRGB(148, 163, 184))
	elseif action == "SetPosition" then
		gapAhead = math.max(0, tonumber(c) or 0)
		positionLabel.Text = string.format("POS %d / %d", math.floor(tonumber(a) or 1), math.floor(tonumber(b) or 1))
		gapLabel.Text = gapAhead > 0 and string.format("CAR AHEAD +%.1fm", gapAhead) or "LEADING / NO CAR AHEAD"
	end
end))

local function applyLayout()
	local cam = workspace.CurrentCamera
	local narrow = (cam and cam.ViewportSize.X or 1280) < NARROW_WIDTH
	cluster.Size = narrow and UDim2.new(0.92, 0, 0, 186) or UDim2.new(0.26, 0, 0.27, 0)
	raceBar.Size = narrow and UDim2.new(0.92, 0, 0, 68) or UDim2.new(0.3, 0, 0.09, 0)
	driftLabel.Position = UDim2.new(0.5, 0, 0, narrow and 84 or 12)
end
applyLayout()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout)) end

track(gui.Destroying:Connect(function()
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
