-- Job Horror Shift Monitor (T08) - Client LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: local UI state only; anomaly spawning, flag validation and scoring belong to your server scripts.
-- Config: HOLD_DURATION = 1.2 (seconds to hold the anomaly flag button).
-- Config: COOLDOWN_DURATION = 5 (seconds before another flag hold can start).
-- Config: UNDO_WINDOW = 4 (seconds in which the last local flag can be undone).
-- Config: SHIFT_DURATION = 300 (seconds for the running shift countdown).
-- Config: NARROW_WIDTH = 640 (viewport width in px that auto-enables the compact sidebar).
-- Public interface: ScreenGui attribute "Grade" (string: S, A, B, C or D) restyles the grade panel live.
-- Public interface: BindableEvent "ShiftMonitorCommand" child of the ScreenGui accepts external UI commands.
-- Public interface: Fire("SetShiftState", state) where state is "entering", "running" or "ended".
-- Public interface: Fire("SetTaskState", taskIndex, state) where state is "pending", "complete" or "skipped".
-- Public interface: Fire("SetCollapsed", isCollapsed) forces or releases manual sidebar collapse.
-- Local callbacks: Command "OnFlag" / "OnUndo" can be listened to by sibling scripts via a second BindableEvent.
-- Public BindableEvent: "ShiftMonitorLocalEvent" (inside the ScreenGui) emits "Flag" or "Undo" for game scripts.
-- Task row contract: each row tracks "pending" -> "complete" or "skipped" via Activated buttons.
-- Anomaly hold contract: 1.2s hold sets anomalyFlagged=true (FLAGGED); early release cancels; cooldown blocks re-entry.
-- Undo contract: Undo button restores the previous local task/highlight state only within UNDO_WINDOW.
-- Shift clock contract: displays entering, running (MM:SS countdown) and ended phases without deciding outcomes.
-- Grade contract: gradeStyle table maps each grade letter to a Color3 accent and stroke thickness.
-- Layout contract: UDim2 scale+offset sizing, AnchorPoint top-right, CoreUISafeInsets, collapsible 0.82-height narrow rail.
-- Cleanup contract: every RBXScriptConnection and task thread is disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn / task.wait / task.delay only; button actions use Activated where click-driven.
-- Integration note: server scripts remain authoritative; UI timers never confirm an anomaly or award a grade.
-- Dependencies: Roblox Players service only; no external packages, remotes or asset IDs required.
local Players = game:GetService("Players")
local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")

local TASK_NAMES = { "Check freezer temps", "Restock shelf bay 2", "Log night delivery", "Sweep back corridor" }
local HOLD_DURATION = 1.2
local COOLDOWN_DURATION = 5
local UNDO_WINDOW = 4
local SHIFT_DURATION = 300
local NARROW_WIDTH = 640

local gradeStyles: { [string]: { accent: Color3, stroke: number } } = {
	S = { accent = Color3.fromRGB(255, 214, 90), stroke = 3 },
	A = { accent = Color3.fromRGB(110, 235, 150), stroke = 2 },
	B = { accent = Color3.fromRGB(100, 190, 255), stroke = 2 },
	C = { accent = Color3.fromRGB(235, 155, 90), stroke = 2 },
	D = { accent = Color3.fromRGB(235, 90, 90), stroke = 3 },
}

local taskStates: { [number]: string } = {}
for i = 1, #TASK_NAMES do
	taskStates[i] = "pending"
end

local shiftState = "entering"
local phaseRemaining = 4
local shiftRemaining = SHIFT_DURATION
local cooldownRemaining = 0
local anomalyFlagged = false
local undoRemaining = 0
local lastFlagSnapshot: { [number]: string }? = nil
local manualCollapsed: boolean? = nil
local collapsed = false
local alive = true

local connections: { RBXScriptConnection } = {}
local threads: { thread } = {}

local function track(connection: RBXScriptConnection): RBXScriptConnection
	table.insert(connections, connection)
	return connection
end

local function make(className: string, props: { [string]: any }, parent: Instance): Instance
	local inst = Instance.new(className)
	for key, value in pairs(props) do
		inst[key] = value
	end
	inst.Parent = parent
	return inst
end

local oldGui = playerGui:FindFirstChild("JobHorrorShiftMonitor")
if oldGui then
	oldGui:Destroy()
end

local gui = Instance.new("ScreenGui")
gui.Name = "JobHorrorShiftMonitor"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui

local commandEvent = make("BindableEvent", { Name = "ShiftMonitorCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "ShiftMonitorLocalEvent" }, gui)

local root = make("Frame", {
	Name = "ShiftPanel",
	AnchorPoint = Vector2.new(1, 0.5),
	Position = UDim2.new(1, -16, 0.5, 0),
	Size = UDim2.new(0.27, 0, 0.64, 0),
	BackgroundColor3 = Color3.fromRGB(20, 24, 28),
	BackgroundTransparency = 0.08,
	BorderSizePixel = 0,
}, gui)
make("UICorner", { CornerRadius = UDim.new(0, 10) }, root)
make("UIStroke", { Color = Color3.fromRGB(70, 80, 90), Thickness = 1 }, root)
local rootLayout = make("UIListLayout", {
	Padding = UDim.new(0, 6),
	SortOrder = Enum.SortOrder.LayoutOrder,
}, root)
make("UIPadding", {
	PaddingTop = UDim.new(0, 8),
	PaddingBottom = UDim.new(0, 8),
	PaddingLeft = UDim.new(0, 8),
	PaddingRight = UDim.new(0, 8),
}, root)

local headerRow = make("Frame", {
	Name = "Header",
	Size = UDim2.new(1, 0, 0, 34),
	BackgroundTransparency = 1,
	LayoutOrder = 1,
}, root)
local titleLabel = make("TextLabel", {
	Size = UDim2.new(1, -44, 1, 0),
	BackgroundTransparency = 1,
	Text = "SHIFT MONITOR",
	TextColor3 = Color3.fromRGB(235, 240, 245),
	TextSize = 16,
	Font = Enum.Font.GothamBold,
	TextXAlignment = Enum.TextXAlignment.Left,
}, headerRow)
local collapseButton = make("TextButton", {
	Name = "CollapseButton",
	Position = UDim2.new(1, -36, 0, 0),
	Size = UDim2.fromOffset(36, 30),
	BackgroundColor3 = Color3.fromRGB(42, 50, 58),
	Text = "-",
	TextColor3 = Color3.new(1, 1, 1),
	TextSize = 18,
	Font = Enum.Font.GothamBold,
}, headerRow)

local clockLabel = make("TextLabel", {
	Name = "ClockLabel",
	Size = UDim2.new(1, 0, 0, 38),
	BackgroundColor3 = Color3.fromRGB(30, 36, 42),
	TextColor3 = Color3.fromRGB(140, 220, 255),
	TextSize = 15,
	Font = Enum.Font.GothamBold,
	Text = "",
	LayoutOrder = 2,
}, root)

local rowsContainer = make("Frame", {
	Name = "TaskRows",
	Size = UDim2.new(1, 0, 0, 180),
	BackgroundTransparency = 1,
	LayoutOrder = 3,
}, root)
make("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, rowsContainer)

local taskButtons: { [number]: { done: TextButton, skip: TextButton, label: TextLabel } } = {}

local function renderTasks()
	for i, refs in pairs(taskButtons) do
		local state = taskStates[i]
		local tag = state == "complete" and "DONE" or (state == "skipped" and "SKIP" or "...")
		refs.done.Text = tag
		refs.done.BackgroundColor3 = state == "complete" and Color3.fromRGB(45, 110, 70)
			or (state == "skipped" and Color3.fromRGB(110, 90, 45) or Color3.fromRGB(45, 55, 65))
		refs.label.TextTransparency = state == "pending" and 0 or 0.35
	end
end

for i, name in ipairs(TASK_NAMES) do
	local row = make("Frame", {
		Name = "Task" .. i,
		Size = UDim2.new(1, 0, 0, 38),
		BackgroundColor3 = Color3.fromRGB(28, 34, 40),
		LayoutOrder = i,
	}, rowsContainer)
	local label = make("TextLabel", {
		Size = UDim2.new(1, -104, 1, 0),
		BackgroundTransparency = 1,
		Text = name,
		TextColor3 = Color3.fromRGB(220, 228, 235),
		TextSize = 13,
		Font = Enum.Font.Gotham,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextTruncate = Enum.TextTruncate.AtEnd,
	}, row)
	local doneButton = make("TextButton", {
		Position = UDim2.new(1, -100, 0, 5),
		Size = UDim2.fromOffset(58, 28),
		BackgroundColor3 = Color3.fromRGB(45, 55, 65),
		Text = "...",
		TextColor3 = Color3.new(1, 1, 1),
		TextSize = 11,
		Font = Enum.Font.GothamBold,
	}, row)
	local skipButton = make("TextButton", {
		Position = UDim2.new(1, -38, 0, 5),
		Size = UDim2.fromOffset(34, 28),
		BackgroundColor3 = Color3.fromRGB(60, 50, 40),
		Text = ">>",
		TextColor3 = Color3.new(1, 1, 1),
		TextSize = 12,
		Font = Enum.Font.GothamBold,
	}, row)
	taskButtons[i] = { done = doneButton, skip = skipButton, label = label }

	track(doneButton.Activated:Connect(function()
		taskStates[i] = taskStates[i] == "complete" and "pending" or "complete"
		renderTasks()
	end))
	track(skipButton.Activated:Connect(function()
		taskStates[i] = taskStates[i] == "skipped" and "pending" or "skipped"
		renderTasks()
	end))
end
renderTasks()

local flagButton = make("TextButton", {
	Name = "AnomalyFlagButton",
	Size = UDim2.new(1, 0, 0, 52),
	BackgroundColor3 = Color3.fromRGB(140, 40, 45),
	Text = "HOLD: FLAG ANOMALY",
	TextColor3 = Color3.new(1, 1, 1),
	TextSize = 14,
	Font = Enum.Font.GothamBold,
	LayoutOrder = 4,
}, root)
local flagFill = make("Frame", {
	Size = UDim2.new(0, 0, 1, 0),
	BackgroundColor3 = Color3.fromRGB(235, 90, 90),
	BackgroundTransparency = 0.35,
	ZIndex = 0,
}, flagButton)

local undoButton = make("TextButton", {
	Name = "UndoFlagButton",
	Size = UDim2.new(1, 0, 0, 32),
	BackgroundColor3 = Color3.fromRGB(50, 58, 68),
	Text = "Undo unavailable",
	TextColor3 = Color3.fromRGB(200, 208, 215),
	TextSize = 13,
	Font = Enum.Font.Gotham,
	LayoutOrder = 5,
}, root)

local gradePanel = make("Frame", {
	Name = "GradePanel",
	Size = UDim2.new(1, 0, 0, 54),
	BackgroundColor3 = Color3.fromRGB(28, 34, 40),
	LayoutOrder = 6,
}, root)
local gradeStroke = make("UIStroke", { Color = Color3.fromRGB(100, 190, 255), Thickness = 2 }, gradePanel)
local gradeLabel = make("TextLabel", {
	Size = UDim2.new(1, 0, 1, 0),
	BackgroundTransparency = 1,
	Text = "GRADE --",
	TextColor3 = Color3.fromRGB(100, 190, 255),
	TextSize = 20,
	Font = Enum.Font.GothamBold,
}, gradePanel)

local function renderGrade()
	local grade = tostring(gui:GetAttribute("Grade") or "-")
	local style = gradeStyles[grade] or { accent = Color3.fromRGB(160, 170, 180), stroke = 1 }
	gradeStroke.Color = style.accent
	gradeStroke.Thickness = style.stroke
	gradeLabel.TextColor3 = style.accent
	gradeLabel.Text = "GRADE " .. grade
end
track(gui:GetAttributeChangedSignal("Grade"):Connect(renderGrade))
renderGrade()

local function renderClock()
	if shiftState == "entering" then
		clockLabel.Text = collapsed and "IN" or string.format("ENTERING %ds", math.max(0, math.ceil(phaseRemaining)))
	elseif shiftState == "running" then
		local secs = math.max(0, math.floor(shiftRemaining))
		clockLabel.Text = string.format("%02d:%02d", secs // 60, secs % 60)
	else
		clockLabel.Text = collapsed and "END" or "SHIFT ENDED"
	end
end

local function applyLayout()
	local camera = workspace.CurrentCamera
	local viewportWidth = camera and camera.ViewportSize.X or 1280
	local autoCompact = viewportWidth < NARROW_WIDTH
	collapsed = if manualCollapsed ~= nil then manualCollapsed else autoCompact
	root.Size = collapsed and UDim2.new(0.055, 40, 0.82, 0) or UDim2.new(0.27, 0, 0.64, 0)
	titleLabel.Text = collapsed and "SM" or "SHIFT MONITOR"
	collapseButton.Text = collapsed and "+" or "-"
	flagButton.Text = collapsed and "!" or "HOLD: FLAG ANOMALY"
	undoButton.Text = collapsed and "U" or (undoRemaining > 0 and string.format("Undo flag (%.1fs)", undoRemaining) or "Undo unavailable")
	for _, refs in pairs(taskButtons) do
		refs.label.Visible = not collapsed
		refs.done.Size = collapsed and UDim2.new(1, -34, 0, 28) or UDim2.fromOffset(58, 28)
		refs.done.Position = collapsed and UDim2.new(0, 0, 0, 5) or UDim2.new(1, -100, 0, 5)
	end
	renderClock()
end

track(collapseButton.Activated:Connect(function()
	manualCollapsed = not collapsed
	applyLayout()
end))

track(commandEvent.Event:Connect(function(action, a, b)
	if action == "SetShiftState" and (a == "entering" or a == "running" or a == "ended") then
		shiftState = a
		phaseRemaining = 4
		shiftRemaining = SHIFT_DURATION
	elseif action == "SetTaskState" and type(a) == "number" and taskStates[a] ~= nil then
		if b == "pending" or b == "complete" or b == "skipped" then
			taskStates[a] = b
			renderTasks()
		end
	elseif action == "SetCollapsed" then
		manualCollapsed = if type(a) == "boolean" then a else nil
	end
	applyLayout()
end))

local holding = false
local holdToken = 0

local function beginHold()
	if cooldownRemaining > 0 or holding then
		return
	end
	holding = true
	holdToken += 1
	local token = holdToken
	local elapsed = 0
	local thread
	thread = task.spawn(function()
		while holding and token == holdToken and elapsed < HOLD_DURATION and alive do
			local dt = task.wait(0.05)
			elapsed += dt
			flagFill.Size = UDim2.new(math.clamp(elapsed / HOLD_DURATION, 0, 1), 0, 1, 0)
		end
		if alive and token == holdToken and elapsed >= HOLD_DURATION and cooldownRemaining <= 0 then
			holding = false
			cooldownRemaining = COOLDOWN_DURATION
			undoRemaining = UNDO_WINDOW
			local snapshot: { [number]: string } = {}
			for i, state in pairs(taskStates) do
				snapshot[i] = state
			end
			lastFlagSnapshot = snapshot
			anomalyFlagged = true
			notifyEvent:Fire("Flag")
		end
	end)
	table.insert(threads, thread)
end

local function endHold()
	holding = false
	holdToken += 1
	flagFill.Size = UDim2.new(0, 0, 1, 0)
end

track(flagButton.InputBegan:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		beginHold()
	end
end))
track(flagButton.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
		endHold()
	end
end))
track(undoButton.Activated:Connect(function()
	if undoRemaining > 0 and lastFlagSnapshot then
		for i, state in pairs(lastFlagSnapshot) do
			taskStates[i] = state
		end
		lastFlagSnapshot = nil
		anomalyFlagged = false
		undoRemaining = 0
		cooldownRemaining = 0
		flagFill.Size = UDim2.new(0, 0, 1, 0)
		renderTasks()
		notifyEvent:Fire("Undo")
	end
end))

local cameraConnection: RBXScriptConnection? = nil
if workspace.CurrentCamera then
	cameraConnection = track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout))
