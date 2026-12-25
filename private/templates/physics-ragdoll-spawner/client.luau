-- Physics Sandbox & Ragdoll Spawner Menu (T04) - editable LocalScript parameter/spawn UI.
-- Placement: StarterPlayerScripts or StarterGui as a LocalScript.
-- Public scope: collects category/item/slider selections and emits intents; creates no physics instances.
-- Config: CATALOG starts with three categories: "ragdoll", "prop" and "physics" (editable string arrays).
-- Config: SLIDER_DEFS defines mass, gravity, force and size with min, max, step and initial value.
-- Config: SPAWN_COOLDOWN = 1.5 (local click cooldown feedback; server validation remains authoritative).
-- Config: NARROW_WIDTH = 760 (viewport width px at or below which panel behaves as a bottom drawer).
-- Public interface: BindableEvent "PhysicsSpawnerCommand" child of the ScreenGui receives external commands.
-- Command: Fire("AddItem", category, itemName) or Fire("RemoveItem", category, itemName) edits catalog UI.
-- Command: Fire("SetSlider", key, value) sets mass/gravity/force/size after clamping to configured bounds.
-- Command: Fire("SetSpawnState", state, reasonOrSeconds) with "ready", "cooldown" or "failed" updates feedback.
-- Command: Fire("SetCollapsed", booleanOrNil) forces bottom-drawer collapse; nil restores responsive auto mode.
-- Public interface: BindableEvent "PhysicsSpawnerLocalEvent" emits "SpawnRequested", payload table.
-- Spawn payload: { category=..., item=..., mass=..., gravity=..., force=..., size=... } (no instance creation here).
-- LocalEvent also emits "ClearRequested" for your own cleanup script/RemoteEvent wrapper if desired.
-- Slider contract: minus/plus step buttons and clicking a track advance by each SLIDER_DEFS[key].step.
-- Preset contract: SavePreset stores current parameters in memory; Preset1..3 RecallPreset buttons apply them.
-- Presets are session-only UI values: no DataStore or persistent file writes occur in this template.
-- Mobile contract: narrow screens start as a collapsible BottomDrawer; DrawerToggle expands/collapses it.
-- Layout contract: UDim2 scale+offset positions, ResetOnSpawn=false, CoreUISafeInsets and Activated buttons.
-- Cleanup contract: RBXScriptConnections disconnect and task threads cancel on gui.Destroying.
-- Server contract: respond to SpawnRequested with your RemoteEvent, then push SetSpawnState back here.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
local SPAWN_COOLDOWN, NARROW_WIDTH = 1.5, 760
local CATALOG = {
	ragdoll = { "Crash Dummy", "Heavy Ragdoll" },
	prop = { "TNT Barrel", "Spring Pad" },
	physics = { "Ramp 45deg", "Wrecking Ball" },
}
local SLIDER_DEFS = {
	mass = { label = "Mass", min = 0.5, max = 100, step = 0.5, value = 10 },
	gravity = { label = "Gravity", min = 0.1, max = 3, step = 0.1, value = 1 },
	force = { label = "Force", min = 0, max = 500, step = 10, value = 50 },
	size = { label = "Size", min = 0.5, max = 5, step = 0.5, value = 1 },
}
local gui = Instance.new("ScreenGui")
gui.Name, gui.ResetOnSpawn, gui.IgnoreGuiInset = "PhysicsRagdollSpawner", false, false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.Parent = playerGui
local commandEvent = Instance.new("BindableEvent")
commandEvent.Name, commandEvent.Parent = "PhysicsSpawnerCommand", gui
local localEvent = Instance.new("BindableEvent")
localEvent.Name, localEvent.Parent = "PhysicsSpawnerLocalEvent", gui

local function build(className, props, parent)
	local obj = Instance.new(className)
	for key, value in pairs(props or {}) do obj[key] = value end
	obj.Parent = parent
	return obj
end
local function label(parent, text, size, pos, bg)
	local l = build("TextLabel", { Size = size, Position = pos, BackgroundColor3 = bg or Color3.fromRGB(39, 39, 46),
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextScaled = true, Text = text }, parent)
	build("UICorner", { CornerRadius = UDim.new(0, 7) }, l)
	return l
