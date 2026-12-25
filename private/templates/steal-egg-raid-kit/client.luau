-- Steal-an-Egg Raid & Fuse UI Kit (T01) - editable LocalScript interface layer.
-- Placement: StarterPlayerScripts or StarterGui as a LocalScript.
-- Public scope: local HUD presentation only; theft, shield, fuse and basket rules stay on your server.
-- Config: SHIELD_MAX = 100, SHIELD_CHARGE_RATE = 4 (local preview charge per second).
-- Config: SHIELD_THRESHOLDS = { warning = 0.45, critical = 0.2 } (fraction of shield maximum).
-- Config: BASKET_CAPACITY = 12 (default egg basket capacity).
-- Config: PROXIMITY_DISTANCE = 28 (studs at which base/fuse proximity labels highlight).
-- Config: THEFT_FLASH_DURATION = 1.6 (seconds of local red edge alert pulse).
-- Public interface: BindableEvent "StealEggRaidKitCommand" child of the ScreenGui receives commands.
-- Command: Fire("SetShield", current, maximum) updates bar ratio and threshold color.
-- Command: Fire("SetShieldCharging", enabled) toggles local charge-rate preview (not server state).
-- Command: Fire("SetFuseState", stageName, remainingSeconds, totalSeconds) renders fuse stage/progress.
-- Command: Fire("SetFuseIcon", assetId) replaces the fuse icon slot ImageLabel.Image.
-- Command: Fire("SetBasket", count, optionalCapacity) updates basket count and pops "+N Egg" feedback.
-- Command: Fire("TriggerTheftAlert", directionVector3OrString) calls exposed triggerTheftAlert.
-- Command: Fire("SetLandmarks", baseWorldPosition, fuseWorldPosition) sets proximity label targets.
-- Exposed function: triggerTheftAlert(direction) accepts Vector3 direction or "north"/"south"/"east"/"west".
-- Public interface: BindableEvent "StealEggRaidKitLocalEvent" emits "FuseRequested" for your RemoteEvent wrapper.
-- Public interface: ScreenGui attributes BaseDistance and FuseDistance mirror the latest proximity readouts.
-- Layout contract: responsive UDim2 scale sizing, ResetOnSpawn=false and CoreUISafeInsets screen bounds.
-- Cleanup contract: all RBXScriptConnections and task threads disconnect/cancel on gui.Destroying.
-- Input contract: interactive buttons use Activated (mouse, touch and gamepad); task library only.
-- Studio note: local UI animations do not confirm theft, egg capacity, fuse completion or rewards.
-- Server contract: forward only validated server payloads into StealEggRaidKitCommand from your wrapper.
-- Public interface summary: use the documented Command and LocalEvent BindableEvents for all external integration.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
local SHIELD_MAX, SHIELD_CHARGE_RATE = 100, 4
local SHIELD_THRESHOLDS = { warning = 0.45, critical = 0.2 }
local BASKET_CAPACITY, PROXIMITY_DISTANCE, THEFT_FLASH_DURATION = 12, 28, 1.6

local gui = Instance.new("ScreenGui")
gui.Name, gui.ResetOnSpawn, gui.IgnoreGuiInset = "StealEggRaidKit", false, false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local commandEvent = Instance.new("BindableEvent")
commandEvent.Name, commandEvent.Parent = "StealEggRaidKitCommand", gui
local localEvent = Instance.new("BindableEvent")
localEvent.Name, localEvent.Parent = "StealEggRaidKitLocalEvent", gui

local function build(className, props, parent)
	local obj = Instance.new(className)
	for key, value in pairs(props or {}) do obj[key] = value end
	obj.Parent = parent
	return obj
end
local function corner(obj)
	build("UICorner", { CornerRadius = UDim.new(0, 10) }, obj)
end
local function label(parent, text, size, pos, color)
	return build("TextLabel", { Size = size, Position = pos, BackgroundColor3 = color or Color3.fromRGB(25, 31, 52),
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextScaled = true, Text = text }, parent)
end
local function button(parent, text, size, pos, color)
	local b = build("TextButton", { Size = size, Position = pos, BackgroundColor3 = color, AutoButtonColor = true,
		TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextScaled = true, Text = text }, parent)
	corner(b)
	return b
end