end
track(workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(function()
	if workspace.CurrentCamera and not cameraConnection then
		cameraConnection = track(workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(applyLayout))
	end
	applyLayout()
end))

applyLayout()

local tickThread = task.spawn(function()
	while alive do
		local dt = task.wait(0.1)
		if cooldownRemaining > 0 then
			cooldownRemaining = math.max(0, cooldownRemaining - dt)
		end
		if undoRemaining > 0 then
			undoRemaining = math.max(0, undoRemaining - dt)
			if undoRemaining == 0 then
				lastFlagSnapshot = nil
			end
		end
		if not holding then
			if anomalyFlagged then
				flagButton.Text = cooldownRemaining > 0
					and (collapsed and string.format("F %.0f", cooldownRemaining) or string.format("FLAGGED | CD %ds", math.ceil(cooldownRemaining)))
					or (collapsed and "FLG" or "FLAGGED")
			else
				flagButton.Text = cooldownRemaining > 0
					and (collapsed and string.format("%.0f", cooldownRemaining) or string.format("COOLDOWN %ds", math.ceil(cooldownRemaining)))
					or (collapsed and "!" or "HOLD: FLAG ANOMALY")
			end
		end
		if shiftState == "entering" then
			phaseRemaining -= dt
			if phaseRemaining <= 0 then
				shiftState = "running"
			end
		elseif shiftState == "running" then
			shiftRemaining = math.max(0, shiftRemaining - dt)
			if shiftRemaining == 0 then
				shiftState = "ended"
			end
		end
		if collapsed then
			undoButton.Text = undoRemaining > 0 and "U*" or "U"
		else
			undoButton.Text = undoRemaining > 0 and string.format("Undo flag (%.1fs)", undoRemaining) or "Undo unavailable"
		end
		renderClock()
	end
end)
table.insert(threads, tickThread)

track(gui.Destroying:Connect(function()
	alive = false
	holding = false
	for _, connection in ipairs(connections) do
		connection:Disconnect()
	end
	for _, thread in ipairs(threads) do
		if coroutine.status(thread) ~= "dead" then
			task.cancel(thread)
		end
	end
	table.clear(connections)
	table.clear(threads)
end))
