-- 3D Tactical Radial Weapon & Ability Wheel (T12) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: radial selection UI and callbacks only; weapon equip, ammo changes, cooldown authority and time scale belong to your scripts.
-- Config: MAX_SLOTS = 8 (maximum number of radial slots; unused or unassigned icon slots show the EMPTY style).
-- Config: WHEEL_RADIUS_PX = 185 (radius in pixels from screen center to slot centers; shrinks on narrow viewports).
-- Config: SLOW_MO_ON_OPEN = true (whether opening requests slow-motion by default; toggleable via SetSlowMoEnabled).
-- Public BindableEvent: child "RadialWheelCommand" of the ScreenGui accepts commands from your client scripts.
-- Fire("OpenWheel", isOpen) or Fire("ToggleWheel"): opens or closes the radial wheel overlay.
-- Fire("SetSlot", index, label, iconText, ammo, charge01, cooldownRatio01): configures one of the 8 slots (iconText "" renders EMPTY).
-- Fire("SetAmmo", index, ammo, reserve): updates ammo readout for a slot (center hub shows selected slot ammo).
-- Fire("SetCharge", index, charge01): updates charge percentage readout for a slot (0..1).
-- Fire("SetCooldown", index, cooldownRatio01): sets cooldown sector arc (0 = ready, >0 = cooling and unselectable).
-- Fire("SetSlowMoEnabled", enabled): turns the on-open slow-motion request on or off without changing game physics here.
-- Public output BindableEvent: child "RadialWheelLocalEvent" fires "SlotConfirmed" (index, slotKey) and "TimeScaleRequest" (scaleNumber).
-- Input contract (mouse): hold Tab to open, move mouse toward a sector to highlight, release Tab to confirm and close.
-- Input contract (gamepad): hold ButtonL2 (or ButtonR2) to open, Thumbstick1/Thumbstick2 direction highlights a slot, release to confirm.
-- Input contract (touch): tap a slot button (Activated) to highlight and immediately emit SlotConfirmed; Cancel button closes without choosing.
-- Cooldown contract: slots with cooldownRatio > 0 light cooldownArcs sector segments and ignore selection until ratio reaches 0.
-- Slow-mo contract: this script NEVER changes workspace physics; it emits TimeScaleRequest (0.25 or 1) and shows dimOverlay locally.
-- Layout contract: UDim2 sizing, ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false), responsive ViewportSize scaling.
-- Input contract: TextButtons use Activated; hold-release gestures use UserInputService.InputBegan / InputEnded.
-- Cleanup contract: all RBXScriptConnection objects and task threads are disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn/task.wait/task.delay only; properties are assigned before Parent via make().
-- Dependencies: Roblox Players and UserInputService services only; no remote calls or asset IDs included.
-- Public signature recap: Command SetSlot / SetAmmo / SetCharge / SetCooldown / OpenWheel / SetSlowMoEnabled.

local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local MAX_SLOTS = 8
local WHEEL_RADIUS_PX = 185
local ARC_SEGMENTS = 16
local SLOW_MO_ON_OPEN = true
local SLOW_MO_SCALE = 0.25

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

