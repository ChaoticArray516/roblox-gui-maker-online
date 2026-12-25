/**
 * SOP-3F-14: 模板数据扩展
 *
 * 从单个示例扩展到 12+ 预置模板，作为 /templates 列表与 /templates/[slug] 详情的
 * 单一数据源。 price=0 表示免费。
 *
 * 图片策略（2026-06-21 调整）：每个模板用 `previewImage` 字段指向 workspace/public
 * 下的本地静态图（Gemini Dark Glassmorphism 设计稿），按主题最贴近的映射；
 * `images[]` 在 schema/JSON-LD 中输出绝对 URL，列表/详情卡片视觉用同源图避免坏图。
 * 后续真实模板缩略图就绪后只需替换映射或换回 CDN。
 */

import { SITE_URL } from "./site-config";
import { getPaidTemplateBySlug } from "./paid-template-catalog";

export interface TemplateRecord {
  slug: string;
  name: string;
  feature: string;
  /** 本地 public/ 下的 client Luau 静态资产路径（含前导 /） */
  luauClientAsset: string;
  /** 本地 public/ 下的 server Luau 静态资产路径（含前导 /）；不存在时留空 */
  luauServerAsset?: string;
  /** 模板简介 */
  description: string;
  /** 可选 SEO/OG 标题；未配置时回退模板默认标题 */
  metaTitle?: string;
  /** 可选 SEO/OG 描述；未配置时回退 description */
  metaDescription?: string;
  /** 可选详情页 H1；未配置时回退模板默认 H1 */
  h1?: string;
  price: number;
  priceCurrency: string;
  category: string;
  style: string;
  device: string;
  /** 本地 public/ 下的预览图（含前导 /）— 用于列表/详情卡片渲染 */
  previewImage: string;
  /** JSON-LD image[] 用，绝对 URL */
  images: string[];
  features: string[];
  /** 短代码片段（详情页 Client Code 标签的 fallback） */
  luauPreview: string;
  /** v_2_0 关键词别名 slug（不改 URL，用于 metadata/Schema/搜索匹配；来源 v_2_0/00_MASTER_INDEX §4.2） */
  keywordAliases?: string[];
  /** 内容最后修订日（YYYY-MM-DD，sitemap lastmod 用，SOP-3V-04；3L 批次=2026-07-19，daily-rewards 3L-05=2026-07-20） */
  modifiedAt: string;
}

const localImg = (path: string) => `${SITE_URL}${path}`;

