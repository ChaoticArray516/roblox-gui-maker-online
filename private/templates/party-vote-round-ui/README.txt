Party Minigame Lobby, Map Vote & Spectate UI (T15)
Slug: party-vote-round-ui

Files
- client.luau: complete LocalScript UI (player cards with avatar/ready/HOST, map vote bars + optional timer, round counter + transition banner, spectate panel, room code + copy).
- preview.luau: exact first 25 lines of client.luau (public docs/signatures only).

Studio setup
1. Put client.luau as a LocalScript in StarterPlayerScripts (or StarterGui).
2. Creates ScreenGui "PartyVoteRoundUI" with ResetOnSpawn=false, ScreenInsets=CoreUISafeInsets and IgnoreGuiInset=false.
3. Avatars use Roblox thumbnail strings (rbxthumb://type=AvatarHeadShot...) so no yield or external asset fetch is needed.

Game-logic integration points
- Child BindableEvent "PartyLobbyCommand" on ScreenGui PartyVoteRoundUI (drive from server-replicated RemoteEvents; server is authoritative):
  - Fire("SetPlayers", { { userId = 123, name = "Alex", ready = true, isHost = true }, ... })
  - Fire("SetVoteOptions", { { id = "m1", name = "Frost Hall", votes = 4 }, ... }, voteSecondsOrMinusOneToHide) -- pushes real vote tallies and optional vote timer.
  - Fire("SetVoteTimer", seconds) / Fire("SetRoundState", currentRound, totalRounds, optionalBannerText) / Fire("ShowBanner", text, durationSeconds)
  - Fire("SetSpectateTargets", { { userId = 123, name = "Alex" }, ... }) -- push alive/spectatable players from your round manager.
  - Fire("SetRoomCode", "ABC123")
- Child BindableEvent "PartyLobbyLocalEvent" on the same ScreenGui (wire to your server RemoteEvent bridge):
  - "ToggleReady" (isReadyBool): local ready button intent. Server must validate phase and push SetPlayers back; the button toggles locally for responsiveness and SetPlayers also reconciles the ready label from server state.
  - "CastVote" (mapId): emitted when a map card is Activated. Vote counts and progress bars are NOT incremented locally (anti-fake-tally); only the VOTED border highlight updates immediately, and real counts arrive via SetVoteOptions.
  - "SpectateTarget" (targetUserId, followEnabledBool): emitted on Prev/Next cycle while FOLLOW is active, and on Follow button press. Connect this in your client camera controller script to set CameraSubject / camera follow — this LocalScript never writes Camera.CFrame or CameraType.
  - "CopyRoomCode" (roomCodeString): Roblox LocalScripts have no universal system clipboard API. Clicking COPY focuses roomCodeBox so the player can Ctrl+C / copy on touch devices, and fires CopyRoomCode so you can plug in any third-party copy utility you own.
- Vote timer counts down locally as a display mirror between SetVoteOptions/SetVoteTimer pushes; reaching 0 only shows 0s and never picks a winning map locally.

Not tested in Studio
- Not tested in Studio or on devices: rbxthumb loading for offline/headless Studio avatars, FredokaOne font rendering with TextScaled off on narrow phones, ScrollingFrame player card layout on gamepad navigation, and mobile room-code copy UX (CaptureFocus selects field; SelectionStart/Length selection range may vary by platform).
- Local environment had no selene or luau-lsp binary; static Luau type-check/lint and Studio playtest remain for the integrator.
