-- Party Minigame Lobby, Map Vote & Spectate UI (T15) - LocalScript UI
-- Placement: StarterPlayerScripts or StarterGui (LocalScript).
-- Public scope: lobby cards, vote bars, round banner, spectate selector and room code display; room assignment, vote tally and round flow stay on your server.
-- Config: DEFAULT_VOTE_SECONDS = 20 (optional map vote timer default; pass -1 to SetVoteOptions to hide timer).
-- Public BindableEvent: child "PartyLobbyCommand" of the ScreenGui accepts authoritative state pushes from your client bridge.
-- Fire("SetPlayers", list): list of { userId = number, name = string, ready = boolean, isHost = boolean }; builds playerCards.
-- Fire("SetVoteOptions", optionsList, voteSecondsOrNil): optionsList of { id = string, name = string, votes = number }; builds mapOptions bars.
-- Fire("SetVoteTimer", voteSeconds): updates optional vote countdown label (negative hides it).
-- Fire("SetRoundState", currentRound, totalRounds, bannerText): sets round counter and optionally flashes transitionBanner.
-- Fire("ShowBanner", text, durationSeconds): displays the transition banner for durationSeconds (default 3s).
-- Fire("SetSpectateTargets", targetList): targetList of { userId = number, name = string } available for spectating.
-- Fire("SetRoomCode", codeString): updates roomCodeBox text.
-- Public output BindableEvent: child "PartyLobbyLocalEvent" emits UI intents for your own scripts.
-- Output "ToggleReady" (localPlayerReadyIntent: boolean): fired when player toggles ready; server must validate and push SetPlayers.
-- Output "CastVote" (mapId): fired on map card Activated; vote tally is NEVER incremented locally (server pushes SetVoteOptions).
-- Output "SpectateTarget" (targetUserId, followEnabled): fired by FollowCamera button or target cycle while following.
-- Output "CopyRoomCode" (roomCode): emitted when Copy is clicked; Roblox has no built-in clipboard API, so script also selects/highlights text.
-- Layout contract: UDim2 sizing, ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets (IgnoreGuiInset=false), responsive stacking.
-- Input contract: ready, map vote, spectate prev/next/follow and room code copy buttons all use Activated.
-- Timer contract: vote timer and transition banner hide use task threads cleaned up on Destroy; bannerToken prevents stale hides.
-- Cleanup contract: all RBXScriptConnection objects and task threads are disconnected/cancelled on gui.Destroying.
-- Method contract: task.spawn/task.wait/task.delay only; properties are assigned before Parent via make().
-- Dependencies: Roblox Players service only; camera follow and room/vote authority are left to integrator scripts (no CFrame changes).
-- Public signature recap: Command SetPlayers / SetVoteOptions / SetVoteTimer / SetRoundState / ShowBanner / SetSpectateTargets / SetRoomCode.
-- Event summary: LocalEvent emits ToggleReady, CastVote, SpectateTarget and CopyRoomCode only; no server calls are made by this UI.

local Players = game:GetService("Players")
local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")

local DEFAULT_VOTE_SECONDS = 20
local BANNER_DEFAULT_SECONDS = 3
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

local oldGui = playerGui:FindFirstChild("PartyVoteRoundUI")
if oldGui then oldGui:Destroy() end
local gui = Instance.new("ScreenGui")
gui.Name = "PartyVoteRoundUI"
gui.ResetOnSpawn = false
gui.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = playerGui
local commandEvent = make("BindableEvent", { Name = "PartyLobbyCommand" }, gui)
local notifyEvent = make("BindableEvent", { Name = "PartyLobbyLocalEvent" }, gui)
local BG = Color3.fromRGB(30, 27, 75)