local oldGui = playerGui:FindFirstChild("TacticalRadialWheel")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "TacticalRadialWheel"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "RadialWheelCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "RadialWheelLocalEvent" }, gui)
local dimOverlay = make("Frame", { Name = "DimOverlay", Size = UDim2.new(1, 0, 1, 0), BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 1, BorderSizePixel = 0, Visible = false, ZIndex = 1 }, gui)
local wheelRoot = make("Frame", { Name = "WheelRoot", Size = UDim2.new(0, 560, 0, 560), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.5, 0), BackgroundTransparency = 1, Visible = false, ZIndex = 2 }, gui)
local hub = make("Frame", { Size = UDim2.new(0, 176, 0, 176), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.5, 0), BackgroundColor3 = Color3.fromRGB(14, 20, 34), BorderSizePixel = 0, ZIndex = 4 }, wheelRoot)
corner(hub, 999)
make("UIStroke", { Color = Color3.fromRGB(56, 189, 248), Thickness = 3 }, hub)
local hubNameLabel = make("TextLabel", { Size = UDim2.new(1, -12, 0, 28), Position = UDim2.new(0, 6, 0, 26), BackgroundTransparency = 1, Text = "SELECT SLOT", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 13, ZIndex = 5 }, hub)
local ammoLabel = make("TextLabel", { Size = UDim2.new(1, -12, 0, 32), Position = UDim2.new(0, 6, 0, 58), BackgroundTransparency = 1, Text = "-- / --", TextColor3 = Color3.fromRGB(125, 232, 255), Font = Enum.Font.GothamBlack, TextSize = 20, ZIndex = 5 }, hub)
local chargeLabel = make("TextLabel", { Size = UDim2.new(1, -12, 0, 26), Position = UDim2.new(0, 6, 0, 96), BackgroundTransparency = 1, Text = "CHG 0%", TextColor3 = Color3.fromRGB(250, 214, 90), Font = Enum.Font.GothamBold, TextSize = 13, ZIndex = 5 }, hub)
local closeButton = make("TextButton", { Size = UDim2.new(0, 92, 0, 24), Position = UDim2.new(0.5, -46, 1, -30), BackgroundColor3 = Color3.fromRGB(40, 50, 72), Text = "CANCEL", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 11, ZIndex = 5 }, hub)
corner(closeButton, 6)

local slotKeys: { string } = {}
local slotNames: { string } = {}
local ammoValues: { string } = {}
local chargeValues: { number } = {}
local cooldownRatio: { number } = {}
local slotButtons: { TextButton } = {}
local cooldownArcs: { { Frame } } = {}
local slotNameLabels: { TextLabel } = {}
local highlightedIndex = 0
local wheelOpen = false
local slowMoEnabled = SLOW_MO_ON_OPEN
local openKey: Enum.KeyCode? = nil
local touchOrigin: Vector2? = nil
local highlightSlot: (number) -> ()
local commitSelection: () -> ()
local setOpen: (boolean) -> ()

for i = 1, MAX_SLOTS do
	slotKeys[i] = "slot_" .. i
	slotNames[i] = "EMPTY"
	ammoValues[i] = "--"
	chargeValues[i] = 0
	cooldownRatio[i] = 0
	local angle = (i - 1) / MAX_SLOTS * math.pi * 2 - math.pi / 2
	local cx = 280 + math.cos(angle) * WHEEL_RADIUS_PX
	local cy = 280 + math.sin(angle) * WHEEL_RADIUS_PX
	local btn = make("TextButton", { Name = "Slot" .. i, Size = UDim2.new(0, 92, 0, 92), Position = UDim2.new(0, cx - 46, 0, cy - 46), BackgroundColor3 = Color3.fromRGB(24, 32, 52), BackgroundTransparency = 0.12, Text = "EMPTY", TextColor3 = Color3.fromRGB(120, 130, 150), Font = Enum.Font.GothamBold, TextSize = 13, ZIndex = 4, AutoButtonColor = false }, wheelRoot)
	corner(btn, 999)
	make("UIStroke", { Color = Color3.fromRGB(56, 189, 248), Thickness = 2, Transparency = 0.7 }, btn)
	slotNameLabels[i] = make("TextLabel", { Size = UDim2.new(1, -6, 0, 22), Position = UDim2.new(0, 3, 1, -26), BackgroundTransparency = 1, Text = "EMPTY", TextColor3 = Color3.fromRGB(170, 185, 210), Font = Enum.Font.Gotham, TextSize = 10, ZIndex = 5 }, btn)
	cooldownArcs[i] = {}
	for s = 1, ARC_SEGMENTS do
		local a = (s - 1) / ARC_SEGMENTS * math.pi * 2 - math.pi / 2
		local tick = make("Frame", { Size = UDim2.new(0, 6, 0, 14), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, math.cos(a) * 53, 0.5, math.sin(a) * 53), Rotation = math.deg(a) + 90, BackgroundColor3 = Color3.fromRGB(56, 189, 248), BorderSizePixel = 0, Visible = false, ZIndex = 3 }, btn)
		corner(tick, 2)
		cooldownArcs[i][s] = tick :: Frame
	end
	slotButtons[i] = btn :: TextButton
	track(btn.Activated:Connect(function()
		if not wheelOpen or cooldownRatio[i] > 0 or slotNames[i] == "EMPTY" then return end
		highlightSlot(i)
		commitSelection()
	end))
