-- Campfire Survival & Day-Night Tracker HUD (T07) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: local UI state only; day-night cycle, Lighting, campfire burn, temperature and inventory authority stay in your game scripts.
-- Config: WARM_THRESHOLD = 0.65 (warmth ratio above which the bar uses the warm threshold style).
-- Config: COLD_THRESHOLD = 0.35 (warmth ratio below which the bar uses the cold threshold style).
-- Config: NARROW_WIDTH = 720 (viewport width in px that switches panels to the compact full-width arrangement).
-- Public BindableEvent: child "CampfireCommand" of the ScreenGui accepts UI commands from your client scripts.
-- Fire("SetDayPhase", phase, progressRatio01, dayNumber): phase is "day" or "night"; updates clock label, ring hand and DAY_COLORS/NIGHT_COLORS palette.
-- Fire("SetCampfireFuel", fuelRatio01, extinguishSeconds): updates campfire fuel bar, current fuel percent and extinguish countdown text.
-- Fire("SetWarmth", warmthRatio01, nearFire): updates warmth bar and nearFire-driven warming/cooling threshold styles.
-- Fire("SetWoodCount", count): updates the wood icon+number slot (slot 1 of itemSlots).
-- Fire("SetItemCount", slotIndex, count): updates any compact item slot (1=wood, 2=stone, 3=berries, 4=torch).
-- Fire("SetNightWarning", isEnabled): switches the night warning on/off (screen edge darkening frames plus nightWarningLabel text).
-- Local output BindableEvent: child "CampfireLocalEvent" of the ScreenGui emits events for your own game scripts.
-- Event "PhaseChanged" (phase): fired locally when the displayed phase changes via SetDayPhase or the local preview button.
-- Event "NightWarningToggled" (isEnabled): fired when the player clicks the warning switch button via Activated.
-- Ring clock contract: phaseRing frame holds a rotating phaseHand driven by progressRatio01; no real-world or Lighting clock is touched.
-- Fuel contract: extinguishSeconds is passed from outside and formatted as MM:SS for display only.
-- Palette contract: DAY_COLORS and NIGHT_COLORS tables define accent, background and text Color3 values for day/night themes.
-- Warning contract: nightEdgeFrames (4 edge strips) and nightWarningLabel share one Visible flag; buttons use Activated.
-- Layout contract: UDim2 sizing, ScreenGui ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false).
-- Cleanup contract: every RBXScriptConnection and task thread is disconnected/cancelled on gui.Destroying.
-- Method contract: task.delay used only to refresh cached viewport composition; Instance properties set before Parent.
-- Dependencies: Roblox Players service only; no RemoteEvents, Lighting writes or survival simulation included.
-- Authority boundary: lighting transitions, hunger/cold damage and resource pickups stay with your authoritative scripts.
local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local WARM_THRESHOLD = 0.65
local COLD_THRESHOLD = 0.35
local NARROW_WIDTH = 720
local DAY_COLORS = { accent = Color3.fromRGB(250, 204, 21), bg = Color3.fromRGB(38, 32, 22), text = Color3.fromRGB(255, 247, 214) }
local NIGHT_COLORS = { accent = Color3.fromRGB(96, 165, 250), bg = Color3.fromRGB(18, 24, 42), text = Color3.fromRGB(214, 230, 255) }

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

local oldGui = playerGui:FindFirstChild("ForestCampfireSurvivalHUD")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "ForestCampfireSurvivalHUD"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "CampfireCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "CampfireLocalEvent" }, gui)

