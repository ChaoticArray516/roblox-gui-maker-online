-- Avatar Glam, Makeup & Emote Studio Wardrobe (T13) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: collects wardrobe, makeup, emote and saved-look choices; applying accessories, HumanoidDescription and DataStore saving stay in your scripts.
-- Config: MAX_SAVED_LOOKS = 8 (maximum named looks held in local savedLooks list).
-- Config: RUNWAY_ROTATION_SPEED = 24 (degrees per second for the local rotating display marker in runwayStage).
-- Public BindableEvent: child "WardrobeCommand" of the ScreenGui accepts commands from your client scripts.
-- Fire("SetCatalog", category, itemsTable): replaces item list for "Headwear", "HairColor", "Tops" or "Accessories".
-- Fire("SetSavedLooks", looksTable): replaces savedLooks from your DataStore-backed loader ({name=..., items={cat=item}}).
-- Fire("SetRunwaySpin", enabled): turns the local rotating runway marker on or off.
-- Public output BindableEvent: child "WardrobeLocalEvent" emits intents for your own apply/save functions.
-- Output "SelectItem" (category, itemName): user picked an item in one of the four outfit slot columns.
-- Output "MakeupPreview" (color3, opacity01): user changed makeup swatch or opacity slider (preview intent only).
-- Output "EmotePreview" (emoteName): user pressed Preview on the emote picker list; your script plays the animation.
-- Output "ApplyLook" (lookName, itemsTable) / "SaveLook" (lookName, itemsTable) / "DeleteLook" (lookName): saved-look intents.
-- Authority note: local savedLooks and runway marker are UI conveniences only; persist looks via your own DataStore scripts.
-- Layout contract: UDim2 sizing, ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false), runwayStage embeds previews.
-- Responsive contract: right wardrobe panel widens and runwayStage narrows on screens narrower than NARROW_WIDTH.
-- Input contract: item, category, emote, save and delete controls use Activated; opacitySlider drag uses InputBegan/InputChanged/InputEnded.
-- Cleanup contract: all RBXScriptConnection objects and task threads are disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn/task.wait/task.delay only; properties are assigned before Parent via make().
-- Dependencies: Roblox Players and UserInputService services only; no external packages or asset IDs required.
-- Public signature recap: Command SetCatalog / SetSavedLooks / SetRunwaySpin; LocalEvent SelectItem, MakeupPreview, EmotePreview.
-- Saved-look signature recap: SaveLook and ApplyLook carry (lookName, itemsTable); DeleteLook carries (lookName).
-- UI state contract: outfitSlots and savedLooks are plain Luau tables local to this script instance; call SetSavedLooks after respawn.
-- Preview contract: preview.luau is this exact 25-line header and contains no executable Luau code.

local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local MAX_SAVED_LOOKS = 8
local RUNWAY_ROTATION_SPEED = 24
local NARROW_WIDTH = 760
local CATEGORIES = { "Headwear", "HairColor", "Tops", "Accessories" }
local DEFAULT_CATALOG = {
	Headwear = { "Star Crown", "Beret", "Cat Ears", "Halo" },
	HairColor = { "Rose Gold", "Lilac", "Midnight", "Mint" },
	Tops = { "Satin Dress", "Street Hoodie", "Idol Jacket", "Kimono" },
	Accessories = { "Pearl Chain", "Wing Pins", "Mic Pack", "Ribbon" },
}
local SWATCH_COLORS = {
	Color3.fromRGB(255, 179, 186), Color3.fromRGB(244, 114, 182), Color3.fromRGB(232, 121, 160),
	Color3.fromRGB(253, 224, 171), Color3.fromRGB(216, 180, 254), Color3.fromRGB(248, 113, 113),
	Color3.fromRGB(251, 207, 232), Color3.fromRGB(194, 65, 125), Color3.fromRGB(255, 241, 230),
}
local EMOTE_LIST = { "Wave", "Dance", "Sparkle", "Peace" }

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