end

highlightSlot = function(index: number)
	if index < 1 or index > MAX_SLOTS or cooldownRatio[index] > 0 then return end
	highlightedIndex = index
	for j, btn in ipairs(slotButtons) do
		local st = btn:FindFirstChildOfClass("UIStroke") :: UIStroke
		st.Transparency = j == index and 0 or 0.7
		st.Thickness = j == index and 3 or 2
	end
	hubNameLabel.Text = string.upper(slotNames[index])
	ammoLabel.Text = ammoValues[index]
	chargeLabel.Text = "CHG " .. math.floor(chargeValues[index] * 100 + 0.5) .. "%"
end

local function renderCooldown(i: number)
	local lit = math.ceil(cooldownRatio[i] * ARC_SEGMENTS - 1e-6)
	for s = 1, ARC_SEGMENTS do cooldownArcs[i][s].Visible = s <= lit end
	slotButtons[i].BackgroundTransparency = cooldownRatio[i] > 0 and 0.55 or 0.12
end

commitSelection = function()
	if highlightedIndex < 1 then return end
	notifyEvent:Fire("SlotConfirmed", highlightedIndex, slotKeys[highlightedIndex])
	setOpen(false)
end

setOpen = function(open: boolean)
	if wheelOpen == open then return end
	wheelOpen = open
	wheelRoot.Visible = open
	dimOverlay.Visible = open
	dimOverlay.BackgroundTransparency = open and 0.38 or 1
	if open then
		local found = 0
		for i = 1, MAX_SLOTS do
			if cooldownRatio[i] <= 0 and slotNames[i] ~= "EMPTY" and found == 0 then found = i end
		end
		if found > 0 then highlightSlot(found) end
		if slowMoEnabled then notifyEvent:Fire("TimeScaleRequest", SLOW_MO_SCALE) end
	else
		openKey = nil
		touchOrigin = nil
		if slowMoEnabled then notifyEvent:Fire("TimeScaleRequest", 1) end
	end
end

local function pickByVector(dx: number, dy: number)
	if math.sqrt(dx * dx + dy * dy) < 24 then return end
	local angle = math.atan2(dy, dx) + math.pi / 2
	if angle < 0 then angle = angle + math.pi * 2 end
	local idx = math.floor(angle / (math.pi * 2) * MAX_SLOTS + 0.5) % MAX_SLOTS + 1
	highlightSlot(idx)
end

local function scaleSlots()
	local cam = workspace.CurrentCamera
	local radius = WHEEL_RADIUS_PX
	if cam and cam.ViewportSize.X < 680 then radius = WHEEL_RADIUS_PX * 0.74 end
	wheelRoot.Size = UDim2.new(0, radius * 2 + 130, 0, radius * 2 + 130)
	local half = (radius * 2 + 130) / 2
	for i = 1, MAX_SLOTS do
		local angle = (i - 1) / MAX_SLOTS * math.pi * 2 - math.pi / 2
		slotButtons[i].Position = UDim2.new(0, half + math.cos(angle) * radius - 46, 0, half + math.sin(angle) * radius - 46)
	end
end
scaleSlots()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(scaleSlots)) end