end
local function button(parent, text, size, pos, bg)
	local b = build("TextButton", { Size = size, Position = pos, BackgroundColor3 = bg, AutoButtonColor = true,
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.Code, TextScaled = true, Text = text }, parent)
	build("UICorner", { CornerRadius = UDim.new(0, 7) }, b)
	return b
end

local BottomDrawer = build("Frame", { Name = "BottomDrawer", Size = UDim2.new(0.3, 0, 0.78, 0),
	Position = UDim2.new(0.02, 0, 0.2, 0), BackgroundColor3 = Color3.fromRGB(24, 24, 29), ClipsDescendants = true }, gui)
build("UICorner", { CornerRadius = UDim.new(0, 12) }, BottomDrawer)
build("UIStroke", { Thickness = 2, Color = Color3.fromRGB(250, 204, 21) }, BottomDrawer)
local header = label(BottomDrawer, "PHYSICS SPAWNER", UDim2.new(0.76, 0, 0, 34), UDim2.new(0.03, 0, 0, 4), Color3.fromRGB(250, 204, 21))
header.TextColor3 = Color3.fromRGB(24, 24, 29)
local DrawerToggle = button(BottomDrawer, "COLLAPSE", UDim2.new(0.17, 0, 0, 32), UDim2.new(0.8, 0, 0, 5), Color3.fromRGB(63, 63, 70))

local tabButtons = {}
for i, category in ipairs({ "ragdoll", "prop", "physics" }) do
	tabButtons[category] = button(BottomDrawer, string.upper(category), UDim2.new(0.3, 0, 0.07, 0),
		UDim2.new(0.03 + (i - 1) * 0.32, 0, 0.12, 0), Color3.fromRGB(63, 63, 70))
end
local itemHolder = build("ScrollingFrame", { Size = UDim2.new(0.94, 0, 0.2, 0), Position = UDim2.new(0.03, 0, 0.21, 0),
	BackgroundTransparency = 1, CanvasSize = UDim2.new(0, 0, 0, 0), AutomaticCanvasSize = Enum.AutomaticSize.Y,
	ScrollBarThickness = 4 }, BottomDrawer)
local itemLayout = build("UIListLayout", { Padding = UDim.new(0, 4) }, itemHolder)

local sliderArea = build("Frame", { Size = UDim2.new(0.94, 0, 0.31, 0), Position = UDim2.new(0.03, 0, 0.43, 0),
	BackgroundTransparency = 1 }, BottomDrawer)