local oldGui = playerGui:FindFirstChild("AvatarGlamWardrobeUI")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "AvatarGlamWardrobeUI"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local commandEvent = make("BindableEvent", { Name = "WardrobeCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "WardrobeLocalEvent" }, gui)

local runwayStage = make("Frame", { Name = "RunwayStage", Size = UDim2.new(0.56, 0, 0.84, 0), Position = UDim2.new(0.03, 0, 0.08, 0), BackgroundColor3 = Color3.fromRGB(46, 28, 52), BackgroundTransparency = 0.2, BorderSizePixel = 0 }, gui)
corner(runwayStage, 18)
make("UIStroke", { Color = Color3.fromRGB(236, 72, 153), Thickness = 1, Transparency = 0.4 }, runwayStage)
local runwayTitle = make("TextLabel", { Size = UDim2.new(1, -24, 0, 28), Position = UDim2.new(0, 12, 0, 10), BackgroundTransparency = 1, Text = "RUNWAY PREVIEW STAGE (embed ViewportFrame here)", TextColor3 = Color3.fromRGB(251, 207, 232), Font = Enum.Font.GothamBold, TextSize = 13 }, runwayStage)
local runwayDisc = make("Frame", { Name = "RunwayTurntable", Size = UDim2.new(0.56, 0, 0.09, 0), Position = UDim2.new(0.22, 0, 0.8, 0), BackgroundColor3 = Color3.fromRGB(236, 72, 153), BackgroundTransparency = 0.35, BorderSizePixel = 0 }, runwayStage)
corner(runwayDisc, 999)
local runwayToggle = make("TextButton", { Size = UDim2.new(0, 160, 0, 30), Position = UDim2.new(0, 14, 1, -44), BackgroundColor3 = Color3.fromRGB(131, 52, 106), Text = "Runway Spin: ON", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, runwayStage)
corner(runwayToggle, 8)

local panel = make("Frame", { Size = UDim2.new(0.37, 0, 0.88, 0), Position = UDim2.new(0.61, 0, 0.06, 0), BackgroundColor3 = Color3.fromRGB(253, 242, 248), BackgroundTransparency = 0.04, BorderSizePixel = 0 }, gui)
corner(panel, 16)
local panelTitle = make("TextLabel", { Size = UDim2.new(1, -24, 0, 26), Position = UDim2.new(0, 12, 0, 8), BackgroundTransparency = 1, Text = "GLAM WARDROBE", TextColor3 = Color3.fromRGB(190, 24, 93), Font = Enum.Font.GothamBlack, TextSize = 16, TextXAlignment = Enum.TextXAlignment.Left }, panel)

local categoryBar = make("Frame", { Size = UDim2.new(1, -24, 0, 30), Position = UDim2.new(0, 12, 0, 40), BackgroundTransparency = 1 }, panel)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 4) }, categoryBar)
local categoryButtons: { TextButton } = {}
local outfitSlots: { [string]: string } = {}
local activeCategory = "Headwear"
local itemGrid = make("Frame", { Size = UDim2.new(1, -24, 0, 64), Position = UDim2.new(0, 12, 0, 76), BackgroundTransparency = 1 }, panel)
local catalog = { Headwear = table.clone(DEFAULT_CATALOG.Headwear), HairColor = table.clone(DEFAULT_CATALOG.HairColor), Tops = table.clone(DEFAULT_CATALOG.Tops), Accessories = table.clone(DEFAULT_CATALOG.Accessories) }

local function renderItems()
	for _, ch in ipairs(itemGrid:GetChildren()) do if ch:IsA("GuiObject") then ch:Destroy() end end
	for i, name in ipairs(catalog[activeCategory]) do
		local col = (i - 1) % 2
		local row = math.floor((i - 1) / 2)
		local selected = outfitSlots[activeCategory] == name
		local b = make("TextButton", { Size = UDim2.new(0.5, -4, 0, 28), Position = UDim2.new(col * 0.5, col == 0 and 0 or 4, 0, row * 32), BackgroundColor3 = selected and Color3.fromRGB(236, 72, 153) or Color3.fromRGB(248, 214, 229), Text = name, TextColor3 = selected and Color3.new(1, 1, 1) or Color3.fromRGB(90, 25, 60), Font = Enum.Font.GothamBold, TextSize = 11, BorderSizePixel = 0 }, itemGrid)
		corner(b, 6)
		track(b.Activated:Connect(function()
			outfitSlots[activeCategory] = name
			renderItems()
			notifyEvent:Fire("SelectItem", activeCategory, name)
		end))
	end
