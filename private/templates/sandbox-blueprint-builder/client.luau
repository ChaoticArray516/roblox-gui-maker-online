-- Sandbox World Builder & Blueprint Toolbar (T05) - editable LocalScript toolbar UI.
-- Placement: StarterPlayerScripts or StarterGui as a LocalScript.
-- Public scope: selection, snap/transform controls and slot naming UI; places nothing and saves no DataStore.
-- Config: PALETTE_ITEMS array of { category=..., name=..., icon=assetId } drives category tabs and icon grid.
-- Config: SNAP_STEPS = { 1, 2, 4 } and ROT_STEPS = { 15, 45, 90 } control grid and angle increments.
-- Config: SLOT_COUNT = 4 (number of local blueprint slot rows rendered in the slot panel).
-- Config: NARROW_WIDTH = 700 (viewport width px threshold for compact mobile top toolbar sizing).
-- Public interface: BindableEvent "BlueprintBuilderCommand" child of the ScreenGui receives external state.
-- Command: Fire("SetSlotState", slotIndex, name, occupied) confirms slot metadata after server save/load.
-- Command: Fire("SetSelectedItem", name) highlights an item from your placement controller.
-- Command: Fire("SetDragMode", boolean) toggles local drag mode and auto-hides the top tool bar.
-- Public interface: BindableEvent "BlueprintBuilderLocalEvent" emits intent events for your game scripts.
-- LocalEvent events: "PlacementSettingsChanged" (settings table), "BlueprintSlotAction" ({action, slot, name}).
-- BlueprintSlotAction actions: "save" (or "overwrite" when occupied), "load" and "delete" from row buttons.
-- Slot contract: TextBox NameInput edits local label only; Save/Overwrite, Load and Delete emit requests.
-- Only SetSlotState marks a slot occupied, so local UI never pretends a DataStore save succeeded.
-- Palette contract: category tabs filter a UIGridLayout icon grid; clicking a card selects its item name.
-- Snap/preview contract: SnapToggle flips snapEnabled, SnapStep cycles SNAP_STEPS, PlacementHighlight updates.
-- Transform contract: RotateStep adds rotStep degrees; ScaleStep cycles scale; ResetTransform restores 0 deg/1x.
-- Drag/mobile contract: dragMode hides topBar and shows a small EXIT DRAG pill; narrow screens use compact UDim2.
-- Layout contract: responsive UDim2 scale sizing, ResetOnSpawn=false and CoreUISafeInsets safe area bounds.
-- Input/cleanup contract: buttons use Activated; all connections/task threads cleaned up on gui.Destroying.
-- Server contract: save/load/delete confirmations must come back through SetSlotState after server checks.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
local SNAP_STEPS, ROT_STEPS = { 1, 2, 4 }, { 15, 45, 90 }
local SLOT_COUNT, NARROW_WIDTH = 4, 700
local PALETTE_ITEMS = {
	{ category = "Structure", name = "Wood Block", icon = "" },
	{ category = "Structure", name = "Steel Truss", icon = "" },
	{ category = "Structure", name = "Glass Pane", icon = "" },
	{ category = "Mechanism", name = "Wheel Motor", icon = "" },
	{ category = "Mechanism", name = "Thruster", icon = "" },
	{ category = "Mechanism", name = "Seat", icon = "" },
}

local gui = Instance.new("ScreenGui")
gui.Name, gui.ResetOnSpawn, gui.IgnoreGuiInset = "SandboxBlueprintBuilder", false, false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.Parent = playerGui
local commandEvent = Instance.new("BindableEvent")
commandEvent.Name, commandEvent.Parent = "BlueprintBuilderCommand", gui
local localEvent = Instance.new("BindableEvent")
localEvent.Name, localEvent.Parent = "BlueprintBuilderLocalEvent", gui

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
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextScaled = true, Text = text }, parent)
	build("UICorner", { CornerRadius = UDim.new(0, 8) }, b)
	return b
end

local topBar = build("Frame", { Name = "TopToolBar", Size = UDim2.new(0.62, 0, 0.085, 0),
	Position = UDim2.new(0.19, 0, 0.02, 0), BackgroundColor3 = Color3.fromRGB(17, 24, 39) }, gui)