local topPanel = make("Frame", { Name = "DayNightPanel", Size = UDim2.new(0.26, 0, 0.15, 0), Position = UDim2.new(0.37, 0, 0, 10), BackgroundColor3 = DAY_COLORS.bg, BorderSizePixel = 0 }, gui)
make("UICorner", { CornerRadius = UDim.new(0, 12) }, topPanel)
make("UIStroke", { Color = DAY_COLORS.accent, Thickness = 2 }, topPanel)
local phaseRing = make("Frame", { Name = "PhaseRing", Size = UDim2.new(0, 64, 0, 64), Position = UDim2.new(0, 12, 0, 12), BackgroundTransparency = 1, BorderSizePixel = 0 }, topPanel)
make("UIStroke", { Color = DAY_COLORS.accent, Thickness = 4 }, phaseRing)
make("UICorner", { CornerRadius = UDim.new(1, 0) }, phaseRing)
local phaseHand = make("Frame", { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 0.5, 0), Size = UDim2.new(0, 3, 0.42, 0), BackgroundColor3 = DAY_COLORS.accent, BorderSizePixel = 0 }, phaseRing)
make("UICorner", { CornerRadius = UDim.new(0, 2) }, phaseHand)
local clockLabel = make("TextLabel", { Size = UDim2.new(1, -90, 0, 34), Position = UDim2.new(0, 86, 0, 14), BackgroundTransparency = 1, Text = "DAY 1", TextColor3 = DAY_COLORS.text, TextSize = 22, Font = Enum.Font.GothamBlack, TextXAlignment = Enum.TextXAlignment.Left }, topPanel)
local phaseSubLabel = make("TextLabel", { Size = UDim2.new(1, -90, 0, 24), Position = UDim2.new(0, 86, 0, 52), BackgroundTransparency = 1, Text = "Cycle progress 0%", TextColor3 = DAY_COLORS.text, TextSize = 14, Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Left }, topPanel)

local statsPanel = make("Frame", { Name = "SurvivalStats", Size = UDim2.new(0.27, 0, 0.27, 0), Position = UDim2.new(0, 16, 1, -16), AnchorPoint = Vector2.new(0, 1), BackgroundColor3 = Color3.fromRGB(28, 22, 18), BorderSizePixel = 0 }, gui)
make("UICorner", { CornerRadius = UDim.new(0, 12) }, statsPanel)
make("UIStroke", { Color = Color3.fromRGB(150, 104, 58), Thickness = 2 }, statsPanel)
make("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, statsPanel)
make("UIPadding", { PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10) }, statsPanel)