end
for i, cat in ipairs(CATEGORIES) do
	local b = make("TextButton", { Size = UDim2.new(0.25, -4, 1, 0), BackgroundColor3 = cat == activeCategory and Color3.fromRGB(236, 72, 153) or Color3.fromRGB(244, 196, 218), Text = cat, TextColor3 = cat == activeCategory and Color3.new(1, 1, 1) or Color3.fromRGB(120, 30, 75), Font = Enum.Font.GothamBold, TextSize = 10, BorderSizePixel = 0 }, categoryBar)
	corner(b, 6)
	categoryButtons[i] = b :: TextButton
	track(b.Activated:Connect(function()
		activeCategory = cat
		for j, cb in ipairs(categoryButtons) do
			cb.BackgroundColor3 = CATEGORIES[j] == activeCategory and Color3.fromRGB(236, 72, 153) or Color3.fromRGB(244, 196, 218)
			cb.TextColor3 = CATEGORIES[j] == activeCategory and Color3.new(1, 1, 1) or Color3.fromRGB(120, 30, 75)
		end
		renderItems()
	end))
end
renderItems()

local swatchGrid = make("Frame", { Name = "SwatchGrid", Size = UDim2.new(0.52, 0, 0, 66), Position = UDim2.new(0.03, 0, 0, 150), BackgroundTransparency = 1 }, panel)
make("UIGridLayout", { CellSize = UDim2.new(0, 30, 0, 30), CellPadding = UDim2.new(0, 4, 0, 4) }, swatchGrid)
local selectedColor = SWATCH_COLORS[1]
local opacityValue = 1
local swatchButtons: { TextButton } = {}
local opacitySlider = make("TextButton", { Name = "OpacitySlider", Size = UDim2.new(0.4, 0, 0, 18), Position = UDim2.new(0.57, 0, 0, 162), BackgroundColor3 = Color3.fromRGB(233, 213, 225), Text = "", AutoButtonColor = false, BorderSizePixel = 0 }, panel)
corner(opacitySlider, 9)
local opacityFill = make("Frame", { Size = UDim2.new(1, 0, 1, 0), BackgroundColor3 = selectedColor, BorderSizePixel = 0 }, opacitySlider)
corner(opacityFill, 9)
local opacityLabel = make("TextLabel", { Size = UDim2.new(0.4, 0, 0, 22), Position = UDim2.new(0.57, 0, 0, 184), BackgroundTransparency = 1, Text = "Opacity 100%", TextColor3 = Color3.fromRGB(120, 30, 75), Font = Enum.Font.GothamBold, TextSize = 11 }, panel)
local function pushMakeup()
	opacityFill.Size = UDim2.new(opacityValue, 0, 1, 0)
	opacityFill.BackgroundColor3 = selectedColor
	opacityLabel.Text = "Opacity " .. math.floor(opacityValue * 100 + 0.5) .. "%"
	notifyEvent:Fire("MakeupPreview", selectedColor, opacityValue)
end
for i, col in ipairs(SWATCH_COLORS) do
	local sw = make("TextButton", { Size = UDim2.new(0, 30, 0, 30), BackgroundColor3 = col, Text = "", BorderSizePixel = 0 }, swatchGrid)
	corner(sw, 6)
	swatchButtons[i] = sw :: TextButton
	track(sw.Activated:Connect(function() selectedColor = col; pushMakeup() end))
end
local draggingOpacity = false
local function setOpacityFromX(x: number)
	opacityValue = math.clamp((x - opacitySlider.AbsolutePosition.X) / math.max(1, opacitySlider.AbsoluteSize.X), 0, 1)
	pushMakeup()