build("UICorner", { CornerRadius = UDim.new(0, 12) }, topBar)
local SnapToggle = button(topBar, "SNAP: ON", UDim2.new(0.18, 0, 0.74, 0), UDim2.new(0.02, 0, 0.13, 0), Color3.fromRGB(37, 99, 235))
local SnapStepBtn = button(topBar, "GRID: 1", UDim2.new(0.17, 0, 0.74, 0), UDim2.new(0.215, 0, 0.13, 0), Color3.fromRGB(59, 130, 246))
local RotateButton = button(topBar, "ROT +45°", UDim2.new(0.18, 0, 0.74, 0), UDim2.new(0.4, 0, 0.13, 0), Color3.fromRGB(79, 70, 229))
local RotStepBtn = button(topBar, "STEP 45°", UDim2.new(0.16, 0, 0.74, 0), UDim2.new(0.595, 0, 0.13, 0), Color3.fromRGB(99, 102, 241))
local ScaleStepBtn = button(topBar, "SCALE 1.0x", UDim2.new(0.18, 0, 0.74, 0), UDim2.new(0.77, 0, 0.13, 0), Color3.fromRGB(14, 165, 233))
local DragModeButton = button(gui, "DRAG MODE: OFF", UDim2.new(0.16, 0, 0.055, 0), UDim2.new(0.83, 0, 0.025, 0), Color3.fromRGB(51, 65, 85))
local ExitDragButton = button(gui, "EXIT DRAG MODE", UDim2.new(0.2, 0, 0.065, 0), UDim2.new(0.4, 0, 0.025, 0), Color3.fromRGB(225, 29, 72))
ExitDragButton.Visible = false

local palettePanel = build("Frame", { Size = UDim2.new(0.27, 0, 0.48, 0), Position = UDim2.new(0.02, 0, 0.14, 0),
	BackgroundColor3 = Color3.fromRGB(17, 24, 39) }, gui)
build("UICorner", { CornerRadius = UDim.new(0, 12) }, palettePanel)
local categoryRow = build("Frame", { Size = UDim2.new(0.94, 0, 0.13, 0), Position = UDim2.new(0.03, 0, 0.03, 0),
	BackgroundTransparency = 1 }, palettePanel)
local iconGrid = build("ScrollingFrame", { Size = UDim2.new(0.94, 0, 0.8, 0), Position = UDim2.new(0.03, 0, 0.18, 0),
	BackgroundTransparency = 1, AutomaticCanvasSize = Enum.AutomaticSize.Y, CanvasSize = UDim2.new(0, 0, 0, 0), ScrollBarThickness = 4 }, palettePanel)
build("UIGridLayout", { CellSize = UDim2.new(0.47, 0, 0.2, 0), CellPadding = UDim2.new(0.04, 0, 0.04, 0) }, iconGrid)

local PlacementHighlight = build("Frame", { Size = UDim2.new(0.16, 0, 0.12, 0), Position = UDim2.new(0.42, 0, 0.44, 0),
	BackgroundColor3 = Color3.fromRGB(56, 189, 248), BackgroundTransparency = 0.72 }, gui)
local placementStroke = build("UIStroke", { Thickness = 3, Color = Color3.fromRGB(56, 189, 248) }, PlacementHighlight)
local PlacementLabel = label(PlacementHighlight, "", UDim2.new(1, 0, 0.3, 0), UDim2.new(0, 0, 1, 4), Color3.fromRGB(17, 24, 39))

local slotsPanel = build("Frame", { Size = UDim2.new(0.42, 0, 0.24, 0), Position = UDim2.new(0.56, 0, 0.73, 0),
	BackgroundColor3 = Color3.fromRGB(17, 24, 39) }, gui)
build("UICorner", { CornerRadius = UDim.new(0, 12) }, slotsPanel)
local slots = {}
local ResetTransform = button(topBar, "RESET", UDim2.new(0.04, 0, 0.74, 0), UDim2.new(0.95, 0, 0.13, 0), Color3.fromRGB(71, 85, 105))