local topBar = make("Frame", { Size = UDim2.new(0.6, 0, 0, 46), Position = UDim2.new(0.2, 0, 0, 6), BackgroundColor3 = BG, BorderSizePixel = 0 }, gui)
corner(topBar, 12)
local roundLabel = make("TextLabel", { Size = UDim2.new(0.5, 0, 1, 0), Position = UDim2.new(0, 12, 0, 0), BackgroundTransparency = 1, Text = "ROUND 0 / 0", TextColor3 = Color3.fromRGB(250, 204, 21), Font = Enum.Font.FredokaOne, TextSize = 18 }, topBar)
local roomCodeLabel = make("TextLabel", { Size = UDim2.new(0.18, 0, 1, 0), Position = UDim2.new(0.51, 0, 0, 0), BackgroundTransparency = 1, Text = "ROOM:", TextColor3 = Color3.fromRGB(199, 210, 254), Font = Enum.Font.GothamBold, TextSize = 12 }, topBar)
local roomCodeBox = make("TextBox", { Size = UDim2.new(0.19, 0, 0.66, 0), Position = UDim2.new(0.68, 0, 0.17, 0), BackgroundColor3 = Color3.fromRGB(49, 46, 129), Text = "PARTY123", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextSize = 13, TextEditable = false, ClearTextOnFocus = false }, topBar)
corner(roomCodeBox, 6)
local copyButton = make("TextButton", { Name = "CopyRoomCode", Size = UDim2.new(0.12, -4, 0.66, 0), Position = UDim2.new(0.88, 2, 0.17, 0), BackgroundColor3 = Color3.fromRGB(56, 189, 248), Text = "COPY", TextColor3 = Color3.fromRGB(15, 23, 42), Font = Enum.Font.GothamBlack, TextSize = 11, BorderSizePixel = 0 }, topBar)
corner(copyButton, 6)

local transitionBanner = make("TextLabel", { Size = UDim2.new(0.5, 0, 0, 42), Position = UDim2.new(0.25, 0, 0, 60), BackgroundColor3 = Color3.fromRGB(124, 58, 237), Text = "INTERMISSION — VOTE NEXT MAP!", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.FredokaOne, TextSize = 18, Visible = false, BorderSizePixel = 0 }, gui)
corner(transitionBanner, 10)

local lobbyPanel = make("Frame", { Size = UDim2.new(0.3, 0, 0.62, 0), Position = UDim2.new(0.03, 0, 0.2, 0), BackgroundColor3 = BG, BackgroundTransparency = 0.08, BorderSizePixel = 0 }, gui)
corner(lobbyPanel, 12)
make("TextLabel", { Size = UDim2.new(1, -20, 0, 28), Position = UDim2.new(0, 10, 0, 8), BackgroundTransparency = 1, Text = "PLAYERS (READY / HOST)", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextSize = 13 }, lobbyPanel)
local playerCards = make("ScrollingFrame", { Size = UDim2.new(1, -20, 1, -72), Position = UDim2.new(0, 10, 0, 40), BackgroundTransparency = 1, CanvasSize = UDim2.new(0, 0, 0, 0), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 4, BorderSizePixel = 0 }, lobbyPanel)
make("UIListLayout", { Padding = UDim.new(0, 6) }, playerCards)
local readyButton = make("TextButton", { Size = UDim2.new(1, -20, 0, 28), Position = UDim2.new(0, 10, 1, -36), BackgroundColor3 = Color3.fromRGB(34, 197, 94), Text = "READY: OFF (tap to toggle)", TextColor3 = Color3.fromRGB(10, 30, 20), Font = Enum.Font.GothamBlack, TextSize = 12, BorderSizePixel = 0 }, lobbyPanel)
corner(readyButton, 6)