end
track(opacitySlider.InputBegan:Connect(function(io) if io.UserInputType == Enum.UserInputType.MouseButton1 or io.UserInputType == Enum.UserInputType.Touch then draggingOpacity = true; setOpacityFromX(io.Position.X) end end))
track(UserInputService.InputChanged:Connect(function(io) if draggingOpacity and (io.UserInputType == Enum.UserInputType.MouseMovement or io.UserInputType == Enum.UserInputType.Touch) then setOpacityFromX(io.Position.X) end end))
track(UserInputService.InputEnded:Connect(function(io) if io.UserInputType == Enum.UserInputType.MouseButton1 or io.UserInputType == Enum.UserInputType.Touch then draggingOpacity = false end end))

local emoteList = make("Frame", { Name = "EmoteList", Size = UDim2.new(0.56, 0, 0, 68), Position = UDim2.new(0.03, 0, 0, 224), BackgroundTransparency = 1 }, panel)
make("UIGridLayout", { CellSize = UDim2.new(0.5, -3, 0, 30), CellPadding = UDim2.new(0, 6, 0, 6) }, emoteList)
local emoteButtons: { TextButton } = {}
local chosenEmote = EMOTE_LIST[1]
for i, emo in ipairs(EMOTE_LIST) do
	local eb = make("TextButton", { Size = UDim2.new(0.5, -3, 0, 30), BackgroundColor3 = Color3.fromRGB(248, 214, 229), Text = emo, TextColor3 = Color3.fromRGB(90, 25, 60), Font = Enum.Font.GothamBold, TextSize = 11, BorderSizePixel = 0 }, emoteList)
	corner(eb, 6)
	emoteButtons[i] = eb :: TextButton
	track(eb.Activated:Connect(function() chosenEmote = emo notifyEvent:Fire("EmotePreview", emo) end))