local hud = label(gui, "", UDim2.new(0.34, 0, 0.085, 0), UDim2.new(0.33, 0, 0.015, 0), Color3.fromRGB(28, 38, 66))
corner(hud)
local shieldFill = build("Frame", { Size = UDim2.new(1, -12, 0, 8), Position = UDim2.new(0, 6, 1, -12),
	BackgroundColor3 = Color3.fromRGB(74, 222, 128), BorderSizePixel = 0 }, hud)
corner(shieldFill)
local fusePanel = label(gui, "", UDim2.new(0.3, 0, 0.2, 0), UDim2.new(0.35, 0, 0.13, 0), Color3.fromRGB(255, 244, 214))
fusePanel.TextColor3, fusePanel.BackgroundTransparency = Color3.fromRGB(55, 35, 20), 0
corner(fusePanel)
local FuseIcon = build("ImageLabel", { Size = UDim2.new(0.16, 0, 0.3, 0), Position = UDim2.new(0.05, 0, 0.15, 0),
	BackgroundTransparency = 1, ScaleType = Enum.ScaleType.Fit }, fusePanel)
local FuseStageLabel = label(fusePanel, "Fuse idle", UDim2.new(0.72, 0, 0.28, 0), UDim2.new(0.24, 0, 0.12, 0), Color3.fromRGB(255, 169, 46))
local fuseTrack = build("Frame", { Size = UDim2.new(0.88, 0, 0.12, 0), Position = UDim2.new(0.06, 0, 0.48, 0),
	BackgroundColor3 = Color3.fromRGB(224, 205, 170) }, fusePanel)
local FuseProgressFill = build("Frame", { Size = UDim2.new(0, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(255, 140, 26) }, fuseTrack)
local FuseDoneLabel = label(fusePanel, "", UDim2.new(0.88, 0, 0.28, 0), UDim2.new(0.06, 0, 0.65, 0), Color3.fromRGB(80, 190, 110))
local basketLabel = label(gui, "", UDim2.new(0.2, 0, 0.065, 0), UDim2.new(0.4, 0, 0.88, 0), Color3.fromRGB(40, 48, 78))
local BasketPopup = label(gui, "+1 Egg", UDim2.new(0.14, 0, 0.055, 0), UDim2.new(0.43, 0, 0.81, 0), Color3.fromRGB(255, 179, 46))
BasketPopup.Visible = false
local fuseBtn = button(gui, "OPEN / REQUEST FUSE", UDim2.new(0.2, 0, 0.065, 0), UDim2.new(0.65, 0, 0.88, 0), Color3.fromRGB(64, 192, 87))
local BaseDistanceLabel = label(gui, "Base: --", UDim2.new(0.18, 0, 0.05, 0), UDim2.new(0.02, 0, 0.8, 0), Color3.fromRGB(40, 70, 90))
local FuseDistanceLabel = label(gui, "Fuser: --", UDim2.new(0.18, 0, 0.05, 0), UDim2.new(0.02, 0, 0.86, 0), Color3.fromRGB(40, 70, 90))

local TheftEdgeFlash = build("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1,
	BackgroundColor3 = Color3.fromRGB(255, 0, 0), ZIndex = 20 }, gui)
local theftStroke = build("UIStroke", { Thickness = 22, Color = Color3.fromRGB(255, 40, 40), Transparency = 1 }, TheftEdgeFlash)
local TheftDirectionArrow = label(gui, "▲", UDim2.new(0.08, 0, 0.08, 0), UDim2.new(0.46, 0, 0.42, 0), Color3.fromRGB(235, 45, 45))
TheftDirectionArrow.ZIndex, TheftDirectionArrow.Visible = 22, false

local shieldValue, shieldCharging, basketCount, basketCap = SHIELD_MAX * 0.8, false, 0, BASKET_CAPACITY
local basePos, fusePos = Vector3.new(0, 0, 0), Vector3.new(30, 0, 0)
local alive, connections, threads = true, {}, {}
local function track(conn) table.insert(connections, conn); return conn end
local function spawnTracked(fn) local th = task.spawn(fn); table.insert(threads, th); return th end

local function renderShield()
	local ratio = math.clamp(shieldValue / SHIELD_MAX, 0, 1)
	shieldFill.Size = UDim2.new(ratio, 0, 1, 0)
	shieldFill.BackgroundColor3 = ratio <= SHIELD_THRESHOLDS.critical and Color3.fromRGB(248, 70, 70)
		or (ratio <= SHIELD_THRESHOLDS.warning and Color3.fromRGB(250, 190, 50) or Color3.fromRGB(74, 222, 128))
	hud.Text = string.format("BASE SHIELD  %d / %d", math.floor(shieldValue), math.floor(SHIELD_MAX))