local votePanel = make("Frame", { Size = UDim2.new(0.61, 0, 0.34, 0), Position = UDim2.new(0.35, 0, 0.2, 0), BackgroundColor3 = BG, BackgroundTransparency = 0.08, BorderSizePixel = 0 }, gui)
corner(votePanel, 12)
local voteHeader = make("TextLabel", { Size = UDim2.new(0.74, 0, 0, 28), Position = UDim2.new(0, 12, 0, 8), BackgroundTransparency = 1, Text = "MAP VOTE", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextSize = 14, TextXAlignment = Enum.TextXAlignment.Left }, votePanel)
local voteTimerLabel = make("TextLabel", { Size = UDim2.new(0.24, 0, 0, 28), Position = UDim2.new(0.75, -8, 0, 8), BackgroundTransparency = 1, Text = "20s", TextColor3 = Color3.fromRGB(250, 204, 21), Font = Enum.Font.GothamBlack, TextSize = 14 }, votePanel)
local mapOptions = make("Frame", { Size = UDim2.new(1, -24, 1, -48), Position = UDim2.new(0, 12, 0, 40), BackgroundTransparency = 1 }, votePanel)
make("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 10) }, mapOptions)

local spectateBar = make("Frame", { Size = UDim2.new(0.61, 0, 0, 54), Position = UDim2.new(0.35, 0, 0.57, 0), BackgroundColor3 = BG, BorderSizePixel = 0 }, gui)
corner(spectateBar, 12)
local prevButton = make("TextButton", { Size = UDim2.new(0.14, 0, 0.7, 0), Position = UDim2.new(0.03, 0, 0.15, 0), BackgroundColor3 = Color3.fromRGB(67, 56, 202), Text = "< PREV", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, spectateBar)
corner(prevButton, 6)
local spectateLabel = make("TextLabel", { Size = UDim2.new(0.52, 0, 1, 0), Position = UDim2.new(0.18, 0, 0, 0), BackgroundTransparency = 1, Text = "Spectate: none", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12 }, spectateBar)
local nextButton = make("TextButton", { Size = UDim2.new(0.14, 0, 0.7, 0), Position = UDim2.new(0.71, 0, 0.15, 0), BackgroundColor3 = Color3.fromRGB(67, 56, 202), Text = "NEXT >", TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, BorderSizePixel = 0 }, spectateBar)
corner(nextButton, 6)
local followButton = make("TextButton", { Name = "FollowCamera", Size = UDim2.new(0.13, 0, 0.7, 0), Position = UDim2.new(0.86, 0, 0.15, 0), BackgroundColor3 = Color3.fromRGB(250, 204, 21), Text = "FOLLOW", TextColor3 = Color3.fromRGB(30, 27, 75), Font = Enum.Font.GothamBlack, TextSize = 11, BorderSizePixel = 0 }, spectateBar)
corner(followButton, 6)

local currentRound = 0
local totalRounds = 0
local localPlayerReady = false
local voteSeconds = DEFAULT_VOTE_SECONDS
local spectateTargets: { { userId: number, name: string } } = {}
local spectateIndex = 0
local followEnabled = false
local myVotedMapId: string? = nil
local bannerToken = 0
local voteBars: { { fill: Frame, label: TextLabel, btn: TextButton, id: string } } = {}

local function renderPlayers(list: any)
	for _, ch in ipairs(playerCards:GetChildren()) do if ch:IsA("GuiObject") then ch:Destroy() end end
	if type(list) ~= "table" then return end
	for _, p in ipairs(list) do
		local row = make("Frame", { Size = UDim2.new(1, -6, 0, 52), BackgroundColor3 = Color3.fromRGB(49, 46, 129), BorderSizePixel = 0 }, playerCards)
		corner(row, 8)
		make("ImageLabel", { Size = UDim2.new(0, 42, 0, 42), Position = UDim2.new(0, 5, 0.5, -21), BackgroundTransparency = 1, Image = "rbxthumb://type=AvatarHeadShot&id=" .. tostring(p.userId or 0) .. "&w=64&h=64" }, row)
		make("TextLabel", { Size = UDim2.new(1, -118, 0, 22), Position = UDim2.new(0, 54, 0, 5), BackgroundTransparency = 1, Text = tostring(p.name or "Player"), TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBold, TextSize = 12, TextXAlignment = Enum.TextXAlignment.Left }, row)
		local st = make("TextLabel", { Size = UDim2.new(1, -118, 0, 20), Position = UDim2.new(0, 54, 0, 26), BackgroundTransparency = 1, Text = p.ready == true and "READY" or "NOT READY", TextColor3 = p.ready == true and Color3.fromRGB(74, 222, 128) or Color3.fromRGB(251, 146, 60), Font = Enum.Font.GothamBold, TextSize = 10, TextXAlignment = Enum.TextXAlignment.Left }, row)
		if p.isHost == true then
			local hb = make("TextLabel", { Size = UDim2.new(0, 48, 0, 22), Position = UDim2.new(1, -54, 0, 15), BackgroundColor3 = Color3.fromRGB(250, 204, 21), Text = "HOST", TextColor3 = Color3.fromRGB(30, 27, 75), Font = Enum.Font.GothamBlack, TextSize = 10, BorderSizePixel = 0 }, row)
			corner(hb, 6)
		end
	end
end

local function renderVoteBars(options: any)
	for _, ch in ipairs(mapOptions:GetChildren()) do if ch:IsA("GuiObject") then ch:Destroy() end end
	table.clear(voteBars)
	if type(options) ~= "table" then return end
	local maxVotes = 1
	for _, o in ipairs(options) do maxVotes = math.max(maxVotes, tonumber(o.votes) or 0) end
	for i, o in ipairs(options) do
		local id = tostring(o.id or i)
		local card = make("TextButton", { Name = id, Size = UDim2.new(1 / math.max(1, #options), -8, 1, 0), BackgroundColor3 = Color3.fromRGB(67, 56, 202), Text = "", BorderSizePixel = 0, LayoutOrder = i }, mapOptions)
		corner(card, 10)
		local stroke = make("UIStroke", { Color = Color3.fromRGB(250, 204, 21), Thickness = 3, Transparency = id == myVotedMapId and 0 or 1 }, card)
		make("TextLabel", { Size = UDim2.new(1, -12, 0.42, 0), Position = UDim2.new(0, 6, 0, 6), BackgroundTransparency = 1, Text = tostring(o.name or id), TextColor3 = Color3.new(1, 1, 1), Font = Enum.Font.GothamBlack, TextSize = 14, TextWrapped = true }, card)
		local barBg = make("Frame", { Size = UDim2.new(1, -20, 0, 18), Position = UDim2.new(0, 10, 0.55, 0), BackgroundColor3 = Color3.fromRGB(30, 27, 75), BorderSizePixel = 0 }, card)
		corner(barBg, 8)
		local ratio = math.clamp((tonumber(o.votes) or 0) / maxVotes, 0.04, 1)
		local fill = make("Frame", { Size = UDim2.new(ratio, 0, 1, 0), BackgroundColor3 = Color3.fromRGB(250, 204, 21), BorderSizePixel = 0 }, barBg)
		corner(fill, 8)
		local countLbl = make("TextLabel", { Size = UDim2.new(1, 0, 0.28, 0), Position = UDim2.new(0, 0, 0.75, 0), BackgroundTransparency = 1, Text = tostring(o.votes or 0) .. " votes" .. (id == myVotedMapId and " (VOTED)" or ""), TextColor3 = Color3.fromRGB(199, 210, 254), Font = Enum.Font.GothamBold, TextSize = 12 }, card)
		voteBars[i] = { fill = fill :: Frame, label = countLbl :: TextLabel, btn = card :: TextButton, id = id }
		track(card.Activated:Connect(function()
			myVotedMapId = id
			for _, entry in ipairs(voteBars) do
				;(entry.btn:FindFirstChildOfClass("UIStroke") :: UIStroke).Transparency = entry.id == myVotedMapId and 0 or 1
			end
			notifyEvent:Fire("CastVote", id)
		end))
	end
end

local function showBanner(text: string, duration: number)
	bannerToken = bannerToken + 1
	local token = bannerToken
	transitionBanner.Text = text
	transitionBanner.Visible = text ~= ""
	table.insert(threads, task.delay(duration, function()
		if alive and token == bannerToken then transitionBanner.Visible = false end
	end))
end

local function cycleSpectate(step: number)
	if #spectateTargets == 0 then spectateLabel.Text = "Spectate: none"; return end
	spectateIndex = ((spectateIndex - 1 + step) % #spectateTargets) + 1
	local t = spectateTargets[spectateIndex]
	spectateLabel.Text = "Spectating: " .. t.name .. (followEnabled and " (FOLLOW)" or "")
	if followEnabled then notifyEvent:Fire("SpectateTarget", t.userId, true) end
end

track(readyButton.Activated:Connect(function()
	localPlayerReady = not localPlayerReady
	readyButton.Text = localPlayerReady and "READY: ON (tap to toggle)" or "READY: OFF (tap to toggle)"
	readyButton.BackgroundColor3 = localPlayerReady and Color3.fromRGB(34, 197, 94) or Color3.fromRGB(148, 163, 184)
	notifyEvent:Fire("ToggleReady", localPlayerReady)
end))
track(prevButton.Activated:Connect(function() cycleSpectate(-1) end))
track(nextButton.Activated:Connect(function() cycleSpectate(1) end))
track(followButton.Activated:Connect(function()
	followEnabled = not followEnabled
	followButton.Text = followEnabled and "FOLLOWING" or "FOLLOW"
	cycleSpectate(0)
end))
track(copyButton.Activated:Connect(function()
	notifyEvent:Fire("CopyRoomCode", roomCodeBox.Text)
	roomCodeBox:CaptureFocus()
	copyButton.Text = "COPIED?"
	table.insert(threads, task.delay(1.5, function() if alive then copyButton.Text = "COPY" end end))
end))

track(commandEvent.Event:Connect(function(action: string, ...: any)
	local a, b, c = ...
	if action == "SetPlayers" then
		renderPlayers(a)
		if type(a) == "table" then
			for _, p in ipairs(a) do
				if p.userId == Players.LocalPlayer.UserId and p.ready ~= nil then localPlayerReady = p.ready == true end
			end
			readyButton.Text = localPlayerReady and "READY: ON (tap to toggle)" or "READY: OFF (tap to toggle)"
			readyButton.BackgroundColor3 = localPlayerReady and Color3.fromRGB(34, 197, 94) or Color3.fromRGB(148, 163, 184)
		end
	elseif action == "SetVoteOptions" then
		renderVoteBars(a)
		voteSeconds = tonumber(b) or DEFAULT_VOTE_SECONDS
	elseif action == "SetVoteTimer" then
		voteSeconds = tonumber(a) or -1
	elseif action == "SetRoundState" then
		currentRound = tonumber(a) or currentRound
		totalRounds = tonumber(b) or totalRounds
		roundLabel.Text = "ROUND " .. currentRound .. " / " .. totalRounds
		if c then showBanner(tostring(c), BANNER_DEFAULT_SECONDS) end
	elseif action == "ShowBanner" then
		showBanner(tostring(a or ""), tonumber(b) or BANNER_DEFAULT_SECONDS)
	elseif action == "SetSpectateTargets" then
		spectateTargets = type(a) == "table" and a or {}
		spectateIndex = #spectateTargets > 0 and math.clamp(spectateIndex, 1, #spectateTargets) or 0
		spectateLabel.Text = #spectateTargets > 0 and ("Spectating: " .. spectateTargets[spectateIndex].name) or "Spectate: none"
	elseif action == "SetRoomCode" then
		roomCodeBox.Text = tostring(a or "")
	end
end))

table.insert(threads, task.spawn(function()
	while alive do
		task.wait(1)
		if voteSeconds >= 0 then
			voteSeconds = math.max(0, voteSeconds - 1)
			voteTimerLabel.Text = voteSeconds .. "s"
		else
			voteTimerLabel.Text = "OPEN"
		end
	end
end))
track(gui.Destroying:Connect(function()
	alive = false
	for _, c in ipairs(connections) do c:Disconnect() end
	for _, t in ipairs(threads) do pcall(task.cancel, t) end
end))