export const TEMPLATES: Record<string, TemplateRecord> = {
  "rpg-inventory": {
    slug: "rpg-inventory",
    name: "RPG Inventory",
    feature: "Drag & Equip",
    description:
      "A slot-based RPG inventory GUI for Roblox with drag-and-drop, equip slots, item rarity colors, and tooltips. This template provides a complete inventory system that supports item collection, equipment management, drag-and-drop interactions, rarity-based color coding, and informative tooltips on hover. It is designed for RPG, adventure, and survival games where players collect and manage items.",
    metaTitle: "Roblox Inventory GUI Template — Free RPG",
    metaDescription:
      "A free Roblox inventory GUI template with grid slots, item tooltips and a bag toggle. Drag the layout, adjust it, then export clean Luau to Studio.",
    h1: "Roblox Inventory GUI Template",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-12-24",
    category: "Inventory",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/rpg-inventory.png",
    images: [localImg("/templates/rpg-inventory.png")],
    luauClientAsset: "/templates/luau/rpg-inventory/client.lua",
    luauServerAsset: "/templates/luau/rpg-inventory/server.lua",
    features: [
      "Drag-and-drop item management",
      "Equipment slots with stat preview",
      "Auto-scaling for all screen sizes",
      "DataStore persistence built-in",
      "Item rarity color coding",
    ],
    luauPreview: `local Players = game:GetService("Players")
local player = Players.LocalPlayer
local inventory = player:WaitForChild("PlayerGui").Inventory

local UserInputService = game:GetService("UserInputService")
UserInputService.InputBegan:Connect(function(input, processed)
\tif processed then return end
\tif input.KeyCode == Enum.KeyCode.Tab then
\t\tinventory.Enabled = not inventory.Enabled
\tend
end)`,
    keywordAliases: ["inventory-gui"],
  },
  "main-menu": {
    slug: "main-menu",
    name: "Main Menu",
    feature: "Play / Settings / Store",
    metaTitle: "Roblox Main Menu GUI Template | Free",
    metaDescription:
      "Free Roblox main menu GUI template with Play, Settings and Store buttons, a gradient background, and mobile auto-fit. Export clean Luau in one click.",
    h1: "Roblox Main Menu GUI Template",
    description:
      "A polished main menu with animated play button, settings shortcut, store link, and social icons. Features a subtle UIGradient background, smooth Tween animations, and auto-fitting layout that adapts to mobile, tablet, and desktop screens. Fits any genre from simulators to RPGs to obbies.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-19",
    category: "Menu",
    style: "clean",
    device: "desktop",
    previewImage: "/templates/main-menu.png",
    images: [localImg("/templates/main-menu.png")],
    luauClientAsset: "/templates/luau/main-menu/client.lua",
    luauServerAsset: "/templates/luau/main-menu/server.lua",
    features: [
      "Play, Settings, Store buttons",
      "Subtle UIGradient background",
      "Auto-fit for mobile and tablet",
      "One-click open in editor",
      "Clean, readable font stack",
    ],
    luauPreview: `local MainMenu = script.Parent:WaitForChild("MainMenu")
local PlayButton = MainMenu:WaitForChild("PlayButton")

PlayButton.MouseButton1Click:Connect(function()
\tprint("Player pressed Play")
\t-- Fire remote to start match
end)`,
    keywordAliases: ["menu-gui"],
  },
  "pet-shop": {
    slug: "pet-shop",
    name: "Pet Shop",
    feature: "Buy & Equip Pets",
    description:
      "A cartoony pet shop UI with rarity badges, buy buttons, coin balance, and equipped-pet preview panel. Designed for pet collection games, simulators, and RPGs where players can browse, purchase, and equip companion pets. Features 6 pet cards with visual rarity indicators, animated purchase flow, and a dedicated preview panel for the currently equipped pet.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-12-23",
    category: "Shop",
    style: "cartoon",
    device: "desktop",
    previewImage: "/templates/pet-shop.png",
    images: [localImg("/templates/pet-shop.png")],
    luauClientAsset: "/templates/luau/pet-shop/client.lua",
    luauServerAsset: "/templates/luau/pet-shop/server.lua",
    features: [
      "6 pet cards with rarity badges",
      "Coin balance header",
      "Buy / Equip actions",
      "Equipped pet preview",
      "Server-side purchase validation",
    ],
    luauPreview: `local Shop = script.Parent:WaitForChild("PetShop")
local BuyEvent = game.ReplicatedStorage:WaitForChild("BuyPet")

for _, card in ipairs(Shop.Items:GetChildren()) do
\tcard.BuyButton.MouseButton1Click:Connect(function()
\t\tBuyEvent:FireServer(card.Name)
\tend)
end`,
  },
  "shop-ui": {
    slug: "shop-ui",
    name: "Shop UI",
    feature: "Gamepass & Devproduct Ready",
    description:
      "A general-purpose shop GUI with category tabs, item grid, and purchase prompts wired to MarketplaceService. Supports both Gamepasses and Developer Products. Features a clean bright design with animated purchase flow, category filtering, and detailed item descriptions. Ready for monetization out of the box.",
    metaTitle: "Roblox Shop UI Template — Free Shop GUI",
    metaDescription:
      "A free Roblox shop UI template with item cards, coin balance and buy button. Drag the layout, restyle it, then export clean Luau to Roblox Studio.",
    h1: "Roblox Shop UI Template",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-12-24",
    category: "Shop",
    style: "bright",
    device: "desktop",
    previewImage: "/templates/shop-ui.png",
    images: [localImg("/templates/shop-ui.png")],
    luauClientAsset: "/templates/luau/shop-ui/client.lua",
    luauServerAsset: "/templates/luau/shop-ui/server.lua",
    features: [
      "Category tabs (Gear, Power-ups, Skins)",
      "UIGridLayout item grid",
      "Purchase prompt integration",
      "Server validation stub",
      "Mobile-friendly scaling",
    ],
    luauPreview: `local MarketplaceService = game:GetService("MarketplaceService")
local Shop = script.Parent:WaitForChild("ShopUI")

Shop.Items.Gear.Sword.BuyButton.MouseButton1Click:Connect(function()
\tMarketplaceService:PromptProductPurchase(game.Players.LocalPlayer, 123456789)
end)`,
    keywordAliases: ["shop-gui"],
  },
  "leaderboard": {
    slug: "leaderboard",
    name: "Global Leaderboard",
    feature: "OrderedDataStore Powered",
    description:
      "A top-10 global leaderboard GUI with player name, avatar placeholder, and score. Auto-refreshes every minute. This template provides a production-ready leaderboard system that displays the highest-scoring players across your entire Roblox game. It features a clean, modern design with automatic data synchronization, smooth entry animations, and a responsive layout that works on all screen sizes.",
    metaTitle: "Roblox Leaderboard GUI Template — Free",
    metaDescription:
      "A free Roblox leaderboard GUI template with ranked rows, avatar slots and a live top-player list. Drag the layout, then export clean Luau to Studio.",
    h1: "Roblox Leaderboard GUI Template",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-12-24",
    category: "Leaderboard",
    style: "clean",
    device: "desktop",
    previewImage: "/templates/leaderboard.png",
    images: [localImg("/templates/leaderboard.png")],
    luauClientAsset: "/templates/luau/leaderboard/client.lua",
    luauServerAsset: "/templates/luau/leaderboard/server.lua",
    features: [
      "Top 10 player rows",
      "Avatar + name + score columns",
      "OrderedDataStore integration stub",
      "Auto-refresh timer",
      "Mobile scroll support",
    ],
    luauPreview: `local Leaderboard = script.Parent:WaitForChild("Leaderboard")
local Rows = Leaderboard:WaitForChild("Rows")

local function refresh(scores)
\tfor i, row in ipairs(Rows:GetChildren()) do
\t\trow.Score.Text = tostring(scores[i] or 0)
\tend
end`,
  },
  "health-bar": {
    slug: "health-bar",
    name: "Health Bar",
    feature: "Tweened Damage Feedback",
    metaTitle: "Roblox Health Bar Template | Free UI",
    metaDescription:
      "Free Roblox health bar template with a tweened fill, damage flash, and a low-health pulse. Works with any Roblox humanoid and scales on mobile screens.",
    h1: "Roblox Health Bar Template",
    description:
      "A compact health bar with tweened fill, damage flash, and low-health pulse. Works for any humanoid. This template provides a responsive, animated health bar that tracks player health with smooth fill animations, visual damage feedback with screen flash effects, and an urgent pulsing animation when health drops below a critical threshold. Designed with a cartoon aesthetic optimized for mobile devices.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-19",
    category: "Health Bar",
    style: "cartoon",
    device: "mobile",
    previewImage: "/templates/health-bar.png",
    images: [localImg("/templates/health-bar.png")],
    luauClientAsset: "/templates/luau/health-bar/client.lua",
    luauServerAsset: "/templates/luau/health-bar/server.lua",
    features: [
      "Tweened health fill",
      "Damage flash effect",
      "Low-health pulse warning",
      "Humanoid.Health changed binding",
      "Mobile-safe size",
    ],
    luauPreview: `local TweenService = game:GetService("TweenService")
local Bar = script.Parent:WaitForChild("HealthBar")
local Fill = Bar:WaitForChild("Fill")

local function updateHealth(current, max)
\tlocal ratio = current / max
\tTweenService:Create(Fill, TweenInfo.new(0.2), {Size = UDim2.new(ratio, 0, 1, 0)}):Play()
end`,
  },
  "settings": {
    slug: "settings",
    name: "Settings Menu",
    feature: "Volume & Toggle Options",
    metaTitle: "Roblox Settings Menu Template | Free GUI",
    metaDescription:
      "Free Roblox settings menu template with volume sliders, mute and fullscreen toggles, and DataStore saving. Open in the browser editor and export Luau.",
    h1: "Roblox Settings Menu Template",
    description:
      "A settings panel with volume sliders, fullscreen toggle, music mute, and language placeholder. Clean UIListLayout. This template provides a comprehensive settings system with smooth slider interactions, animated toggle switches, and a modular design that makes adding new settings effortless. Features a sleek dark theme with accent-colored interactive elements.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-19",
    category: "Settings",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/settings.png",
    images: [localImg("/templates/settings.png")],
    luauClientAsset: "/templates/luau/settings/client.lua",
    luauServerAsset: "/templates/luau/settings/server.lua",
    features: [
      "Master / SFX volume sliders",
      "Fullscreen and mute toggles",
      "UIListLayout rows",
      "Save settings to DataStore stub",
      "Back to game button",
    ],
    luauPreview: `local Settings = script.Parent:WaitForChild("SettingsMenu")
local MusicToggle = Settings:WaitForChild("MusicToggle")

MusicToggle.MouseButton1Click:Connect(function()
\tlocal enabled = MusicToggle.Text == "Music: ON"
\tMusicToggle.Text = enabled and "Music: OFF" or "Music: ON"
end)`,
    keywordAliases: ["settings-menu"],
  },
  "loading-screen": {
    slug: "loading-screen",
    name: "Loading Screen",
    feature: "Progress Bar & Tips",
    metaTitle: "Roblox Loading Screen Template | Free GUI",
    metaDescription:
      "Free Roblox loading screen template with an animated progress bar, rotating tips, and a fade-out overlay. Open in the editor and export clean Luau.",
    h1: "Roblox Loading Screen Template",
    description:
      "A loading screen with progress bar, rotating gameplay tips, and fade-out once loading is complete. This template provides a polished, professional loading experience that keeps players engaged while assets load. Features a smooth animated progress bar, helpful rotating gameplay tips to educate players, and an elegant fade-out transition when loading completes.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-19",
    category: "Loading Screen",
    style: "clean",
    device: "desktop",
    previewImage: "/templates/loading-screen.png",
    images: [localImg("/templates/loading-screen.png")],
    luauClientAsset: "/templates/luau/loading-screen/client.lua",
    luauServerAsset: "/templates/luau/loading-screen/server.lua",
    features: [
      "Animated progress bar",
      "Rotating gameplay tips",
      "Fade-out on complete",
      "Percent text label",
      "Works with ContentProvider",
    ],
    luauPreview: `local Loading = script.Parent:WaitForChild("LoadingScreen")
local Progress = Loading:WaitForChild("ProgressBar")

local function setProgress(percent)
\tProgress.Fill.Size = UDim2.new(percent / 100, 0, 1, 0)
\tProgress.Percent.Text = percent .. "%"
end`,
  },
  "fps-hud": {
    slug: "fps-hud",
    name: "FPS HUD",
    feature: "Ammo / Health / Crosshair",
    description:
      "A tactical FPS HUD with ammo counter, health bar, crosshair, and kill feed placeholder. Designed for performance-focused first-person shooter experiences on Roblox. Features a dark tactical aesthetic inspired by modern military shooters, with high-contrast UI elements that remain readable during intense gameplay.",
    metaTitle: "Roblox FPS HUD Template — Health & Ammo",
    metaDescription:
      "A free Roblox FPS HUD template with health bar, ammo counter and crosshair. Preview the layout in the browser, then export clean Luau to Roblox Studio.",
    h1: "Roblox FPS HUD Template",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-12-24",
    category: "HUD",
    style: "dark",
    device: "desktop",
    previewImage: "/examples/tactical-fps-hud.png",
    images: [localImg("/examples/tactical-fps-hud.png")],
    luauClientAsset: "/templates/luau/fps-hud/client.lua",
    luauServerAsset: "/templates/luau/fps-hud/server.lua",
    features: [
      "Ammo / magazine counter",
      "Health & armor bars",
      "Center crosshair",
      "Kill feed placeholder",
      "Low-overhead layout",
    ],
    luauPreview: `local HUD = script.Parent:WaitForChild("FPSHud")
local Ammo = HUD:WaitForChild("AmmoCounter")

local function updateAmmo(current, reserve)
\tAmmo.Text = string.format("%02d / %02d", current, reserve)
end`,
    keywordAliases: ["hud-gui"],
  },
  "simulator-hud": {
    slug: "simulator-hud",
    name: "Simulator HUD",
    feature: "Clicks / Rebirths / Pets",
    metaTitle: "Roblox Simulator HUD Template | Free UI",
    metaDescription:
      "Free Roblox simulator HUD template with a click button, coin counters, rebirth badge, and pet counter that stay readable on any small phone screen.",
    h1: "Roblox Simulator HUD Template",
    description:
      "A simulator-style HUD with click counter, rebirth badge, pet count, and currency tracker. Designed with a bright and readable aesthetic optimized for mobile devices. Perfect for clicker simulators, pet collection games, tycoon-style experiences, and any Roblox game that tracks incremental progress with satisfying visual feedback.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-19",
    category: "HUD",
    style: "bright",
    device: "mobile",
    previewImage: "/templates/simulator-hud.png",
    images: [localImg("/templates/simulator-hud.png")],
    luauClientAsset: "/templates/luau/simulator-hud/client.lua",
    luauServerAsset: "/templates/luau/simulator-hud/server.lua",
    features: [
      "Click / currency counter",
      "Rebirth badge",
      "Equipped pet icons",
      "Mobile thumb-friendly",
      "Tweened pop numbers",
    ],
    luauPreview: `local HUD = script.Parent:WaitForChild("SimulatorHud")
local Clicks = HUD:WaitForChild("ClicksLabel")

local function addClicks(amount)
\tClicks.Text = tonumber(Clicks.Text) + amount
end`,
    keywordAliases: ["hud-gui"],
  },
  "dialogue-system": {
    slug: "dialogue-system",
    name: "Dialogue System",
    feature: "NPC Chat & Choices",
    description:
      "An NPC dialogue UI with typewriter text, speaker portrait placeholder, and branching choice buttons. Designed for story-driven Roblox experiences with a charming cartoon aesthetic. Features smooth typewriter text animation, animated NPC portraits, player choice branching, and full dialogue tree support for complex narrative flows.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-12-23",
    category: "Dialogue",
    style: "cartoon",
    device: "desktop",
    previewImage: "/templates/dialogue-system.png",
    images: [localImg("/templates/dialogue-system.png")],
    luauClientAsset: "/templates/luau/dialogue-system/client.lua",
    luauServerAsset: "/templates/luau/dialogue-system/server.lua",
    features: [
      "Typewriter text effect",
      "Speaker name + portrait",
      "Branching choice buttons",
      "Dialogue tree stub",
      "Continue / skip button",
    ],
    luauPreview: `local Dialogue = script.Parent:WaitForChild("DialogueBox")
local TextLabel = Dialogue:WaitForChild("TextLabel")

local function typeWrite(text)
\tfor i = 1, #text do
\t\tTextLabel.Text = text:sub(1, i)
\t\ttask.wait(0.03)
\tend
end`,
  },
  "obby-start-screen": {
    slug: "obby-start-screen",
    name: "Obby Start Screen",
    feature: "Start / Rules / Shop",
    description:
      "A colorful obby start screen with start button, rules panel, shop link, and best-time display. Designed with a vibrant cartoon aesthetic optimized for mobile devices. Features animated UI elements, player statistics, level selection preview, and social features like friend invites. Perfect for obstacle course (obby) games, parkour experiences, and timed challenge games on Roblox.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-19",
    category: "Menu",
    style: "cartoon",
    device: "mobile",
    previewImage: "/templates/obby-start-screen.png",
    images: [localImg("/templates/obby-start-screen.png")],
    luauClientAsset: "/templates/luau/obby-start-screen/client.lua",
    luauServerAsset: "/templates/luau/obby-start-screen/server.lua",
    features: [
      "Start / Rules / Shop buttons",
      "Best time display",
      "Mobile-safe big buttons",
      "UICorner rounded panels",
      "One-click open in editor",
    ],
    luauPreview: `local StartScreen = script.Parent:WaitForChild("StartScreen")
local StartButton = StartScreen:WaitForChild("StartButton")

StartButton.MouseButton1Click:Connect(function()
\tStartScreen.Enabled = false
\t-- Teleport player to start pad
end)`,
  },
  "daily-rewards": {
    slug: "daily-rewards",
    name: "Daily Rewards",
    feature: "Daily Claim & Streak",
    metaTitle: "Roblox Daily Rewards GUI Template | Free",
    metaDescription:
      "Free Roblox daily rewards GUI template with a claim button, 7-day streak track, and DataStore saving. Open it in the browser editor and export Luau.",
    h1: "Roblox Daily Rewards GUI Template",
    description:
      "A daily rewards GUI for Roblox that resets every 24 hours, tracks login streaks, and plays a claim animation when the player collects their reward. This template provides a complete rewards system with streak multipliers, claimed-state persistence via DataStore, and a tweened reveal animation. It is designed for simulators, tycoons, and any game that wants players coming back daily.",
    price: 0,
    priceCurrency: "USD",
    modifiedAt: "2026-07-20",
    category: "Rewards",
    style: "bright",
    device: "desktop",
    previewImage: "/templates/daily-rewards.png",
    images: [localImg("/templates/daily-rewards.png")],
    luauClientAsset: "/templates/luau/daily-rewards/client.lua",
    luauServerAsset: "/templates/luau/daily-rewards/server.lua",
    features: [
      "24-hour reset timer",
      "Login streak with multiplier",
      "Tweened claim animation",
      "DataStore persistence",
      "Claimed-state disable button",
    ],
    luauPreview: `local Rewards = script.Parent:WaitForChild("RewardsPanel")
local ClaimButton = Rewards:WaitForChild("ClaimButton")

ClaimButton.MouseButton1Click:Connect(function()
\tlocal ClaimEvent = game.ReplicatedStorage:WaitForChild("ClaimDailyReward")
\tClaimEvent:FireServer()
end)`,
  },
  "job-horror-shift-monitor": {
    slug: "job-horror-shift-monitor",
    name: "Job Shift Monitor",
    feature: "Anomaly Checklist",
    description:
      "A shift monitor UI for job horror games with a task checklist, anomaly flag button, shift clock and grade panel. The interface records player actions and displays the results your scripts pass in; anomaly spawning and scoring stay in your own game scripts. One-time $7.99 purchase.",
    metaTitle: "Job Shift Monitor & Anomaly Checklist UI",
    metaDescription:
      "Shift monitor for job horror games: task checklist, anomaly flag button, shift clock, grade panel. One-time $7.99. Preview free; full Luau after purchase.",
    h1: "Job Shift Monitor & Anomaly Checklist UI",
    price: (getPaidTemplateBySlug("job-horror-shift-monitor")?.standardPriceCents ?? 799) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/job-horror-shift-monitor.jpg",
    images: [localImg("/templates/job-horror-shift-monitor.jpg")],
    luauClientAsset: "",
    features: [
      "Task checklist with completed and skipped states",
      "Hold-to-confirm anomaly flag button with cooldown and undo",
      "Three-phase shift clock for clock-in, active shift and clock-out",
      "Grade panel that switches styles to match your supplied rank",
      "Compact sidebar mode that collapses to icons on mobile",
    ],
    luauPreview: "",
  },
  "steal-egg-raid-kit": {
    slug: "steal-egg-raid-kit",
    name: "Steal an Egg Raid Kit",
    feature: "Shield, Fuse & Basket",
    description: "Interface layer for steal-an-egg games with a base shield bar, fuse countdown, egg basket counter and theft alerts as editable ScreenGuis. One-time $14.99 purchase: preview images, features and the first 25 lines of interface signatures free, with full Luau after purchase. Scoring and anti-theft rules stay in your server scripts.",
    metaTitle: "Steal an Egg Raid & Fuse GUI Template",
    metaDescription: "Ship a steal-an-egg raid HUD fast: base shield meter, fuse timer, basket counter, theft alerts. One-time $14.99. Preview free; full Luau after purchase.",
    h1: "Steal an Egg Raid & Fuse GUI Template",
    price: (getPaidTemplateBySlug("steal-egg-raid-kit")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/steal-egg-raid-kit.jpg",
    images: [localImg("/templates/steal-egg-raid-kit.jpg")],
    luauClientAsset: "",
    features: [
      "Base shield bar with configurable max value and recharge rate, switching color by threshold",
      "Fuse machine countdown with stage progress, completion prompt and a replaceable icon slot",
      "Egg basket counter with capacity cap and pop-up alerts for new eggs",
      "Theft alert with full-screen red edge flash and direction arrow, driven by an exposed trigger function",
      "Floating proximity labels when near your own base and fuse machine"
    ],
    luauPreview: "",
  },
  "anime-gacha-rng-ui": {
    slug: "anime-gacha-rng-ui",
    name: "Anime Gacha RNG UI",
    feature: "Rolls, Rarity & Pity",
    description: "Presentation layer for an anime gacha screen with single and ten-pull views, rarity reveal effects, pity counter and history panel. One-time $14.99 purchase; preview images, features and the first 25 lines of interface signatures are free, and full Luau after purchase unlocks all edits. Drop rates stay on your server.",
    metaTitle: "Anime Gacha RNG Roll & Pity UI Template",
    metaDescription: "Anime gacha UI with roll frames, rarity reveal, pity counter and ten-pull results screen. One-time $14.99. Preview free; full Luau after purchase.",
    h1: "Anime Gacha RNG Roll & Pity UI Template",
    price: (getPaidTemplateBySlug("anime-gacha-rng-ui")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Shop",
    style: "bright",
    device: "desktop",
    previewImage: "/templates/anime-gacha-rng-ui.jpg",
    images: [localImg("/templates/anime-gacha-rng-ui.jpg")],
    luauClientAsset: "",
    features: [
      "Single-roll and ten-pull toggle with multi-roll results displayed sorted by rarity",
      "Rarity reveal effects with replaceable glow layers, scale tweens and sound hook points",
      "Pity counter for current pulls and pulls remaining, with all values injected externally",
      "Toggleable history panel listing the most recent N roll results",
      "Currency bar with separate ticket and coin slots bound to your value source"
    ],
    luauPreview: "",
  },
  "limited-restock-store": {
    slug: "limited-restock-store",
    name: "Limited Restock Store",
    feature: "Restock & Bid Feed",
    description: "Shop interface with a restock countdown board, limited stock counters, live auction bid feed and reusable product cards. One-time $11.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Stock numbers and bid validation come from your server.",
    metaTitle: "Limited Stock Restock & Auction Board UI",
    metaDescription: "Restock timer board, limited stock counter and live auction bid feed for Roblox shop UIs. One-time $11.99. Preview free; full Luau after purchase.",
    h1: "Limited Stock Restock & Auction Board UI",
    price: (getPaidTemplateBySlug("limited-restock-store")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Shop",
    style: "clean",
    device: "desktop",
    previewImage: "/templates/limited-restock-store.jpg",
    images: [localImg("/templates/limited-restock-store.jpg")],
    luauClientAsset: "",
    features: [
      "Restock countdown board showing time to the next restock and completed restock count",
      "Limited-stock labels with remaining quantity per item and sold-out styling",
      "Live auction bid feed showing top bid, current bidder and the latest 5 entries",
      "Bid button with preset cooldown and failure states for low balance or being outbid",
      "Reusable product card list with price, stock and countdown columns"
    ],
    luauPreview: "",
  },
  "physics-ragdoll-spawner": {
    slug: "physics-ragdoll-spawner",
    name: "Physics Ragdoll Spawner",
    feature: "Spawn & Sliders",
    description: "Sandbox spawner menu with ragdoll, prop and object tabs, parameter sliders and saved presets. One-time $11.99 purchase: preview images, features and the first 25 lines of interface signatures free, with full Luau after purchase. Instance creation runs through the spawn function you provide.",
    metaTitle: "Physics Sandbox & Ragdoll Spawner Menu UI",
    metaDescription: "Spawner menu for ragdoll, prop and physics object spawns with sliders for mass, gravity and force. One-time $11.99. Preview free; full Luau after purchase.",
    h1: "Physics Sandbox & Ragdoll Spawner Menu UI",
    price: (getPaidTemplateBySlug("physics-ragdoll-spawner")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Menu",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/physics-ragdoll-spawner.jpg",
    images: [localImg("/templates/physics-ragdoll-spawner.jpg")],
    luauClientAsset: "",
    features: [
      "Three category tabs for ragdolls, props and physics objects with editable item lists",
      "Parameter sliders for mass, gravity, push force and size with numeric step increments",
      "Spawn button with preset cooldown and failure states that calls an external spawn function",
      "Quick presets that save the current parameter combination for one-click reuse",
      "Mobile collapsible layout that tucks the panel into a bottom drawer"
    ],
    luauPreview: "",
  },
  "sandbox-blueprint-builder": {
    slug: "sandbox-blueprint-builder",
    name: "Sandbox Blueprint Builder",
    feature: "Palette & Grid Snap",
    description: "World-builder toolbar with an object palette, grid snap controls, rotation and scale gizmo and named save slots. One-time $11.99 purchase; preview images, features and the first 25 lines of interface signatures are free, and full Luau after purchase is included. Placement and DataStore saves stay in your scripts.",
    metaTitle: "Sandbox World Builder & Blueprint Toolbar",
    metaDescription: "Blueprint toolbar for world builders: object palette, grid snap, rotation gizmo, save/load slots. One-time $11.99. Preview free; full Luau after purchase.",
    h1: "Sandbox World Builder & Blueprint Toolbar",
    price: (getPaidTemplateBySlug("sandbox-blueprint-builder")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Menu",
    style: "clean",
    device: "desktop",
    previewImage: "/templates/sandbox-blueprint-builder.jpg",
    images: [localImg("/templates/sandbox-blueprint-builder.jpg")],
    luauClientAsset: "",
    features: [
      "Object palette with category tabs and an icon grid driven by a configuration array",
      "Grid snap toggle and step-size selector with a placement preview highlight",
      "Rotation and scale gizmo controls with angle steps and a quick reset button",
      "Blueprint save slots for naming, overwriting and deleting with a configurable slot count",
      "Top toolbar that auto-collapses in drag mode to fit phone screens"
    ],
    luauPreview: "",
  },
  "coop-horror-escape-hud": {
    slug: "coop-horror-escape-hud",
    name: "Co-op Escape Horror HUD",
    feature: "Goals & Revive HUD",
    description: "Co-op escape HUD with an objective tracker, generator progress indicators, stamina bar, revive prompts and a round timer. One-time $14.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Round rules and revive checks stay on your server.",
    metaTitle: "Co-op Escape & Asymmetrical Horror HUD",
    metaDescription: "Co-op escape HUD with objective tracker, generator progress, stamina bar and revive prompts. One-time $14.99. Preview free; full Luau after purchase.",
    h1: "Co-op Escape & Asymmetrical Horror HUD",
    price: (getPaidTemplateBySlug("coop-horror-escape-hud")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/coop-horror-escape-hud.jpg",
    images: [localImg("/templates/coop-horror-escape-hud.jpg")],
    luauClientAsset: "",
    features: [
      "Objective tracker showing current goal text, completion count and remaining items",
      "Mechanism progress rings or bars that display multiple generators in parallel",
      "Stamina bar with adjustable drain and recovery rates and low-threshold color change",
      "Downed and revive prompts with a progress ring and rescuer distance hint",
      "Toggleable round timer with a preset style for countdown completion"
    ],
    luauPreview: "",
  },
  "forest-campfire-survival-hud": {
    slug: "forest-campfire-survival-hud",
    name: "Campfire Survival HUD",
    feature: "Fuel & Day-Night",
    description: "Survival HUD with a day-night clock, campfire fuel meter, warmth bar, wood counter and switchable night warnings. One-time $11.99 purchase: preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. The day-night cycle and lighting stay in your scripts.",
    metaTitle: "Campfire Survival & Day-Night Tracker HUD",
    metaDescription: "Survival HUD with day-night clock, campfire fuel meter, warmth bar, wood counter, night warnings. One-time $11.99. Preview free; full Luau after purchase.",
    h1: "Campfire Survival & Day-Night Tracker HUD",
    price: (getPaidTemplateBySlug("forest-campfire-survival-hud")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "cartoon",
    device: "desktop",
    previewImage: "/templates/forest-campfire-survival-hud.jpg",
    images: [localImg("/templates/forest-campfire-survival-hud.jpg")],
    luauClientAsset: "",
    features: [
      "Day-night clock with a ring progress display and separate day and night color schemes",
      "Campfire fuel meter showing current burn level and time until the fire goes out",
      "Warmth bar with threshold styling that rises near fire and drops away from it",
      "Compact wood and item counter slots pairing icons with numeric labels",
      "Switchable night warnings with darkened screen edges and a toggleable text prompt"
    ],
    luauPreview: "",
  },
  "sports-match-hud": {
    slug: "sports-match-hud",
    name: "Sports Match HUD",
    feature: "Score & Stamina",
    description: "Sports HUD pairing a team scoreboard with round timer, stamina bar, skill cooldown pips and a goal banner. One-time $11.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Scoring rules and match physics stay in your own code.",
    metaTitle: "Sports Match Scoreboard & Stamina HUD UI",
    metaDescription: "Match scoreboard with timer, stamina bar, cooldown pips and goal banner for Roblox sports games. One-time $11.99. Preview free; full Luau after purchase.",
    h1: "Sports Match Scoreboard & Stamina HUD UI",
    price: (getPaidTemplateBySlug("sports-match-hud")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "bright",
    device: "desktop",
    previewImage: "/templates/sports-match-hud.jpg",
    images: [localImg("/templates/sports-match-hud.jpg")],
    luauClientAsset: "",
    features: [
      "Two-team scoreboard with team names, scores, round count and draw styling",
      "Round timer with an overtime indicator and a hide toggle",
      "Stamina bar with adjustable burst drain and recharge rates",
      "Cooldown pip row for skills with radial progress indicators",
      "Center goal banner that slides in and switches to the scoring team's color"
    ],
    luauPreview: "",
  },
  "street-racing-telemetry-hud": {
    slug: "street-racing-telemetry-hud",
    name: "Racing Telemetry HUD",
    feature: "Speed & Drift",
    description: "Street racing telemetry HUD with speedometer, drift multiplier score, gear and boost meters, lap timer and position strip. One-time $7.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Vehicle physics and scoring stay in your code.",
    metaTitle: "Racing Telemetry & Drift Gauge HUD UI",
    metaDescription: "Racing HUD with speedometer, drift score, gear and boost meters, lap timer and position tracker. One-time $7.99. Preview free; full Luau after purchase.",
    h1: "Racing Telemetry & Drift Gauge HUD UI",
    price: (getPaidTemplateBySlug("street-racing-telemetry-hud")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/street-racing-telemetry-hud.jpg",
    images: [localImg("/templates/street-racing-telemetry-hud.jpg")],
    luauClientAsset: "",
    features: [
      "Speedometer with numeric readout and radial dial plus switchable speed units",
      "Drift score panel with combo multiplier and per-run score popups",
      "Gear and boost meters with shift flash and nitro level display",
      "Lap time panel showing current lap, best lap and time delta",
      "Position strip with live race rank and distance to the car ahead"
    ],
    luauPreview: "",
  },
  "anime-td-unit-hud": {
    slug: "anime-td-unit-hud",
    name: "Anime TD Unit HUD",
    feature: "Deploy & Upgrade",
    description: "Tower defense interface with a unit deploy bar, upgrade panel, range preview circle and wave counter. One-time $14.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Placement checks, currency and stats stay in your scripts.",
    metaTitle: "Anime TD Unit Placement & Upgrade HUD",
    metaDescription: "Tower defense HUD with unit deploy bar, upgrade tree panel, range preview and wave counter. One-time $14.99. Preview free; full Luau after purchase.",
    h1: "Anime TD Unit Placement & Upgrade HUD",
    price: (getPaidTemplateBySlug("anime-td-unit-hud")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "HUD",
    style: "clean",
    device: "desktop",
    previewImage: "/templates/anime-td-unit-hud.jpg",
    images: [localImg("/templates/anime-td-unit-hud.jpg")],
    luauClientAsset: "",
    features: [
      "Horizontal unit deploy bar with unit cards showing cost and cooldown state",
      "Upgrade panel with level and damage or range deltas plus a confirm button",
      "Range preview circle showing coverage and placement point while selected",
      "Wave counter with current wave, enemies remaining and next-wave countdown",
      "Sell and withdraw buttons with a confirmation step"
    ],
    luauPreview: "",
  },
  "tactical-radial-wheel": {
    slug: "tactical-radial-wheel",
    name: "Tactical Radial Wheel",
    feature: "Radial Slots",
    description: "Radial weapon and ability wheel with configurable slots, center ammo readout, cooldown arcs and gamepad or touch input. One-time $7.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Weapon equip and ability logic stay in your scripts.",
    metaTitle: "3D Tactical Radial Weapon & Ability Wheel",
    metaDescription: "Radial weapon and ability wheel with slot states, ammo count, cooldown arcs and gamepad support. One-time $7.99. Preview free; full Luau after purchase.",
    h1: "3D Tactical Radial Weapon & Ability Wheel",
    price: (getPaidTemplateBySlug("tactical-radial-wheel")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Menu",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/tactical-radial-wheel.jpg",
    images: [localImg("/templates/tactical-radial-wheel.jpg")],
    luauClientAsset: "",
    features: [
      "Radial ring of up to 8 slots with icon and empty-slot styles",
      "Ammo and charge numbers shown in the center of the selected slot",
      "Cooldown arcs with sector progress that block selection while recharging",
      "Gamepad and touch input with stick-direction selection and release-to-confirm",
      "Optional dimming and slowdown backdrop effect on open that can be turned off"
    ],
    luauPreview: "",
  },
  "avatar-glam-wardrobe-ui": {
    slug: "avatar-glam-wardrobe-ui",
    name: "Avatar Glam Wardrobe",
    feature: "Outfits & Emotes",
    description: "Dress-up wardrobe UI with category outfit slots, makeup swatches, an emote picker and saved looks. One-time $11.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Applying accessories and DataStore saving stay in your scripts.",
    metaTitle: "Avatar Glam, Makeup & Emote Wardrobe UI",
    metaDescription: "Dress-up wardrobe UI with outfit slots, makeup swatches, emote picker and saved looks for Roblox avatar games. One-time $11.99. Preview free.",
    h1: "Avatar Glam, Makeup & Emote Wardrobe UI",
    price: (getPaidTemplateBySlug("avatar-glam-wardrobe-ui")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Menu",
    style: "cartoon",
    device: "desktop",
    previewImage: "/templates/avatar-glam-wardrobe-ui.jpg",
    images: [localImg("/templates/avatar-glam-wardrobe-ui.jpg")],
    luauClientAsset: "",
    features: [
      "Outfit slots split into tabs for hats, hair color, tops and accessories",
      "Makeup swatch panel with a color grid and an opacity slider",
      "Emote picker with an animation list and preview playback hooks",
      "Saved looks you can name, save and delete",
      "Runway preview area with an embeddable rotating display spot"
    ],
    luauPreview: "",
  },
  "p2p-trading-escrow-ui": {
    slug: "p2p-trading-escrow-ui",
    name: "P2P Trading Escrow UI",
    feature: "Lock & Confirm",
    description: "Player-to-player trade window with two-column item lists, two-step locking, confirmation countdown and decline or timeout flows. One-time $11.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Item validation and transfer must run on your server.",
    metaTitle: "P2P Trading & Anti-Scam Escrow UI Kit",
    metaDescription: "Player-to-player trade window with two-way item lists, lock steps, confirmation countdown and decline flow. One-time $11.99. Preview free; full Luau.",
    h1: "P2P Trading & Anti-Scam Escrow UI Kit",
    price: (getPaidTemplateBySlug("p2p-trading-escrow-ui")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Shop",
    style: "dark",
    device: "desktop",
    previewImage: "/templates/p2p-trading-escrow-ui.jpg",
    images: [localImg("/templates/p2p-trading-escrow-ui.jpg")],
    luauClientAsset: "",
    features: [
      "Two-column item areas for your and the partner's offers with slots and rarity borders",
      "Two-step locking that enables confirmation only after both players lock",
      "Cancellable confirmation countdown to prevent accidental confirms",
      "Change reset that clears lock states whenever either side edits the offer",
      "Decline and timeout flows with clear reason messages"
    ],
    luauPreview: "",
  },
  "party-vote-round-ui": {
    slug: "party-vote-round-ui",
    name: "Party Vote Round UI",
    feature: "Map Vote & Rooms",
    description: "Party game lobby UI with player cards, live map vote bars, a round counter and a spectator panel. One-time $7.99 purchase; preview images, features and the first 25 lines of interface signatures are free, with full Luau after purchase. Room assignment and vote tallying stay in your scripts.",
    metaTitle: "Party Minigame Lobby, Map Vote & Spectate UI",
    metaDescription: "Party game lobby UI with player cards, map vote bars, round counter and spectator camera panel. One-time $7.99. Preview free; full Luau after purchase.",
    h1: "Party Minigame Lobby, Map Vote & Spectate UI",
    price: (getPaidTemplateBySlug("party-vote-round-ui")?.standardPriceCents ?? 0) / 100,
    priceCurrency: "USD",
    modifiedAt: "2026-12-26",
    category: "Menu",
    style: "cartoon",
    device: "desktop",
    previewImage: "/templates/party-vote-round-ui.jpg",
    images: [localImg("/templates/party-vote-round-ui.jpg")],
    luauClientAsset: "",
    features: [
      "Player cards showing avatar, ready status and a host badge",
      "Map voting option cards with live vote bars and an optional time limit",
      "Round counter for current and total rounds with transition banners",
      "Spectator panel with target switching and follow-camera buttons",
      "Room code display box with a copy button"
    ],
    luauPreview: "",
  },
};

export function getTemplatePriceLabel(tpl: TemplateRecord): string {
  if (tpl.price === 0) return "Free";
  return `$${tpl.price.toFixed(2)}`;
}

export const TEMPLATE_SLUGS = Object.keys(TEMPLATES);

export function getSimilarTemplates(slug: string, limit = 3): TemplateRecord[] {
  const current = TEMPLATES[slug];
  if (!current) return [];
  return Object.values(TEMPLATES)
    .filter((t) => t.slug !== slug && t.category === current.category)
    .slice(0, limit);
}