track(UserInputService.InputBegan:Connect(function(io: InputObject, processed: boolean)
	if processed then return end
	if io.KeyCode == Enum.KeyCode.Tab or io.KeyCode == Enum.KeyCode.ButtonL2 or io.KeyCode == Enum.KeyCode.ButtonR2 then
		openKey = io.KeyCode
		setOpen(true)
	elseif io.UserInputType == Enum.UserInputType.Touch and wheelOpen then
		touchOrigin = io.Position
	end
end))
track(UserInputService.InputChanged:Connect(function(io: InputObject)
	if not wheelOpen then return end
	if io.UserInputType == Enum.UserInputType.MouseMovement and not openKey then
		local center = gui.AbsoluteSize * 0.5
		pickByVector(io.Position.X - center.X, io.Position.Y - center.Y)
	elseif io.UserInputType == Enum.UserInputType.Thumbstick1 or io.UserInputType == Enum.UserInputType.Thumbstick2 then
		pickByVector(io.Position.X * 120, -io.Position.Y * 120)
	elseif io.UserInputType == Enum.UserInputType.Touch and touchOrigin then
		pickByVector(io.Position.X - touchOrigin.X, io.Position.Y - touchOrigin.Y)
	end
end))
track(UserInputService.InputEnded:Connect(function(io: InputObject)
	if openKey and (io.KeyCode == openKey or io.UserInputType == Enum.UserInputType.Gamepad1) then
		if highlightedIndex > 0 and cooldownRatio[highlightedIndex] <= 0 and slotNames[highlightedIndex] ~= "EMPTY" then commitSelection() else setOpen(false) end
	elseif io.UserInputType == Enum.UserInputType.Touch then
		touchOrigin = nil
	end
end))
track(closeButton.Activated:Connect(function()
	setOpen(false)
end))

track(commandEvent.Event:Connect(function(action: string, ...: any)
	local a, b, c, d, e, f = ...
	if action == "OpenWheel" then
		setOpen(a == true)
	elseif action == "ToggleWheel" then
		setOpen(not wheelOpen)
	elseif action == "SetSlot" then
		local i = tonumber(a) or 0
		if i >= 1 and i <= MAX_SLOTS then
			slotKeys[i] = tostring(b or ("slot_" .. i))
			slotNames[i] = tostring(b or "SLOT " .. i)
			local icon = (c and tostring(c) ~= "") and tostring(c) or "EMPTY"
			slotButtons[i].Text = icon
			slotNameLabels[i].Text = icon == "EMPTY" and "EMPTY" or slotNames[i]
			if d ~= nil then ammoValues[i] = tostring(d) end
			if e ~= nil then chargeValues[i] = math.clamp(tonumber(e) or 0, 0, 1) end
			if f ~= nil then cooldownRatio[i] = math.clamp(tonumber(f) or 0, 0, 1) end
			renderCooldown(i)
			if i == highlightedIndex then highlightSlot(i) end
		end
	elseif action == "SetAmmo" then
		local i = tonumber(a) or 0
		if i >= 1 and i <= MAX_SLOTS then
			ammoValues[i] = tostring(b) .. (c ~= nil and ("/" .. tostring(c)) or "")
			if i == highlightedIndex then ammoLabel.Text = ammoValues[i] end
		end
	elseif action == "SetCharge" then
		local i = tonumber(a) or 0
		if i >= 1 and i <= MAX_SLOTS then
			chargeValues[i] = math.clamp(tonumber(b) or 0, 0, 1)
			if i == highlightedIndex then chargeLabel.Text = "CHG " .. math.floor(chargeValues[i] * 100 + 0.5) .. "%" end
		end
	elseif action == "SetCooldown" then
		local i = tonumber(a) or 0
		if i >= 1 and i <= MAX_SLOTS then
			cooldownRatio[i] = math.clamp(tonumber(b) or 0, 0, 1)
			renderCooldown(i)
		end
	elseif action == "SetSlowMoEnabled" then
		slowMoEnabled = a == true
	end
end))

track(gui.Destroying:Connect(function()
	alive = false
	if wheelOpen then notifyEvent:Fire("TimeScaleRequest", 1) end
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