local fuelLabel = make("TextLabel", { Size = UDim2.new(1, 0, 0, 20), BackgroundTransparency = 1, Text = "CAMPFIRE FUEL", TextColor3 = Color3.fromRGB(255, 224, 178), TextSize = 13, Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = 1 }, statsPanel)
local fuelBg = make("Frame", { Size = UDim2.new(1, 0, 0, 16), BackgroundColor3 = Color3.fromRGB(44, 34, 26), LayoutOrder = 2 }, statsPanel)
make("UICorner", { CornerRadius = UDim.new(0, 5) }, fuelBg)
local fuelFill = make("Frame", { Size = UDim2.new(0.72, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(249, 115, 22), BorderSizePixel = 0 }, fuelBg)
make("UICorner", { CornerRadius = UDim.new(0, 5) }, fuelFill)

local warmthLabel = make("TextLabel", { Size = UDim2.new(1, 0, 0, 20), BackgroundTransparency = 1, Text = "WARMTH", TextColor3 = Color3.fromRGB(255, 214, 190), TextSize = 13, Font = Enum.Font.GothamBold, TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = 3 }, statsPanel)
local warmthBg = make("Frame", { Size = UDim2.new(1, 0, 0, 16), BackgroundColor3 = Color3.fromRGB(44, 34, 26), LayoutOrder = 4 }, statsPanel)
make("UICorner", { CornerRadius = UDim.new(0, 5) }, warmthBg)
local warmthFill = make("Frame", { Size = UDim2.new(0.84, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(239, 110, 70), BorderSizePixel = 0 }, warmthBg)
make("UICorner", { CornerRadius = UDim.new(0, 5) }, warmthFill)

local itemRow = make("Frame", { Size = UDim2.new(1, 0, 0, 48), BackgroundTransparency = 1, LayoutOrder = 5 }, statsPanel)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6) }, itemRow)
local ITEM_ICONS = { "W", "S", "B", "T" }
local itemSlots: { TextLabel } = {}
for i = 1, 4 do
	local slot = make("Frame", { Size = UDim2.new(0.25, -5, 1, 0), BackgroundColor3 = Color3.fromRGB(40, 32, 24), LayoutOrder = i }, itemRow)
	make("UICorner", { CornerRadius = UDim.new(0, 6) }, slot)
	local icon = make("TextLabel", { Size = UDim2.new(0.42, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(110, 74, 40), Text = ITEM_ICONS[i], TextColor3 = Color3.fromRGB(255, 240, 210), TextSize = 16, Font = Enum.Font.GothamBlack }, slot)
	make("UICorner", { CornerRadius = UDim.new(0, 5) }, icon)
	itemSlots[i] = make("TextLabel", { Size = UDim2.new(0.56, 0, 1, 0), Position = UDim2.new(0.44, 0, 0, 0), BackgroundTransparency = 1, Text = "0", TextColor3 = Color3.fromRGB(255, 248, 235), TextSize = 16, Font = Enum.Font.GothamBold }, slot) :: TextLabel
end

local nightWarningFrame = make("Frame", { Name = "NightWarningOverlay", Size = UDim2.new(1, 0, 1, 0), BackgroundTransparency = 1, Visible = false, ZIndex = 1 }, gui)
local nightEdgeFrames: { Frame } = {}
local edgeProps = {
	{ Position = UDim2.new(0, 0, 0, 0), Size = UDim2.new(1, 0, 0.09, 0) },
	{ Position = UDim2.new(0, 0, 0.91, 0), Size = UDim2.new(1, 0, 0.09, 0) },
	{ Position = UDim2.new(0, 0, 0, 0), Size = UDim2.new(0.07, 0, 1, 0) },
	{ Position = UDim2.new(0.93, 0, 0, 0), Size = UDim2.new(0.07, 0, 1, 0) },
}
for i, ep in ipairs(edgeProps) do
	nightEdgeFrames[i] = make("Frame", { Name = "Edge" .. i, Position = ep.Position, Size = ep.Size, BackgroundColor3 = Color3.fromRGB(0, 0, 0), BackgroundTransparency = 0.42, BorderSizePixel = 0, ZIndex = 1 }, nightWarningFrame) :: Frame
end
local nightWarningLabel = make("TextLabel", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 128), Size = UDim2.new(0.46, 0, 0, 38), BackgroundColor3 = Color3.fromRGB(45, 16, 18), BackgroundTransparency = 0.2, Text = "NIGHT WARNING - STAY NEAR THE CAMPFIRE", TextColor3 = Color3.fromRGB(255, 130, 120), TextSize = 16, Font = Enum.Font.GothamBlack, ZIndex = 1 }, nightWarningFrame)
make("UICorner", { CornerRadius = UDim.new(0, 8) }, nightWarningLabel)

local controlBar = make("Frame", { Size = UDim2.new(0.26, 0, 0.07, 0), Position = UDim2.new(0.37, 0, 0, 0.15), BackgroundTransparency = 1 }, gui)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 8) }, controlBar)
local phaseButton = make("TextButton", { Size = UDim2.new(0.5, -4, 1, 0), BackgroundColor3 = Color3.fromRGB(48, 38, 28), Text = "Preview Day/Night", TextColor3 = Color3.fromRGB(255, 240, 214), TextSize = 13, Font = Enum.Font.GothamBold }, controlBar)
local warnButton = make("TextButton", { Size = UDim2.new(0.5, -4, 1, 0), BackgroundColor3 = Color3.fromRGB(48, 38, 28), Text = "Toggle Night Warning", TextColor3 = Color3.fromRGB(255, 240, 214), TextSize = 13, Font = Enum.Font.GothamBold }, controlBar)
make("UICorner", { CornerRadius = UDim.new(0, 6) }, phaseButton)
make("UICorner", { CornerRadius = UDim.new(0, 6) }, warnButton)

local currentPhase, currentDay, nightWarningEnabled = "day", 1, false
local function applyPalette()
	local pal = currentPhase == "night" and NIGHT_COLORS or DAY_COLORS
	topPanel.BackgroundColor3 = pal.bg
	topPanel.UIStroke.Color = pal.accent
	phaseRing.UIStroke.Color = pal.accent
	phaseHand.BackgroundColor3 = pal.accent
	clockLabel.TextColor3 = pal.text
	phaseSubLabel.TextColor3 = pal.text