local sliderRefs = {}
for index, key in ipairs({ "mass", "gravity", "force", "size" }) do
	local y = (index - 1) * 0.25
	local def = SLIDER_DEFS[key]
	local titleLabel = label(sliderArea, def.label, UDim2.new(0.3, 0, 0.2, 0), UDim2.new(0, 0, y, 0), Color3.fromRGB(35, 35, 42))
	local minusBtn = button(sliderArea, "-", UDim2.new(0.1, 0, 0.2, 0), UDim2.new(0.32, 0, y, 0), Color3.fromRGB(63, 63, 70))
	local trackBtn = button(sliderArea, "", UDim2.new(0.36, 0, 0.2, 0), UDim2.new(0.43, 0, y, 0), Color3.fromRGB(50, 50, 58))
	local fill = build("Frame", { Size = UDim2.new(0.5, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(250, 204, 21) }, trackBtn)
	local plusBtn = button(sliderArea, "+", UDim2.new(0.1, 0, 0.2, 0), UDim2.new(0.8, 0, y, 0), Color3.fromRGB(63, 63, 70))
	local valueLabel = label(sliderArea, "", UDim2.new(0.09, 0, 0.2, 0), UDim2.new(0.91, 0, y, 0), Color3.fromRGB(24, 24, 29))
	sliderRefs[key] = { titleLabel = titleLabel, trackBtn = trackBtn, fill = fill, minusBtn = minusBtn, plusBtn = plusBtn, valueLabel = valueLabel }
end

local SpawnButton = button(BottomDrawer, "SPAWN SELECTED", UDim2.new(0.61, 0, 0.085, 0), UDim2.new(0.03, 0, 0.76, 0), Color3.fromRGB(22, 163, 74))
local SavePresetButton = button(BottomDrawer, "SAVE PRESET", UDim2.new(0.3, 0, 0.085, 0), UDim2.new(0.67, 0, 0.76, 0), Color3.fromRGB(59, 130, 246))
local SpawnStatusLabel = label(BottomDrawer, "Ready • external spawn hook", UDim2.new(0.94, 0, 0.055, 0), UDim2.new(0.03, 0, 0.855, 0))
local presetButtons = {}
for i = 1, 3 do
	presetButtons[i] = button(BottomDrawer, "P" .. i, UDim2.new(0.2, 0, 0.065, 0), UDim2.new(0.03 + (i - 1) * 0.23, 0, 0.925, 0), Color3.fromRGB(71, 85, 105))
end
local ClearButton = button(BottomDrawer, "CLEAR HOOK", UDim2.new(0.26, 0, 0.065, 0), UDim2.new(0.71, 0, 0.925, 0), Color3.fromRGB(153, 27, 27))

local activeCategory, selectedItem = "ragdoll", CATALOG.ragdoll[1]
local presets, connections, threads = {}, {}, {}
local spawnCooldown, alive = 0, true
local manualCollapsed, collapsed = nil, false
local itemButtons = {}
local function refreshSlider(key)
	local def, refs = SLIDER_DEFS[key], sliderRefs[key]
	local ratio = (def.value - def.min) / math.max(0.001, def.max - def.min)
	refs.fill.Size = UDim2.new(math.clamp(ratio, 0, 1), 0, 1, 0)
	refs.titleLabel.Text = def.label
	refs.valueLabel.Text = string.format("%.1f", def.value)
end
local function stepSlider(key, directionOrValue, absolute)
	local def = SLIDER_DEFS[key]
	if not def then return end
	def.value = absolute and math.clamp(directionOrValue, def.min, def.max)
		or math.clamp(def.value + directionOrValue * def.step, def.min, def.max)
	def.value = math.floor(def.value / def.step + 0.5) * def.step
	refreshSlider(key)
end
local function rebuildItems()
	for _, old in ipairs(itemButtons) do old:Destroy() end
	itemButtons = {}
	local list = CATALOG[activeCategory] or {}
	if not table.find(list, selectedItem) then selectedItem = list[1] end
	for _, name in ipairs(list) do
		local b = button(itemHolder, (name == selectedItem and "▶ " or "") .. name, UDim2.new(1, -6, 0, 26), UDim2.new(0, 0, 0, 0),
			name == selectedItem and Color3.fromRGB(133, 92, 18) or Color3.fromRGB(45, 45, 54))
		table.insert(itemButtons, b)
		table.insert(connections, b.Activated:Connect(function() selectedItem = name; rebuildItems() end))
	end
	for category, tabBtn in pairs(tabButtons) do
		tabBtn.BackgroundColor3 = category == activeCategory and Color3.fromRGB(202, 138, 4) or Color3.fromRGB(63, 63, 70)
	end
end
local function addCatalogItem(category, name)
	if CATALOG[category] and name and name ~= "" and not table.find(CATALOG[category], name) then table.insert(CATALOG[category], name); rebuildItems() end
end
local function removeCatalogItem(category, name)
	local list = CATALOG[category]
	if list then local idx = table.find(list, name); if idx then table.remove(list, idx); rebuildItems() end end
end
local function SetSpawnState(state, detail)
	if state == "cooldown" and type(detail) == "number" then spawnCooldown = detail end
	if state == "failed" then SpawnStatusLabel.Text = "FAILED: " .. tostring(detail or "spawn rejected by server"); SpawnStatusLabel.BackgroundColor3 = Color3.fromRGB(127, 29, 29)
	elseif state == "cooldown" then SpawnStatusLabel.Text = string.format("Cooldown %.1fs", spawnCooldown); SpawnStatusLabel.BackgroundColor3 = Color3.fromRGB(113, 63, 18)
	else SpawnStatusLabel.Text = "Ready • external spawn hook"; SpawnStatusLabel.BackgroundColor3 = Color3.fromRGB(39, 39, 46) end
	SpawnButton.Text = state == "cooldown" and "COOLDOWN" or "SPAWN SELECTED"
end
local function applyLayout(isNarrow)
	if manualCollapsed ~= nil then collapsed = manualCollapsed elseif isNarrow then collapsed = true end
	if isNarrow then
		BottomDrawer.Size = collapsed and UDim2.new(0.94, 0, 0.14, 0) or UDim2.new(0.94, 0, 0.84, 0)
		BottomDrawer.Position = collapsed and UDim2.new(0.03, 0, 0.85, 0) or UDim2.new(0.03, 0, 0.15, 0)
	else
		BottomDrawer.Size = UDim2.new(0.3, 0, 0.78, 0)
		BottomDrawer.Position = UDim2.new(0.02, 0, 0.2, 0)
	end
	DrawerToggle.Text = collapsed and "EXPAND" or "COLLAPSE"
end
local function RecallPreset(index)
	local saved = presets[index]
	if not saved then return end
	for key, value in pairs(saved) do stepSlider(key, value, true) end
end
for key in pairs(sliderRefs) do
	local refs = sliderRefs[key]
	table.insert(connections, refs.minusBtn.Activated:Connect(function() stepSlider(key, -1) end))
	table.insert(connections, refs.plusBtn.Activated:Connect(function() stepSlider(key, 1) end))
	table.insert(connections, refs.trackBtn.Activated:Connect(function() stepSlider(key, 1) end))
	refreshSlider(key)
end
for _, category in ipairs({ "ragdoll", "prop", "physics" }) do
	table.insert(connections, tabButtons[category].Activated:Connect(function() activeCategory = category; rebuildItems() end))
end
rebuildItems()
table.insert(connections, SpawnButton.Activated:Connect(function()
	if spawnCooldown > 0 then return end
	local payload = { category = activeCategory, item = selectedItem, mass = SLIDER_DEFS.mass.value,
		gravity = SLIDER_DEFS.gravity.value, force = SLIDER_DEFS.force.value, size = SLIDER_DEFS.size.value }
	localEvent:Fire("SpawnRequested", payload)
	spawnCooldown = SPAWN_COOLDOWN
	SetSpawnState("cooldown")
end))
table.insert(connections, SavePresetButton.Activated:Connect(function()
	local nextSlot = (#presets % 3) + 1
	presets[nextSlot] = { mass = SLIDER_DEFS.mass.value, gravity = SLIDER_DEFS.gravity.value,
		force = SLIDER_DEFS.force.value, size = SLIDER_DEFS.size.value }
	SavePresetButton.Text = "SAVED P" .. nextSlot
end))
for i = 1, 3 do table.insert(connections, presetButtons[i].Activated:Connect(function() RecallPreset(i) end)) end
table.insert(connections, ClearButton.Activated:Connect(function() localEvent:Fire("ClearRequested") end))
table.insert(connections, DrawerToggle.Activated:Connect(function()
	manualCollapsed = not collapsed
	local cam = workspace.CurrentCamera
	applyLayout(cam and cam.ViewportSize.X <= NARROW_WIDTH or true)
end))
table.insert(connections, commandEvent.Event:Connect(function(action, a, b, c)
	if action == "AddItem" then addCatalogItem(a, b)
	elseif action == "RemoveItem" then removeCatalogItem(a, b)
	elseif action == "SetSlider" then stepSlider(a, tonumber(b) or 0, true)
	elseif action == "SetSpawnState" then SetSpawnState(a, b)
	elseif action == "SetCollapsed" then manualCollapsed = a; local cam = workspace.CurrentCamera; applyLayout(cam and cam.ViewportSize.X <= NARROW_WIDTH or true) end
end))
table.insert(threads, task.spawn(function()
	while alive and gui.Parent do
		task.wait(0.2)
		if spawnCooldown > 0 then
			spawnCooldown = math.max(0, spawnCooldown - 0.2)
			SetSpawnState(spawnCooldown > 0 and "cooldown" or "ready")
		end
	end
end))
local cam = workspace.CurrentCamera
if cam then table.insert(connections, cam:GetPropertyChangedSignal("ViewportSize"):Connect(function() applyLayout(cam.ViewportSize.X <= NARROW_WIDTH) end)) end
applyLayout(cam and cam.ViewportSize.X <= NARROW_WIDTH or false)
gui.Destroying:Connect(function()
	alive = false
	for _, conn in ipairs(connections) do conn:Disconnect() end
	for _, th in ipairs(threads) do if coroutine.status(th) ~= "dead" then task.cancel(th) end end
end)