local snapEnabled, snapIndex = true, 1
local rotIndex, rotationAngle, scaleValue = 3, 0, 1
local rotStep = ROT_STEPS[rotIndex]
local selectedItem, activeCategory = PALETTE_ITEMS[1].name, PALETTE_ITEMS[1].category
local dragMode, connections, threads = false, {}, {}
local gridButtons = {}
local function pushSettings()
	local settings = { item = selectedItem, snapEnabled = snapEnabled, snapStep = SNAP_STEPS[snapIndex],
		rotationAngle = rotationAngle, scale = scaleValue }
	PlacementLabel.Text = string.format("%s | grid %d | %d° | %.1fx", selectedItem, SNAP_STEPS[snapIndex], rotationAngle, scaleValue)
	PlacementHighlight.Visible = true
	placementStroke.Color = snapEnabled and Color3.fromRGB(56, 189, 248) or Color3.fromRGB(250, 204, 21)
	localEvent:Fire("PlacementSettingsChanged", settings)
end
local function rebuildGrid()
	for _, old in ipairs(gridButtons) do old:Destroy() end
	gridButtons = {}
	for _, entry in ipairs(PALETTE_ITEMS) do
		if entry.category == activeCategory then
			local card = button(iconGrid, "", UDim2.new(0.47, 0, 0.2, 0), UDim2.new(0, 0, 0, 0),
				entry.name == selectedItem and Color3.fromRGB(30, 64, 145) or Color3.fromRGB(30, 41, 59))
			local Icon = build("ImageLabel", { Size = UDim2.new(0.72, 0, 0.68, 0), Position = UDim2.new(0.14, 0, 0.05, 0),
				BackgroundTransparency = 1, Image = entry.icon, ScaleType = Enum.ScaleType.Fit }, card)
			label(card, entry.name, UDim2.new(0.94, 0, 0.25, 0), UDim2.new(0.03, 0, 0.73, 0), Color3.fromRGB(17, 24, 39))
			table.insert(gridButtons, card)
			table.insert(connections, card.Activated:Connect(function() selectedItem = entry.name; rebuildGrid(); pushSettings() end))
		end
	end