end
local function setFuseState(stageName, remaining, total)
	local progress = total > 0 and math.clamp(1 - remaining / total, 0, 1) or 0
	FuseStageLabel.Text = string.format("Stage: %s  (%ds)", tostring(stageName), math.ceil(math.max(0, remaining)))
	FuseProgressFill.Size = UDim2.new(progress, 0, 1, 0)
	FuseDoneLabel.Text = (remaining <= 0 and stageName ~= "idle") and "FUSE COMPLETE — claim via your server" or ""
end
local function setBasketCount(count, capacity)
	local delta = count - basketCount
	basketCount, basketCap = math.max(0, count), capacity or basketCap
	basketLabel.Text = string.format("Egg Basket: %d / %d", basketCount, basketCap)
	if delta > 0 then
		BasketPopup.Text, BasketPopup.Visible = string.format("+%d Egg%s", delta, delta > 1 and "s" or ""), true
		spawnTracked(function() task.wait(1.2); if alive then BasketPopup.Visible = false end end)
	end
end
local function triggerTheftAlert(direction)
	local angles = { north = 0, east = 90, south = 180, west = 270 }
	local deg = type(direction) == "table" and 0 or (angles[string.lower(tostring(direction))] or 0)
	if typeof(direction) == "Vector3" then deg = math.deg(math.atan2(direction.X, -direction.Z)) end
	TheftDirectionArrow.Rotation, TheftDirectionArrow.Visible = deg, true
	spawnTracked(function()
		for i = 1, 6 do
			if not alive then return end
			theftStroke.Transparency = (i % 2 == 0) and 0.8 or 0.05
			task.wait(THEFT_FLASH_DURATION / 6)
		end
		if alive then theftStroke.Transparency, TheftDirectionArrow.Visible = 1, false end
	end)
end
renderShield()
setFuseState("idle", 0, 1)
setBasketCount(0, BASKET_CAPACITY)

track(fuseBtn.Activated:Connect(function() localEvent:Fire("FuseRequested") end))
track(commandEvent.Event:Connect(function(action, a, b, c)
	if action == "SetShield" then SHIELD_MAX, shieldValue = math.max(1, b or SHIELD_MAX), tonumber(a) or 0; renderShield()
	elseif action == "SetShieldCharging" then shieldCharging = not not a
	elseif action == "SetFuseState" then setFuseState(a, tonumber(b) or 0, tonumber(c) or 1)
	elseif action == "SetFuseIcon" then FuseIcon.Image = tostring(a or "")
	elseif action == "SetBasket" then setBasketCount(tonumber(a) or 0, tonumber(b))
	elseif action == "TriggerTheftAlert" then triggerTheftAlert(a)
	elseif action == "SetLandmarks" then basePos, fusePos = a or basePos, b or fusePos end
end))
track(RunService.Heartbeat:Connect(function(dt)
	if shieldCharging and shieldValue < SHIELD_MAX then shieldValue = math.min(SHIELD_MAX, shieldValue + SHIELD_CHARGE_RATE * dt); renderShield() end
	local root = Players.LocalPlayer.Character and Players.LocalPlayer.Character:FindFirstChild("HumanoidRootPart")
	if root and root:IsA("BasePart") then
		local bd, fd = (root.Position - basePos).Magnitude, (root.Position - fusePos).Magnitude
		gui:SetAttribute("BaseDistance", math.floor(bd)); gui:SetAttribute("FuseDistance", math.floor(fd))
		BaseDistanceLabel.Text = bd <= PROXIMITY_DISTANCE and string.format("BASE NEAR: %dm", math.floor(bd)) or "Base: far"
		FuseDistanceLabel.Text = fd <= PROXIMITY_DISTANCE and string.format("FUSER NEAR: %dm", math.floor(fd)) or "Fuser: far"
	end
end))
gui.Destroying:Connect(function()
	alive = false
	for _, conn in ipairs(connections) do conn:Disconnect() end
	for _, th in ipairs(threads) do if coroutine.status(th) ~= "dead" then task.cancel(th) end end
end)