end
local function setNightWarning(enabled: boolean)
	nightWarningEnabled = enabled
	nightWarningFrame.Visible = enabled
end
local function setDayPhase(phase: string, progress: number, dayNum: number)
	local nextPhase = phase == "night" and "night" or "day"
	local changed = nextPhase ~= currentPhase
	currentPhase, currentDay = nextPhase, math.max(1, math.floor(dayNum or 1))
	local ratio = math.clamp(progress or 0, 0, 1)
	clockLabel.Text = string.upper(currentPhase) .. " " .. currentDay
	phaseSubLabel.Text = string.format("Cycle progress %d%%", math.floor(ratio * 100 + 0.5))
	phaseHand.Rotation = ratio * 360
	applyPalette()
	if changed then notifyEvent:Fire("PhaseChanged", currentPhase) end
end

track(phaseButton.Activated:Connect(function()
	setDayPhase(currentPhase == "day" and "night" or "day", 0.5, currentDay)
end))
track(warnButton.Activated:Connect(function()
	setNightWarning(not nightWarningEnabled)
	notifyEvent:Fire("NightWarningToggled", nightWarningEnabled)
end))

track(commandEvent.Event:Connect(function(action: string, a: any, b: any, c: any)
	if action == "SetDayPhase" then
		setDayPhase(tostring(a), tonumber(b) or 0, tonumber(c) or 1)
	elseif action == "SetCampfireFuel" then
		local ratio = math.clamp(tonumber(a) or 0, 0, 1)
		local extinguishSeconds = math.max(0, math.floor(tonumber(b) or 0))
		fuelFill.Size = UDim2.new(ratio, 0, 1, 0)
		fuelFill.BackgroundColor3 = ratio < 0.25 and Color3.fromRGB(235, 65, 55) or Color3.fromRGB(249, 115, 22)
		fuelLabel.Text = string.format("CAMPFIRE FUEL %d%% | OUT IN %02d:%02d", math.floor(ratio * 100 + 0.5), math.floor(extinguishSeconds / 60), extinguishSeconds % 60)
	elseif action == "SetWarmth" then
		local ratio = math.clamp(tonumber(a) or 0, 0, 1)
		local nearFire = b == true
		warmthFill.Size = UDim2.new(ratio, 0, 1, 0)
		if ratio < COLD_THRESHOLD then
			warmthFill.BackgroundColor3 = Color3.fromRGB(80, 175, 245)
		elseif ratio >= WARM_THRESHOLD or nearFire then
			warmthFill.BackgroundColor3 = Color3.fromRGB(249, 115, 22)
		else
			warmthFill.BackgroundColor3 = Color3.fromRGB(220, 180, 90)
		end
		warmthLabel.Text = nearFire and "WARMTH (NEAR FIRE - WARMING)" or string.format("WARMTH %d%%", math.floor(ratio * 100 + 0.5))
	elseif action == "SetWoodCount" then
		itemSlots[1].Text = tostring(math.max(0, math.floor(tonumber(a) or 0)))
	elseif action == "SetItemCount" then
		local slotIndex = tonumber(a) or 0
		if itemSlots[slotIndex] then itemSlots[slotIndex].Text = tostring(math.max(0, math.floor(tonumber(b) or 0))) end
	elseif action == "SetNightWarning" then
		setNightWarning(a == true)
	end
end))

local function applyLayout()
	local cam = workspace.CurrentCamera
	local narrow = (cam and cam.ViewportSize.X or 1280) < NARROW_WIDTH
	topPanel.Size = narrow and UDim2.new(1, -24, 0, 96) or UDim2.new(0.26, 0, 0.15, 0)
	topPanel.Position = narrow and UDim2.new(0, 12, 0, 6) or UDim2.new(0.37, 0, 0, 10)
	statsPanel.Size = narrow and UDim2.new(1, -24, 0, 170) or UDim2.new(0.27, 0, 0.27, 0)
	controlBar.Position = UDim2.new(0, 12, 0, narrow and 104 or 0)
end
applyLayout()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout)) end
table.insert(threads, task.delay(0.2, applyLayout))

track(gui.Destroying:Connect(function()
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