end
local categories, categoryButtons = {}, {}
for _, entry in ipairs(PALETTE_ITEMS) do if not table.find(categories, entry.category) then table.insert(categories, entry.category) end end
for i, category in ipairs(categories) do
	local b = button(categoryRow, category, UDim2.new(1 / #categories - 0.03, 0, 1, 0), UDim2.new((i - 1) / #categories, 0, 0, 0), Color3.fromRGB(37, 99, 235))
	categoryButtons[i] = b
	table.insert(connections, b.Activated:Connect(function() activeCategory = category; rebuildGrid() end))
end
local function SetSlotState(index, name, occupied)
	local slot = slots[index]
	if not slot then return end
	slot.name, slot.occupied = name or slot.name, not not occupied
	slot.NameInput.Text = slot.name
	slot.saveBtn.Text = slot.occupied and "Overwrite" or "Save"
end
local function DeleteSlot(index)
	local slot = slots[index]
	if slot then localEvent:Fire("BlueprintSlotAction", { action = "delete", slot = index, name = slot.NameInput.Text }) end
end
for i = 1, SLOT_COUNT do
	local y = 0.04 + (i - 1) * (0.92 / SLOT_COUNT)
	local slot = { name = "Blueprint " .. i, occupied = false }
	slot.NameInput = build("TextBox", { Size = UDim2.new(0.36, 0, 0.8, 0), Position = UDim2.new(0.02, 0, y, 0),
		BackgroundColor3 = Color3.fromRGB(30, 41, 59), TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.Gotham,
		TextScaled = true, ClearTextOnFocus = false, Text = slot.name }, slotsPanel)
	slot.saveBtn = button(slotsPanel, "Save", UDim2.new(0.2, 0, 0.8, 0), UDim2.new(0.4, 0, y, 0), Color3.fromRGB(16, 185, 129))
	local loadBtn = button(slotsPanel, "Load", UDim2.new(0.18, 0, 0.8, 0), UDim2.new(0.62, 0, y, 0), Color3.fromRGB(37, 99, 235))
	local deleteBtn = button(slotsPanel, "Del", UDim2.new(0.17, 0, 0.8, 0), UDim2.new(0.81, 0, y, 0), Color3.fromRGB(190, 18, 60))
	table.insert(connections, slot.saveBtn.Activated:Connect(function()
		localEvent:Fire("BlueprintSlotAction", { action = slot.occupied and "overwrite" or "save", slot = i, name = slot.NameInput.Text })
		slot.saveBtn.Text = "Requested..."
		table.insert(threads, task.delay(1.2, function() slot.saveBtn.Text = slot.occupied and "Overwrite" or "Save" end))
	end))
	table.insert(connections, loadBtn.Activated:Connect(function() localEvent:Fire("BlueprintSlotAction", { action = "load", slot = i, name = slot.NameInput.Text }) end))
	table.insert(connections, deleteBtn.Activated:Connect(function() DeleteSlot(i) end))
	slots[i] = slot
end
local function setDragMode(enabled)
	dragMode = not not enabled
	topBar.Visible = not dragMode
	DragModeButton.Visible = not dragMode
	ExitDragButton.Visible = dragMode
	localEvent:Fire("DragModeChanged", dragMode)
end
table.insert(connections, SnapToggle.Activated:Connect(function()
	snapEnabled = not snapEnabled; SnapToggle.Text = snapEnabled and "SNAP: ON" or "SNAP: OFF"; pushSettings()
end))
table.insert(connections, SnapStepBtn.Activated:Connect(function()
	snapIndex = snapIndex % #SNAP_STEPS + 1; SnapStepBtn.Text = "GRID: " .. SNAP_STEPS[snapIndex]; pushSettings()
end))
table.insert(connections, RotateButton.Activated:Connect(function()
	rotationAngle = (rotationAngle + rotStep) % 360; pushSettings()
end))
table.insert(connections, RotStepBtn.Activated:Connect(function()
	rotIndex = rotIndex % #ROT_STEPS + 1; rotStep = ROT_STEPS[rotIndex]; RotStepBtn.Text = "STEP " .. rotStep .. "°"; RotateButton.Text = "ROT +" .. rotStep .. "°"; pushSettings()
end))
table.insert(connections, ScaleStepBtn.Activated:Connect(function()
	scaleValue = scaleValue >= 2 and 0.5 or math.floor((scaleValue + 0.25) * 100) / 100; ScaleStepBtn.Text = string.format("SCALE %.2gx", scaleValue); pushSettings()
end))
table.insert(connections, ResetTransform.Activated:Connect(function()
	rotationAngle, scaleValue = 0, 1; ScaleStepBtn.Text = "SCALE 1.0x"; pushSettings()
end))
table.insert(connections, DragModeButton.Activated:Connect(function() setDragMode(true) end))
table.insert(connections, ExitDragButton.Activated:Connect(function() setDragMode(false) end))
local function applyResponsiveTopBar()
	local cam = workspace.CurrentCamera
	local narrow = cam and cam.ViewportSize.X <= NARROW_WIDTH
	topBar.Size = narrow and UDim2.new(0.96, 0, 0.1, 0) or UDim2.new(0.62, 0, 0.085, 0)
	topBar.Position = narrow and UDim2.new(0.02, 0, 0.09, 0) or UDim2.new(0.19, 0, 0.02, 0)
end
local activeCam = workspace.CurrentCamera
if activeCam then table.insert(connections, activeCam:GetPropertyChangedSignal("ViewportSize"):Connect(applyResponsiveTopBar)) end
applyResponsiveTopBar()
table.insert(connections, commandEvent.Event:Connect(function(action, a, b, c)
	if action == "SetSlotState" then SetSlotState(tonumber(a), b, c)
	elseif action == "SetSelectedItem" and a then selectedItem = tostring(a); rebuildGrid(); pushSettings()
	elseif action == "SetDragMode" then setDragMode(a) end
end))
rebuildGrid()
pushSettings()
gui.Destroying:Connect(function()
	for _, conn in ipairs(connections) do conn:Disconnect() end
	for _, th in ipairs(threads) do if coroutine.status(th) ~= "dead" then task.cancel(th) end end
end)