end
local previewEmote = make("TextButton", { Name = "PlayPreview", Size = UDim2.new(0.37, 0, 0, 32), Position = UDim2.new(0.6, 0, 0, 226), BackgroundColor3 = Color3.fromRGB(131, 52, 106), Text = "Preview", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, panel)
corner(previewEmote, 8)
track(previewEmote.Activated:Connect(function() notifyEvent:Fire("EmotePreview", chosenEmote) end))

local nameInput = make("TextBox", { Size = UDim2.new(0.62, 0, 0, 30), Position = UDim2.new(0.03, 0, 0, 300), BackgroundColor3 = Color3.new(1, 1, 1), PlaceholderText = "Look name...", Text = "", TextSize = 12, Font = Enum.Font.Gotham, TextColor3 = Color3.fromRGB(60, 20, 40), ClearTextOnFocus = false, BorderSizePixel = 0 }, panel)
corner(nameInput, 6)
local saveButton = make("TextButton", { Name = "SaveLook", Size = UDim2.new(0.32, 0, 0, 30), Position = UDim2.new(0.66, 0, 0, 300), BackgroundColor3 = Color3.fromRGB(236, 72, 153), Text = "SAVE", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, panel)
corner(saveButton, 6)
local savedLooks: { { name: string, items: { [string]: string } } } = {}
local savedList = make("Frame", { Name = "SavedLooksList", Size = UDim2.new(0.94, 0, 0, 128), Position = UDim2.new(0.03, 0, 0, 338), BackgroundTransparency = 1 }, panel)
local function renderSaved()
	for _, ch in ipairs(savedList:GetChildren()) do if ch:IsA("GuiObject") then ch:Destroy() end end
	for i, look in ipairs(savedLooks) do
		local row = make("Frame", { Size = UDim2.new(1, 0, 0, 28), Position = UDim2.new(0, 0, 0, (i - 1) * 32), BackgroundColor3 = Color3.fromRGB(250, 225, 237), BorderSizePixel = 0 }, savedList)
		corner(row, 6)
		make("TextLabel", { Size = UDim2.new(0.56, 0, 1, 0), Position = UDim2.new(0, 6, 0, 0), BackgroundTransparency = 1, Text = look.name, TextColor3 = Color3.fromRGB(90, 25, 60), Font = Enum.Font.GothamBold, TextSize = 11, TextXAlignment = Enum.TextXAlignment.Left }, row)
		local loadB = make("TextButton", { Size = UDim2.new(0.18, 0, 0.84, 0), Position = UDim2.new(0.6, 0, 0.08, 0), BackgroundColor3 = Color3.fromRGB(236, 72, 153), Text = "Wear", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 10, BorderSizePixel = 0 }, row)
		corner(loadB, 4)
		track(loadB.Activated:Connect(function()
			for k, v in pairs(look.items) do outfitSlots[k] = v end
			renderItems()
			notifyEvent:Fire("ApplyLook", look.name, table.clone(look.items))
		end))
		local delB = make("TextButton", { Name = "DeleteLook", Size = UDim2.new(0.18, 0, 0.84, 0), Position = UDim2.new(0.8, 0, 0.08, 0), BackgroundColor3 = Color3.fromRGB(180, 60, 90), Text = "Del", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 10, BorderSizePixel = 0 }, row)
		corner(delB, 4)
		track(delB.Activated:Connect(function() table.remove(savedLooks, i); renderSaved(); notifyEvent:Fire("DeleteLook", look.name) end))
	end
end
track(saveButton.Activated:Connect(function()
	local nm = nameInput.Text ~= "" and nameInput.Text or ("Look " .. (#savedLooks + 1))
	table.insert(savedLooks, 1, { name = nm, items = table.clone(outfitSlots) })
	if #savedLooks > MAX_SAVED_LOOKS then table.remove(savedLooks, #savedLooks) end
	nameInput.Text = ""
	renderSaved()
	notifyEvent:Fire("SaveLook", nm, table.clone(outfitSlots))
end))
track(runwayToggle.Activated:Connect(function()
	local nextState = runwayToggle.Text ~= "Runway Spin: ON"
	runwayToggle.Text = "Runway Spin: " .. (nextState and "ON" or "OFF")
	runwayStage:SetAttribute("SpinEnabled", nextState)
end))
runwayStage:SetAttribute("SpinEnabled", true)

track(commandEvent.Event:Connect(function(action: string, ...: any)
	local a, b = ...
	if action == "SetCatalog" and catalog[a] then
		catalog[a] = type(b) == "table" and b or {}
		if activeCategory == a then renderItems() end
	elseif action == "SetSavedLooks" and type(a) == "table" then
		savedLooks = {}
		for _, item in ipairs(a) do
			if #savedLooks < MAX_SAVED_LOOKS and type(item) == "table" and item.name then table.insert(savedLooks, { name = tostring(item.name), items = table.clone(item.items or {}) }) end
		end
		renderSaved()
	elseif action == "SetRunwaySpin" then
		runwayStage:SetAttribute("SpinEnabled", a == true)
		runwayToggle.Text = "Runway Spin: " .. (a == true and "ON" or "OFF")
	end
end))

local function applyLayout()
	local cam = workspace.CurrentCamera
	local narrow = (cam and cam.ViewportSize.X or 1280) < NARROW_WIDTH
	runwayStage.Size = narrow and UDim2.new(0.38, 0, 0.84, 0) or UDim2.new(0.56, 0, 0.84, 0)
	panel.Size = narrow and UDim2.new(0.58, -10, 0.88, 0) or UDim2.new(0.37, 0, 0.88, 0)
	panel.Position = narrow and UDim2.new(0.41, 0, 0.06, 0) or UDim2.new(0.61, 0, 0.06, 0)
end
applyLayout()
if workspace.CurrentCamera then track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout)) end
track(workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(applyLayout))

local rotationAngle = 0
table.insert(threads, task.spawn(function()
	while alive do
		task.wait(0.1)
		if runwayStage:GetAttribute("SpinEnabled") ~= false then
			rotationAngle = (rotationAngle + RUNWAY_ROTATION_SPEED * 0.1) % 360
			runwayDisc.Rotation = rotationAngle
		end
	end
end))
track(gui.Destroying:Connect(function()
	alive = false
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
