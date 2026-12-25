/**
 * SOP-3L-02/03/04/06: 模板详情页深度内容数据
 *
 * 13 个模板（含 daily-rewards）的：
 * - howToUse: 300-500 字使用说明（去 AI 味，technical context）
 * - codeSteps: 3 步 Studio 接入代码（CodeBlock 用）
 * - faqs: 4-6 条 FAQ（FAQAccordion + FaqJsonLd 同源）
 * - internalLinks: 3 类内链（/editor + /blog + /compare，IA §6 锚文本）
 *
 * 英文文案经 english-marketing-calibrator 校准 + de-ai-review 去 AI 味。
 */

import type { FAQItem } from "@/lib/types";

export interface TemplateDetailData {
  slug: string;
  howToUse: string;
  codeSteps: { step: string; text: string }[];
  faqs: FAQItem[];
  internalLinks: { href: string; label: string }[];
  extraSections?: {
    heading: string;
    body: string;
    links?: { href: string; label: string }[];
  }[];
  whatsInsideLink?: { href: string; label: string };
  similarExtraLink?: { href: string; label: string };
}

const COMMON_CODE_STEPS = [
  { step: "Copy the Luau", text: "Open the template in the web editor and click Export. Choose LocalScript to copy the full client Luau to your clipboard." },
  { step: "Paste into StarterGui", text: "In Roblox Studio, right-click StarterGui in the Explorer, insert a LocalScript, and paste the copied Luau. Rename it to match the template." },
  { step: "Press Play to verify", text: "Click Play in Studio. The GUI should appear exactly as designed. Tweak any Size or Position values in the script if you want to adjust the layout." },
];

const COMMON_INTERNAL_LINKS = (slug: string) => [
  { href: `/editor?template=${slug}`, label: "Edit this template" },
  { href: "/compare/best-roblox-gui-makers", label: "Compare tools" },
  { href: "/guides/fix-gui-scaling", label: "Read the scaling guide" },
];

const PAID_DOWNLOAD_CODE_STEPS = [
  { step: "Download after purchase", text: "Complete the one-time purchase and download the template ZIP from this page after checkout, then extract the Luau and README files locally." },
  { step: "Place scripts in Studio", text: "In Roblox Studio, follow README.txt to put the client LocalScript in StarterGui or StarterPlayerScripts and any included server script in ServerScriptService." },
  { step: "Press Play in Studio", text: "Press Play in Studio to confirm the GUI appears from PlayerGui and test its buttons and exposed callbacks before connecting your server logic." },
];

export const TEMPLATE_DETAILS: Record<string, TemplateDetailData> = {
  "job-horror-shift-monitor": {
    slug: "job-horror-shift-monitor",
    howToUse:
      "The Job Shift Monitor template gives job horror games a readable shift HUD without taking over your game rules. After purchase, download the ZIP and place the client Luau in StarterGui or StarterPlayerScripts as directed by its header. The checklist tracks completed and skipped tasks locally, while the anomaly button handles hold-to-confirm input, cooldown timing and undo feedback. Connect the exposed flag callback to your own RemoteEvent or server validator so the server decides whether an anomaly actually occurred. The shift clock moves through clock-in, active shift and clock-out states, and the grade panel applies the rank value your results script supplies. Use the compact sidebar setting for narrower mobile screens and test both long task labels and repeated flag attempts in Studio.",
    codeSteps: [
      { step: "Buy and download the ZIP", text: "Complete the one-time purchase, click Download ZIP on this page, and extract the Luau and README files locally." },
      { step: "Add the scripts in Studio", text: "Follow README.txt to place the client script in StarterGui and any server script in ServerScriptService, then check the RemoteEvent names." },
      { step: "Connect rules and press Play", text: "Wire anomaly results, task progress and shift grade values to your own server scripts, then press Play to verify state changes." },
    ],
    faqs: [
      { question: "What does the shift monitor template give me?", answer: "A task checklist, an anomaly flag button, a shift clock, a grade panel and a collapsible sidebar layout as editable Luau." },
      { question: "Does it decide whether an anomaly is real?", answer: "No. The template records the player's flag and shows the result you pass in; anomaly spawning and scoring stay in your own scripts." },
      { question: "Can I see the code before paying?", answer: "Preview images, the feature list and the first 25 lines of the interface signatures are free; the full script is unlocked by the one-time $7.99 purchase." },
      { question: "Is it free with a Pro plan?", answer: "No. Pro subscribers receive a 30% discount; paid templates are not included." },
    ],
    internalLinks: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-menu-script-tutorial", label: "roblox menu script tutorial" },
      { href: "/editor", label: "open the free editor" },
    ],
  },
  "rpg-inventory": {
    slug: "rpg-inventory",
    howToUse:
      "The RPG Inventory template drops into any game that needs item management. Paste the client Luau into a LocalScript under StarterGui and the inventory panel appears on screen, toggled by the Tab key. The layout uses a slot-based grid with UIGridLayout, so adding or removing item slots is a matter of changing the cell count. Each slot supports drag-and-drop via UIDragDetector, and item rarity is shown by a colored UIStroke border. To wire it to your game, replace the placeholder item table with your own item data and fire a RemoteEvent to the server when the player equips or drops an item. The server Luau stub shows how to validate equip requests and persist the inventory with DataStore. Test on mobile by switching to the phone preview in the editor - the slots reflow to fit the narrower screen because the layout uses Scale-based sizing.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the RPG Inventory template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it include drag-and-drop?", answer: "Yes. Item slots use UIDragDetector so players can drag items between slots. The drag logic is in the client Luau and updates the inventory state locally before syncing to the server." },
      { question: "Can I use it on mobile?", answer: "Yes. The layout uses Scale-based sizing with UIGridLayout, so slots reflow to fit phone screens. Test it in the editor's mobile preview before exporting." },
      { question: "Does it persist inventory across sessions?", answer: "The server Luau stub includes a DataStore pattern for saving and loading inventory. Replace the stub with your own item IDs and call the save function when the player leaves or equips an item." },
      { question: "Can I sell the game I build with this template?", answer: "Yes. Anything you build with Roblox GUI Maker is yours to use in commercial Roblox games, including ones that earn Robux." },
    ],
    internalLinks: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-inventory-gui-tutorial", label: "roblox inventory GUI tutorial" },
      { href: "/", label: "Roblox GUI maker" },
      { href: "/templates/fps-hud", label: "FPS HUD template" },
    ],
  },
  "main-menu": {
    slug: "main-menu",
    howToUse:
      "The Main Menu template is the entry point for any Roblox game. Paste the client Luau into StarterGui and the menu appears with Play, Settings, and Store buttons. The layout uses a centered Frame with UIListLayout, so buttons stack vertically and stay aligned on any screen size. A subtle UIGradient runs across the background for depth. The Play button fires a RemoteEvent to the server to start the match - wire this to your own match-start logic. The Settings and Store buttons open their respective panels, which you can build out or link to your existing UI. The menu uses Scale-based sizing, so it looks right on phone, tablet, and desktop without manual adjustment. To customize, open the template in the editor, recolor the buttons to match your game's theme, and re-export the Luau.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Main Menu template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it work on mobile?", answer: "Yes. The menu uses Scale-based sizing with UIListLayout, so buttons stack and stay tappable on phone screens. The editor's mobile preview shows the layout before you export." },
      { question: "How do I wire the Play button to my game?", answer: "The Play button fires a RemoteEvent called StartMatch. On the server, listen for that event and run your match-start logic. The template includes a commented stub showing where to add your code." },
      { question: "Can I change the button colors?", answer: "Yes. Open the template in the editor, select each button, and change the BackgroundColor3 in the properties panel. Re-export the Luau and the new colors are baked in." },
      { question: "Does it include settings and store panels?", answer: "The menu has buttons for Settings and Store that fire their own RemoteEvents. The panels themselves are not included - wire them to your existing settings and shop UI." },
    ],
    internalLinks: [],
    whatsInsideLink: { href: "/templates", label: "Roblox GUI templates" },
    similarExtraLink: { href: "/templates/settings", label: "Roblox settings menu template" },
    extraSections: [
      {
        heading: "Wiring the Play button to your match-start logic",
        body: "The Play button fires a RemoteEvent to the server instead of teleporting the player from the client. In the bundled server stub, the RemoteEvent lives under Remotes and is named SpawnPlayer, so open that script first to see where spawn positions are chosen. Replace or extend that handler with your own queue, round, or arena logic. Keeping match assignment on the server means exploiters cannot fire a client event and drop themselves into a live round. Settings and Store buttons follow the same pattern and can call your existing panels.",
        links: [{ href: "/blog/roblox-menu-script-tutorial", label: "roblox menu script tutorial" }],
      },
      {
        heading: "Button colors, fonts and the gradient background",
        body: "Open the template in the web editor to recolor the Play, Settings, and Store buttons before exporting. Selecting a TextButton lets you edit its BackgroundColor3 and text styling directly, and the UIGradient on the background Frame can be retuned to match your game's palette. The exported client Luau builds these instances in code, so any color or font change you make in the editor is written into the exported properties. After exporting, paste the LocalScript into StarterGui and press Play in Studio to check button contrast.",
      },
      {
        heading: "Main menu layout on phones and tablets",
        body: "The buttons sit inside a centered Frame arranged by a vertical UIListLayout, which keeps spacing and alignment consistent when button labels change length. Sizes and positions use Scale rather than fixed pixels, so the menu card keeps its proportions on narrow phone screens, tablets, and wide desktop monitors. On touch devices, leave enough vertical padding between rows so players do not hit Store when aiming for Play. Use the mobile preview in the editor to check the stack at phone width, then verify again in Studio's device emulator.",
      },
    ],
  },
  "pet-shop": {
    slug: "pet-shop",
    howToUse:
      "The Pet Shop template is built for pet collection games and simulators. Paste the client Luau into StarterGui and a shop panel appears with six pet cards, each showing a pet icon, rarity badge, and Buy button. The layout uses UIGridLayout so cards arrange in a clean grid that reflows on mobile. Clicking Buy fires a RemoteEvent to the server, which validates the purchase and grants the pet - the server Luau stub shows the validation pattern with MarketplaceService or your own currency system. The coin balance header updates in real time when the player buys. To customize, replace the placeholder pet data with your own pet IDs, icons, and prices. The rarity colors are driven by a lookup table, so adding a new rarity tier is one line. Test the purchase flow in Studio by firing the RemoteEvent manually and confirming the server responds correctly.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Pet Shop template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it include server-side purchase validation?", answer: "Yes. The server Luau stub shows how to validate a purchase request, check the player's currency balance, and grant the pet. Replace the stub with your own currency and pet-grant logic." },
      { question: "Can I add more pet cards?", answer: "Yes. The grid uses UIGridLayout, so adding cards is a matter of inserting more pet data entries. The layout reflows automatically to fit the new cards." },
      { question: "Does it work on mobile?", answer: "Yes. The grid reflows to a single column on phone screens, and the Buy buttons are sized for touch. Test in the editor's mobile preview before exporting." },
      { question: "Can I sell the game I build with this template?", answer: "Yes. This free template can be used in commercial Roblox games that earn Robux, but you may not resell or redistribute the template itself." },
    ],
    internalLinks: COMMON_INTERNAL_LINKS("pet-shop"),
  },
  "shop-ui": {
    slug: "shop-ui",
    howToUse:
      "The Shop UI template is a general-purpose shop for Gamepasses and Developer Products. Paste the client Luau into StarterGui and a shop panel appears with category tabs (Gear, Power-ups, Skins) and an item grid. Each item card has a Buy button that calls MarketplaceService:PromptProductPurchase or PromptGamepassPurchase, depending on the item type. The server Luau stub shows how to handle purchase receipts and grant the item. The layout uses UIGridLayout with Scale-based sizing, so it works on mobile and desktop. To customize, replace the placeholder item data with your own product IDs and icons. The category tabs filter the grid by item type - add or remove tabs by editing the tab list in the client Luau. Test the purchase flow in Studio by clicking Buy and confirming the Roblox purchase prompt appears.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Shop UI template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it support Gamepasses and Developer Products?", answer: "Yes. The template handles both. Each item card specifies whether it is a Gamepass or Developer Product, and the Buy button calls the correct MarketplaceService method." },
      { question: "Can I add my own categories?", answer: "Yes. The category tabs are driven by a list in the client Luau. Add a new category name and assign items to it in the item data, and the tab appears automatically." },
      { question: "Does it work on mobile?", answer: "Yes. The grid uses Scale-based sizing and reflows on phone screens. The Buy buttons are sized for touch targets." },
      { question: "Do I need to write server code?", answer: "The template includes a server Luau stub for handling purchase receipts. You need to fill in the logic for granting the purchased item, but the receipt-handling pattern is provided." },
    ],
    internalLinks: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-shop-gui-tutorial", label: "roblox shop GUI tutorial" },
      { href: "/use-cases/tycoon-ui", label: "tycoon UI examples" },
      { href: "/", label: "Roblox GUI maker" },
    ],
  },
  "leaderboard": {
    slug: "leaderboard",
    howToUse:
      "The Global Leaderboard template shows the top 10 players by score, auto-refreshing every minute. Paste the server Luau into ServerScriptService and the client Luau into StarterGui. The server uses OrderedDataStore to rank players and pushes the top 10 to all clients via a RemoteEvent. The client renders the rows with player name, avatar placeholder, and score. The layout uses UIListLayout so rows stack cleanly and scroll on mobile. To customize, replace the score key with your own stat (coins, wins, level). The auto-refresh interval is configurable in the server Luau. Note that OrderedDataStore has rate limits - the default 60-second refresh avoids throttling. Test in Studio by adding fake entries to the OrderedDataStore and confirming they appear in the correct order.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Leaderboard template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it use OrderedDataStore?", answer: "Yes. The server Luau uses OrderedDataStore to rank players by score. Replace the score key with your own stat (coins, wins, level) and the leaderboard updates automatically." },
      { question: "How often does it refresh?", answer: "Every 60 seconds by default. You can change the interval in the server Luau, but keep it above 30 seconds to avoid OrderedDataStore rate limits." },
      { question: "Does it show player avatars?", answer: "The template includes avatar placeholder frames. To show real avatars, fetch the player's thumbnail via Players:GetUserThumbnailAsync and set it on the ImageLabel." },
      { question: "Can I show more than 10 players?", answer: "Yes. Change the row count in the client Luau and the server's top-N fetch. The layout uses UIListLayout so additional rows stack and scroll automatically." },
    ],
    internalLinks: [
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-leaderboard-gui", label: "roblox leaderboard GUI tutorial" },
      { href: "/", label: "Roblox GUI maker" },
      { href: "/blog/top-10-free-roblox-gui-templates", label: "free Roblox GUI templates roundup" },
    ],
  },
  "health-bar": {
    slug: "health-bar",
    howToUse:
      "The Health Bar template tracks a Humanoid's health with a tweened fill animation. Paste the client Luau into StarterGui and the bar appears, bound to the local player's Humanoid. When health changes, the fill animates to the new ratio using TweenService, and a damage flash plays when the player takes a hit. Below 25% health, the bar pulses red to signal danger. The layout uses Scale-based sizing anchored to the bottom of the screen, so it stays in the same relative position on any device. To customize, change the fill color in the properties panel and re-export. The bar binds to Humanoid.HealthChanged, so it works with any damage system. Test in Studio by setting the Humanoid's health in the command bar and confirming the bar animates correctly.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Health Bar template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it animate when health changes?", answer: "Yes. The fill uses TweenService to animate to the new health ratio. The animation takes 0.2 seconds, so damage feels responsive without snapping." },
      { question: "Does it show low-health warning?", answer: "Yes. Below 25% health, the bar pulses red using a TweenService loop. The pulse stops when health goes back above the threshold." },
      { question: "Can I bind it to a different Humanoid?", answer: "Yes. The client Luau binds to the local player's Humanoid by default. To track an NPC or enemy, change the Humanoid reference in the HealthChanged connection." },
      { question: "Does it work on mobile?", answer: "Yes. The bar uses Scale-based sizing anchored to the bottom of the screen, so it stays in the correct position on any device." },
    ],
    internalLinks: [],
    whatsInsideLink: { href: "/templates", label: "Roblox GUI templates" },
    extraSections: [
      {
        heading: "Hooking the bar to Humanoid.HealthChanged",
        body: "The client Luau waits for the player's character and finds its Humanoid, then connects to Humanoid.HealthChanged. Each event passes the new health value, and the bar divides it by MaxHealth to compute the fill ratio from 0 to 1. A second connection watches the MaxHealth property, so raising or lowering max health updates the ratio without needing a heal event. To track an NPC boss bar instead, point ConnectHumanoid at that NPC's Humanoid and disconnect the previous health connection before switching targets.",
        links: [{ href: "/blog/roblox-hud-gui-tutorial", label: "Roblox HUD GUI tutorial" }],
      },
      {
        heading: "Damage flash and low-health pulse without extra scripts",
        body: "The script compares each incoming health value with the last recorded value to tell damage from healing. A drop triggers the damage flash tween and eases the fill toward its new width over 0.2 seconds with Quad easing, while a heal triggers the separate heal flash instead. When health falls below the LOW_HEALTH_THRESHOLD constant of 0.25, a Sine tween pulses the bar repeatedly to warn the player. As soon as health climbs back above that 25 percent line, the loop stops and the normal fill state returns.",
      },
      {
        heading: "Scaling the bar for phone screens",
        body: "The bar sits near the bottom edge of the screen and uses Scale-based Size and Position values, so it keeps its relative width and offset whether the player is on a narrow phone or a wide monitor. Only the inner fill width is driven dynamically, using UDim2.new(ratio, 0, 1, 0), which stretches or shrinks the colored segment inside the fixed background frame without breaking the border radius. Before exporting, switch to the phone preview in the editor to confirm the bar does not cover your thumb buttons or jump UI.",
      },
    ],
  },
  settings: {
    slug: "settings",
    howToUse:
      "The Settings Menu template gives players control over volume and display preferences. Paste the client Luau into StarterGui and a settings panel appears with sliders and toggles arranged in a UIListLayout. The master slider updates SoundService.Volume immediately, while music, SFX, and voice sliders update their SoundGroup when that group exists. The Fullscreen row stores a preference, but the template has no Fullscreen branch in ApplySetting, so connect it to your own display logic before using it. The layout uses Scale-based sizing, so the panel fits any screen. To customize, add your own settings rows by inserting new frames into the UIListLayout. The server Luau stub shows the DataStore save and load pattern. Test in Studio by dragging the sliders and confirming the audio changes.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Settings Menu template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it save settings across sessions?", answer: "Yes. The server Luau stub shows a DataStore pattern for saving and loading settings. Call the save function when the player leaves, and load on join." },
      { question: "Can I add my own settings rows?", answer: "Yes. The rows use UIListLayout, so adding a new setting is a matter of inserting a new Frame with a slider or toggle. The pattern is shown in the existing rows." },
      { question: "Do the volume sliders work immediately?", answer: "Yes. The sliders bind to SoundService, so dragging them changes the volume in real time. No server round-trip is needed." },
      { question: "Does it work on mobile?", answer: "Yes. The panel uses Scale-based sizing and the sliders are sized for touch. Test in the editor's mobile preview before exporting." },
    ],
    internalLinks: [],
    whatsInsideLink: { href: "/templates", label: "Roblox GUI templates" },
    extraSections: [
      {
        heading: "Volume sliders and display controls that actually bind",
        body: "The master slider updates SoundService.Volume on the client, so the change applies as the handle moves. Music, SFX, and voice sliders update their corresponding SoundGroup only when that group exists, which keeps missing audio groups from causing errors. The Fullscreen row stores a preference, but ApplySetting has no Fullscreen branch; connect that value to your own display logic before presenting it as a working switch. Graphics quality does apply through SavedQualityLevel. All rows sit inside a single UIListLayout, which keeps labels and controls aligned when you insert another row.",
      },
      {
        heading: "Where this settings panel hooks into your menu script",
        body: "Keep the settings panel in StarterGui as its own ScreenGui or Frame and toggle its Visible property from a menu button or a hotkey such as M or Escape in a LocalScript. Because slider changes apply locally through SoundService, opening and closing the panel never blocks on the server. Only persistence needs a round trip: fire a RemoteEvent when the player changes a value or closes the panel, and let the server store a plain table of volume and toggle values. Pair this panel with your main menu Play button flow so players can adjust audio before joining a match.",
        links: [{ href: "/blog/roblox-menu-script-tutorial", label: "Roblox menu script tutorial" }],
      },
      {
        heading: "Saving settings across sessions with DataStore",
        body: "The server Luau stub includes a DataStore pattern for loading a player's saved options when they join and writing them back when they leave. On first join, fall back to default volume and toggle values so GetAsync returning nil does not produce a nil index. Keep applying audio changes locally for instant feedback, and treat the server copy as the saved snapshot. If you add new rows later, merge loaded tables onto your default table so older saves automatically pick up new settings keys.",
      },
      {
        heading: "Mobile and fullscreen scaling",
        body: "The panel uses Scale-based sizing so it keeps its proportions on narrow phones, tablets, and desktop monitors, and UIListLayout stacks the rows inside that frame. Slider hit areas need to be large enough for a thumb drag on touch screens, so test dragging with a finger rather than only a mouse cursor. The template stores the Fullscreen preference but does not apply it, so label that row as a custom integration point until you add your own handler.",
        links: [{ href: "/guides/fix-gui-scaling", label: "fix Roblox GUI scaling" }],
      },
    ],
  },
  "loading-screen": {
    slug: "loading-screen",
    howToUse:
      "The Loading Screen template shows a progress bar and rotating gameplay tips while the game loads. Paste the client Luau into StarterGui and the loading screen appears on join, fading out when loading completes. The progress bar fills based on ContentProvider:PreloadAsync, so it reflects real asset loading. The tips rotate every 4 seconds using a simple loop. The layout uses Scale-based sizing with a full-screen Frame, so it covers any device. To customize, replace the placeholder tips with your own gameplay hints. The fade-out uses TweenService on the Frame's Transparency. To wire it to your game, call the loading screen's hide function when your game is ready. Test in Studio by preloading a few large assets and confirming the progress bar fills.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Loading Screen template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does the progress bar reflect real loading?", answer: "Yes. The bar fills based on ContentProvider:PreloadAsync, so it tracks actual asset loading. Pass your asset list to the preload function and the bar updates." },
      { question: "Can I add my own gameplay tips?", answer: "Yes. The tips are stored in a table in the client Luau. Replace the placeholder strings with your own hints and they rotate automatically." },
      { question: "Does it fade out when done?", answer: "Yes. The loading screen uses TweenService to fade the Frame's Transparency to 1, then hides it. Call the hide function when your game is ready to start." },
      { question: "Does it work on mobile?", answer: "Yes. The loading screen is a full-screen Frame with Scale-based sizing, so it covers any device completely." },
    ],
    internalLinks: [],
    whatsInsideLink: { href: "/templates", label: "Roblox GUI templates" },
    extraSections: [
      {
        heading: "Wiring the progress bar to ContentProvider",
        body: "The progress bar is driven by ContentProvider:PreloadAsync rather than a fake timer. Pass the asset IDs your game needs into the preload list, such as texture, mesh, or sound IDs used in your spawn area. As PreloadAsync reports each asset's load status through its callback, update the Fill frame's Size with UDim2.new(progress, 0, 1, 0) and refresh the percent label in the same step. Keeping both updates inside one helper function prevents the bar width and the percentage text from drifting apart during fast loads.",
      },
      {
        heading: "Loading screen design details that keep players in the game",
        body: "A loading overlay needs a high DisplayOrder or top ZIndex so lobby HUD elements do not draw on top of it during asset streaming. The full-screen background Frame uses a dark base with a UIGradient for depth, while the bar and tip label stay high contrast. Gameplay tips rotate on a 4-second TIP_ROTATION_INTERVAL with a short TweenService fade, giving returning players something to read on slower connections without flashing text every frame.",
        links: [{ href: "/blog/how-to-create-roblox-gui", label: "how to create a Roblox GUI" }],
      },
      {
        heading: "Saying what is loading: tips, percentages and status text",
        body: "Players trust a loading screen more when it states concrete progress. The percent text label formats the current ratio as a whole-number percentage next to the bar, and the tips list lives in a plain Luau table near the top of the client script. Replace those placeholder strings with short hints about your controls or objectives, keeping each tip brief enough to fit on two lines at phone width. If your game loads in stages, update a small status label with stage names such as loading map chunks before starting the fade-out tween.",
      },
      {
        heading: "Covering every screen size on join",
        body: "The overlay is a full-screen Frame sized with Scale (1, 1) so it stretches across phones, tablets, and desktop monitors without leaving exposed edges around the corners. The bar container and tip label use relative positions inside that frame, keeping them centered as aspect ratios change from tall phone screens to ultrawide displays. Test the join sequence in Studio with the device emulator set to a small phone and again on 16:9 desktop, and check that the fade-out tween leaves the background fully transparent before hiding the frame.",
        links: [{ href: "/guides/fix-gui-scaling", label: "Roblox GUI scaling guide" }],
      },
    ],
  },
  "fps-hud": {
    slug: "fps-hud",
    howToUse:
      "The FPS HUD template shows ammo, health, crosshair, and a kill feed for first-person shooters. Paste the client Luau into StarterGui and the HUD appears, with health bottom-left, ammo bottom-right, and the crosshair centered. The ammo counter updates when the player fires or reloads, and turns red below 25% magazine. The health bar tweens to the new ratio on damage. The crosshair is a small Frame anchored to the screen center. The kill feed is a UIListLayout that fades entries out after 4 seconds. The layout uses Scale-based sizing, so it works on 16:9 and ultrawide. To customize, change the crosshair color and size in the properties panel. Wire the ammo and health updates to your weapon and damage systems. Test in Studio by firing the update events manually and confirming the HUD responds.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the FPS HUD template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it include a kill feed?", answer: "Yes. The kill feed is a UIListLayout that shows the last 5 kills. Each entry fades out after 4 seconds. Feed it kill data via a RemoteEvent and the entries appear automatically." },
      { question: "Does it show a crosshair?", answer: "Yes. The crosshair is a small Frame anchored to the exact screen center. You can change its color, size, and style (four lines or a single cross) in the editor." },
      { question: "Does it work on ultrawide?", answer: "Yes. The HUD uses Scale-based sizing, so it stays in the correct position on 16:9, 21:9, and 4:3 aspect ratios." },
      { question: "Can I sell the game I build with this template?", answer: "Yes. This free template can be used in commercial Roblox games that earn Robux, but you may not resell or redistribute the template itself." },
    ],
    internalLinks: [
      { href: "/use-cases/fps-game-ui", label: "FPS game UI examples" },
      { href: "/templates", label: "Roblox GUI templates" },
      { href: "/blog/roblox-hud-gui-tutorial", label: "free Roblox HUD tutorial" },
      { href: "/", label: "Roblox GUI maker" },
    ],
  },
  "simulator-hud": {
    slug: "simulator-hud",
    howToUse:
      "The Simulator HUD template shows click counters, rebirth badges, a pet counter, and currency for simulator games. Paste the client Luau into StarterGui and the HUD appears, with the click counter, rebirth badge, and a compact pet counter stacked in the top-right stats column. Each tap fires a RemoteEvent and immediately plays button feedback and floating text; the counter text itself updates when the server sends UpdateClicks, so the displayed total stays authoritative. The rebirth badge shows the current tier and pulses when the player can afford the next rebirth. The layout uses Scale-based sizing, so it works on phone and desktop. To customize, change the counter colors or replace the pet count with your own icon layout. Wire the click and rebirth events to your own server logic and test rapid tapping in Studio.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Simulator HUD template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does the click counter update instantly?", answer: "Button feedback and floating text respond immediately. The counter text updates when the server sends UpdateClicks, keeping the displayed total authoritative." },
      { question: "Does it show a rebirth badge?", answer: "Yes. The rebirth badge shows the current tier and pulses when the player can afford the next rebirth. Wire it to your rebirth cost and currency logic." },
      { question: "Can I show equipped pets?", answer: "The template includes a pet counter driven by UpdatePets rather than an icon grid. You can replace that label with your own equipped-pet layout if needed." },
      { question: "Does it work on mobile?", answer: "Yes. The HUD uses Scale-based sizing and the click button is sized for touch. Test in the editor's mobile preview before exporting." },
    ],
    internalLinks: [],
    whatsInsideLink: { href: "/templates", label: "Roblox GUI templates" },
    extraSections: [
      {
        heading: "What a simulator HUD needs on screen at once",
        body: "Simulator players watch four pieces of state constantly: clicks, currency, rebirth progress, and equipped pets. This HUD stacks the click counter, rebirth badge, and a compact pet counter in the top-right stats column so the center of the screen stays clear for gameplay. Keeping those zones fixed builds muscle memory, which matters when a player is tapping hundreds of times per minute and only glancing at numbers. Leave breathing room around the edges for phone notches and keep font contrast high against bright maps.",
      },
      {
        heading: "Why click feedback must feel instant before the server answers",
        body: "A network round trip should not make a tap feel unresponsive. The template fires a RemoteEvent and immediately plays the button animation and floating reward text, giving the player clear feedback while the request is in flight. The counter text changes only when the server sends UpdateClicks, so the authoritative total cannot drift merely because a player taps quickly. If you want optimistic numbers in your own game, reconcile them with the next server update rather than treating the local count as final.",
        links: [{ href: "/use-cases/simulator-hud", label: "simulator HUD design guide" }],
      },
      {
        heading: "Rebirth badge and pet counter layout",
        body: "The rebirth badge shows the player's current tier and plays a pulse when your rebirth logic marks the next tier as affordable. Wire that pulse trigger to your real currency cost check on the server or a replicated attribute rather than a local guess. The pet counter is a compact Frame with a PetsValue label updated by UpdatePets, not a scrolling icon grid. Keep it readable on phones, or replace it with your own horizontal icon list if your game needs equipped-pet portraits.",
        links: [{ href: "/blog/roblox-shop-gui-tutorial", label: "Roblox shop GUI tutorial" }],
      },
      {
        heading: "Customizing the template in the browser editor",
        body: "Open the template in the editor to change counter colors, resize the click target, or adjust the pet slot layout visually before touching code. Once the layout matches your game, export the Luau and paste the client LocalScript into StarterGui. On the server side, connect the click and rebirth RemoteEvents to your own currency and multiplier modules, and verify the DataStore save path if you persist clicks. Run a mobile preview check for rapid tapping to make sure labels do not shift position as digit counts grow from three to six figures.",
      },
    ],
  },
  "dialogue-system": {
    slug: "dialogue-system",
    howToUse:
      "The Dialogue System template shows NPC dialogue with typewriter text, speaker portrait, and branching choices. Paste the client Luau into StarterGui and a dialogue box appears at the bottom of the screen. The text appears one character at a time using a RunService loop, and players can click to skip the typewriter and reveal the full line. When the line finishes, branching choice buttons appear below the dialogue box. The layout uses Scale-based sizing, so the dialogue box fits any screen. To customize, replace the placeholder dialogue tree with your own lines and choices. The typewriter speed is configurable. Wire the choice clicks to your quest or story logic. Test in Studio by advancing through the dialogue and confirming the choices appear at the right time.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Dialogue System template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it include a typewriter effect?", answer: "Yes. The text appears one character at a time using a RunService loop. Players can click to skip the typewriter and reveal the full line instantly." },
      { question: "Can I add branching choices?", answer: "Yes. The choices are driven by a dialogue tree table. Each line can have one or more choices, and each choice links to the next line or a quest event." },
      { question: "Does it show a speaker portrait?", answer: "Yes. The dialogue box includes an ImageLabel for the speaker portrait. Set the image to the NPC's portrait and it appears on the left of the dialogue box." },
      { question: "Can I sell the game I build with this template?", answer: "Yes. This free template can be used in commercial Roblox games that earn Robux, but you may not resell or redistribute the template itself." },
    ],
    internalLinks: COMMON_INTERNAL_LINKS("dialogue-system"),
  },
  "obby-start-screen": {
    slug: "obby-start-screen",
    howToUse:
      "The Obby Start Screen template is the entry point for obstacle course games. Paste the client Luau into StarterGui and a start screen appears with a big Play button, rules panel, and shop link. The Play button fires a RemoteEvent to the server to teleport the player to the first stage. The layout uses Scale-based sizing with large, tappable buttons sized for mobile. The title uses a rounded font for a kid-friendly feel. To customize, change the title text and button colors. Wire the Play button to your stage-teleport logic. The best-time display shows the player's fastest clear time for the current stage, pulled from a DataStore. Test in Studio by clicking Play and confirming the teleport fires.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Obby Start Screen template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it show best time?", answer: "Yes. The best-time display pulls the player's fastest clear time from a DataStore. Replace the stub with your own time-saving logic." },
      { question: "Are the buttons big enough for kids?", answer: "Yes. The Play button is at least 200x80 logical pixels, sized for imprecise taps. The layout uses Scale-based sizing so it stays proportional on any device." },
      { question: "Can I add a shop link?", answer: "Yes. The shop button fires a RemoteEvent. Wire it to your shop UI or a Gamepass purchase prompt." },
      { question: "Does it work on mobile?", answer: "Yes. The start screen is mobile-first, with large buttons and Scale-based sizing. Test in the editor's mobile preview before exporting." },
    ],
    internalLinks: COMMON_INTERNAL_LINKS("obby-start-screen"),
  },
  "daily-rewards": {
    slug: "daily-rewards",
    howToUse:
      "The Daily Rewards template gives players a reason to come back every day. Paste the server Luau into ServerScriptService and the client Luau into StarterGui. The server tracks each player's login streak and last claim time in a DataStore, and the client shows a claim button that enables every 24 hours. When the player claims, the server grants a reward based on the streak day (day 7 gives a bonus), plays a tweened reveal animation on the client, and disables the button until the next reset. The layout uses Scale-based sizing, so the rewards panel fits any screen. To customize, replace the reward table with your own currency or item rewards. The reset interval is configurable. Test in Studio by firing the claim event and confirming the streak increments and the button disables.",
    codeSteps: COMMON_CODE_STEPS,
    faqs: [
      { question: "Is the Daily Rewards template free?", answer: "Yes. This template is free to open, edit, and export as Luau." },
      { question: "Does it track login streaks?", answer: "Yes. The server Luau tracks each player's streak in a DataStore. If the player claims two days in a row, the streak increments. If they miss a day, the streak resets to 1." },
      { question: "Does it persist across sessions?", answer: "Yes. The streak, last claim time, and claimed state are saved in a DataStore. The server loads the state on join and pushes it to the client." },
      { question: "Can I change the rewards?", answer: "Yes. The reward table is at the top of the server Luau. Replace the placeholder values with your own currency amounts or item IDs." },
      { question: "Does it work on mobile?", answer: "Yes. The rewards panel uses Scale-based sizing, so it fits any screen. The claim button is sized for touch." },
    ],
    internalLinks: [],
    whatsInsideLink: { href: "/templates", label: "Roblox GUI templates" },
    extraSections: [
      {
        heading: "A claim button that resets every 24 hours",
        body: "The server script stores a RESET_INTERVAL of 24 * 60 * 60 seconds and compares each claim request against the player's last recorded claim timestamp. Granting or rejecting the claim on the server prevents a player from re-firing the client button to claim twice in one window. When a claim succeeds, the server returns the updated state to the client, which plays the reveal tween and disables the claim button until the next window opens. On join, send the saved state to the client so a relog does not show a fresh claim button to someone who already claimed.",
      },
      {
        heading: "Streak multipliers and where they live in the script",
        body: "Rewards are indexed by streak day through REWARD_TABLE at the top of the server Luau, with entry [7] set to 500 as the day-7 bonus. When a player claims, the script checks whether the gap since the last claim is within the allowed window: a consecutive claim increments state.streak, while a missed day resets the streak to 1. The payout index cycles with ((state.streak - 1) % 7) + 1, so day 8 loops back to the day-1 reward after the day-7 bonus rather than indexing past the end of the table.",
        links: [{ href: "/blog/roblox-menu-script-tutorial", label: "roblox menu script tutorial" }],
      },
      {
        heading: "Saving claimed state with DataStore",
        body: "The server stores each player's streak count, last claim time, and claimed state in a DataStore, loading the record when the player joins and pushing it to the client HUD. Wrap the DataStore read in pcall or handle a nil result so a new player starts from a clean zero-streak default instead of an error. Because the streak check runs on the server against saved timestamps, changing the local device clock cannot force a fresh daily claim.",
      },
      {
        heading: "Daily rewards pacing for simulators and tycoons",
        body: "Swap the placeholder values in REWARD_TABLE for the currency or item grants your economy already uses. In a simulator, make early days cover a few minutes of clicking and save a larger jump for the day-7 slot so reaching 500 feels earned. In a tycoon, tie the numbers to your upgrade cost curve rather than flat inflation. Keep the 7-slot cycle intact unless you also adjust the modulo math, and check the panel in the mobile preview so longer item names fit inside each reward card.",
        links: [{ href: "/blog/roblox-shop-gui-tutorial", label: "roblox shop GUI tutorial" }],
      },
    ],
  },
  "steal-egg-raid-kit": {
    slug: "steal-egg-raid-kit",
    howToUse: "The Steal an Egg Raid Kit supplies the interface layer for a steal-an-egg game: base shield meter, fuse timer, basket counter and theft alerts. After the one-time purchase, download the ZIP and extract the Luau files. Put client.luau as a LocalScript in StarterPlayerScripts or StarterGui; it builds ScreenGui StealEggRaidKit under PlayerGui with ResetOnSpawn=false and CoreUISafeInsets, so check notch and top-bar spacing on devices. Near the top, edit SHIELD_THRESHOLDS (warning 0.45, critical 0.2), BASKET_CAPACITY (12), PROXIMITY_DISTANCE (28 studs) and THEFT_FLASH_DURATION (1.6s). Bridge the child BindableEvent StealEggRaidKitLocalEvent, which emits FuseRequested on button Activated, to your own RemoteEvent wrapper; never treat the click as a completed fuse. Push authoritative updates through child BindableEvent StealEggRaidKitCommand: Fire SetShield with current and maximum, SetFuseState with stage, remaining and total seconds, and SetBasket with count and optional capacity so only positive deltas pop up. TriggerTheftAlert accepts a Vector3 direction or north, south, east, west strings, and SetLandmarks drives the distance labels. Avoid leaving SetShieldCharging enabled in production because its SHIELD_CHARGE_RATE loop is a local preview. Direction angles are screen-space approximations, so convert camera-relative bearings in your wrapper if needed. Press Play in Studio to test fuse, alert and basket states.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What do I get when I buy this kit?",        "answer": "A one-time purchase unlocks the complete Luau source for the raid, fuse and shield UI, delivered as editable ScreenGuis."      },      {        "question": "Can I see the code before buying?",        "answer": "You can preview the screenshots, the feature list and the first 25 lines of the interface signatures for free. The full script downloads after purchase."      },      {        "question": "Does a Pro plan unlock this template?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      },      {        "question": "Does it include the full game logic?",        "answer": "It ships the interface layer only: the remote calls, scoring and anti-theft rules stay in your own server scripts."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-menu-script-tutorial","label":"roblox menu script tutorial"},{"href":"/editor","label":"open the free editor"}],
  },
  "anime-gacha-rng-ui": {
    slug: "anime-gacha-rng-ui",
    howToUse: "The Anime Gacha RNG UI handles roll frames, rarity reveals, pity display and history presentation without rolling on the client. Complete the one-time purchase and download the ZIP, then place client.luau as a LocalScript in StarterPlayerScripts or StarterGui; it creates ScreenGui AnimeGachaRNG with ResetOnSpawn=false and CoreUISafeInsets. Edit RARITY_ORDER (Rare, Epic, Legendary, Secret) and rarityColors to match your tier names, noting custom rarities render with default color and rank 0. Leave REVEAL_SOUND_ID empty until you own a permitted sound asset, and tune HISTORY_LIMIT if you want fewer than 20 cached rows. Bridge child BindableEvent AnimeGachaLocalEvent, which fires RollRequested with 1 or 10, to your own RemoteEvent wrapper. Your server must roll RNG, check funds, update pity and DataStores, then return ShowResults with the resultsArray plus updated SetPity and SetCurrencies values through child BindableEvent AnimeGachaCommand. The UI sorts copied results by rarity, plays the GlowLayer flash and UIScale Back ease for the highest rarity, and never deducts tickets or increments pity on click. Use SetHistoryVisible to toggle the history panel. Press Play in Studio to check ten-card grid legibility on narrow phones, GlowLayer overlap and touch Activated targets.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is included in the gacha template?",        "answer": "Roll frames, rarity reveal animations, a pity counter, a ten-pull results screen and a history panel, delivered as editable Luau."      },      {        "question": "Does it calculate drop rates for me?",        "answer": "No. The template shows results you pass in; the RNG and rate tables stay on your server so players cannot read them."      },      {        "question": "Can I try it before buying?",        "answer": "Yes. Preview images, the feature list and the first 25 lines of the interface signatures are free; the full script is unlocked by the one-time $14.99 purchase."      },      {        "question": "Do Pro users get it for free?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/how-to-create-roblox-gui","label":"how to create a Roblox GUI"},{"href":"/pricing","label":"see paid template pricing"}],
  },
  "limited-restock-store": {
    slug: "limited-restock-store",
    howToUse: "The Limited Restock Store combines a restock timer board, remaining-stock badges and a live auction feed. After the one-time purchase, download the ZIP and read README.txt before moving scripts. Place client.luau as a LocalScript in StarterPlayerScripts or StarterGui; it creates ScreenGui LimitedRestockStore with ResetOnSpawn=false and CoreUISafeInsets. Edit the PRODUCTS array for product IDs, priceText display strings (not currency objects), initial stock, maxStock and dropSeconds, plus MAX_BID_FEED (5) and BID_COOLDOWN (2 seconds). Bridge child BindableEvent LimitedRestockLocalEvent, which emits BuyRequested with productId and BidRequested with a highestBid+1 hint, to your own RemoteEvents; no MarketplaceService prompt or Robux purchase flow is bundled. Drive updates through child BindableEvent LimitedRestockCommand: SetRestock updates the next-restock label and restock count, SetProductStock refreshes the price, stock and countdown columns with SOLD OUT styling, SetAuction sets top bid and bidder, and PushBidFeed renders up to five rows. Its local 1-second ticker only interpolates countdown text and never decrements stock or buy buttons. Apply SetBidState presets such as cooldown, insufficient_funds or outbid, and push the authoritative ready state after your server answers so local cooldowns clear correctly. Press Play in Studio to check narrow three-column card text fit.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What does the restock store template cover?",        "answer": "A restock countdown board, limited stock counters, an auction bid feed and reusable product cards as editable Luau."      },      {        "question": "Does it handle stock and bids on the server?",        "answer": "No. It is the interface layer; stock numbers and bid validation come from your own server code."      },      {        "question": "Is there a free preview?",        "answer": "Yes: preview images, the feature list and the first 25 lines of the interface signatures. Buying once for $11.99 unlocks the full Luau."      },      {        "question": "Will Pro include paid templates?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-shop-gui-tutorial","label":"roblox shop GUI tutorial"},{"href":"/editor","label":"open the free editor"}],
  },
  "physics-ragdoll-spawner": {
    slug: "physics-ragdoll-spawner",
    howToUse: "The Physics Ragdoll Spawner menu collects category and physics parameter choices and passes them to your own spawn function. Complete the one-time purchase, download the ZIP and place client.luau as a LocalScript in StarterPlayerScripts or StarterGui; it creates ScreenGui PhysicsRagdollSpawner with a BottomDrawer panel and CoreUISafeInsets. Edit CATALOG (ragdoll, prop and physics arrays) and SLIDER_DEFS (mass, gravity, force and size min, max, step and initial value). Bridge child BindableEvent PhysicsSpawnerLocalEvent: SpawnRequested passes { category, item, mass, gravity, force, size } to your server RemoteEvent wrapper, which must validate permissions and rate limits before instantiating objects, while ClearRequested is an optional hook since the template never deletes workspace objects. Push status back via child BindableEvent PhysicsSpawnerCommand using SetSpawnState with ready, cooldown seconds or failed plus a reason string, plus AddItem, RemoveItem and SetSlider to keep server state in sync. Presets use 3 slots in an in-memory presets table and vanish when the player leaves, so add your own persistence if needed. Slider track clicks step upward once; use - and + buttons for exact steps. Viewports at or below NARROW_WIDTH (760) start as a collapsible bottom drawer; press Play in Studio to test landscape overlap.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is inside the spawner menu?",        "answer": "A tabbed spawner panel with ragdoll, prop and object categories, parameter sliders and preset shortcuts, written in Luau."      },      {        "question": "Does it spawn characters and props itself?",        "answer": "It calls a spawn function you provide; the actual instance creation stays in your own scripts."      },      {        "question": "How do I see it before paying?",        "answer": "Preview images, the feature list and the first 25 lines of the interface signatures are free; the full Luau downloads after the one-time $11.99 purchase."      },      {        "question": "Do I need Pro to use the full script?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-gui-scaling-problems","label":"roblox gui scaling problems"},{"href":"/editor","label":"open the free editor"}],
  },
  "sandbox-blueprint-builder": {
    slug: "sandbox-blueprint-builder",
    howToUse: "The Sandbox Blueprint Builder supplies the toolbar flow for choosing a part, setting snap and rotation and saving a named slot. After the one-time purchase, download the ZIP and put client.luau in StarterPlayerScripts or StarterGui; it builds ScreenGui SandboxBlueprintBuilder with CoreUISafeInsets. Edit PALETTE_ITEMS ({ category, name, icon assetId }), SNAP_STEPS (1, 2, 4) and ROT_STEPS (15, 45, 90). SLOT_COUNT defaults to 4 and slot rows are built at startup, so re-run the script after changing it. Listen on child BindableEvent BlueprintBuilderLocalEvent: PlacementSettingsChanged delivers item, snapEnabled, snapStep, rotationAngle and scale to your placement controller, while DragModeChanged should gate your placement raycast so toolbar taps do not place objects. PlacementHighlight is only a 2D screen-space indicator, so pair it with your own 3D ghost part or Highlight instance. Send BlueprintSlotAction ({ action, slot, name } for save, overwrite, load or delete) to your server through a RemoteEvent to validate quota and serialized parts, then confirm with BlueprintBuilderCommand SetSlotState only after persistence succeeds. Screens at or below NARROW_WIDTH (700) compact the top bar. Press Play in Studio to test TextBox focus against game movement keys.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is in the blueprint toolbar template?",        "answer": "An object palette, grid snap controls, a rotation gizmo, save slots and a collapsible top toolbar, all as editable Luau."      },      {        "question": "Does it create and save the objects themselves?",        "answer": "It hands the selected settings to your own placement and save functions; the instance creation and DataStore calls stay in your scripts."      },      {        "question": "Can I preview it before buying?",        "answer": "Yes: preview images, the feature list and the first 25 lines of the interface signatures are free, and one $11.99 purchase unlocks the full Luau."      },      {        "question": "Is it included in Pro?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/how-to-create-roblox-gui","label":"how to create a Roblox GUI"},{"href":"/pricing","label":"see paid template pricing"}],
  },
  "coop-horror-escape-hud": {
    slug: "coop-horror-escape-hud",
    howToUse: "The Co-op Escape Horror HUD displays objectives, generator progress, stamina and downed states from values your game scripts provide. After the one-time purchase, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui CoopHorrorEscapeHUD with ResetOnSpawn=false and CoreUISafeInsets. The package ships no server scripts or RemoteEvents, so forward validated server payloads from your client bridge into child BindableEvent CoopHorrorCommand. Fire SetObjective with text, completedCount and totalCount, SetGenerator with index 1 to 4 and ratio01, SetStamina with ratio01, and SetDowned with isDowned, rescuerName, distanceMeters and reviveRatio01. SetRoundTimer formats MM:SS and shows the TIME UP preset at zero or below, and SetStatusState toggles injured, chased or lost_sight icons. On child BindableEvent CoopHorrorLocalEvent, StatusToggled reports icon clicks via Activated; forward these to your server for validation rather than trusting client state. SprintPreviewToggled only runs a local stamina drain/regen preview using STAMINA_DRAIN_RATE and STAMINA_REGEN_RATE, and any server SetStamina call overwrites it. Viewports narrower than NARROW_WIDTH (720) switch to a full-width layout. Press Play in Studio to check overlap with thumbstick and jump buttons.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What does the co-op horror HUD include?",        "answer": "An objective tracker, generator progress rings, a stamina bar, down and revive prompts, a round timer and status icons as editable Luau."      },      {        "question": "Does it run the objective and revive logic?",        "answer": "No. It displays values and calls your own functions; the round rules, revive checks and timers stay on your server."      },      {        "question": "How do I check it before purchase?",        "answer": "Preview images, the feature list and the first 25 lines of the interface signatures are free; the full script unlocks after the one-time $14.99 purchase."      },      {        "question": "Do Pro members get paid templates free?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/use-cases/simulator-hud","label":"Roblox UI kits for co-op games"},{"href":"/editor","label":"open the free editor"}],
  },
  "forest-campfire-survival-hud": {
    slug: "forest-campfire-survival-hud",
    howToUse: "The Campfire Survival HUD presents time of day, fire fuel, player warmth and resource counts while your scripts own the survival math. Complete the one-time purchase and download the ZIP, then place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui ForestCampfireSurvivalHUD with ResetOnSpawn=false and CoreUISafeInsets. It never writes Lighting.ClockTime, atmosphere or DataStores. Forward validated values from your client bridge into child BindableEvent CampfireCommand: SetDayPhase with day or night, progressRatio01 and dayNumber swaps DAY_COLORS and NIGHT_COLORS palettes and rotates the clock ring hand; SetCampfireFuel drives the bar and MM:SS extinguish countdown (display-only); SetWarmth applies WARM_THRESHOLD (0.65) and COLD_THRESHOLD (0.35) styles; SetItemCount updates the 4 slots (1 wood, 2 stone, 3 berries, 4 torch) alongside SetWoodCount; SetNightWarning toggles the four edge darkening strips. Child BindableEvent CampfireLocalEvent emits PhaseChanged and NightWarningToggled for client VFX hooks or toggle clicks, but server SetDayPhase and SetNightWarning calls override local buttons. Night edge strips are non-interactive, so raise their ZIndex above custom HUD modals if needed. Viewports below NARROW_WIDTH (720) compact the panels. Press Play in Studio including respawn to verify ResetOnSpawn behavior.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is included in the campfire survival HUD?",        "answer": "A day-night clock, campfire fuel meter, warmth bar, wood and item counters and switchable night warnings in Luau."      },      {        "question": "Does it control the day-night cycle itself?",        "answer": "It shows the cycle you drive from your own script and exposes events for phase change; the lighting and creature logic stays yours."      },      {        "question": "Is there a free way to look at it first?",        "answer": "Yes. Preview images, the feature list and the first 25 lines of the interface signatures are free; a single $11.99 payment unlocks the full script."      },      {        "question": "Will Pro unlock this paid template?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-gui-scaling-problems","label":"roblox gui scaling problems"},{"href":"/pricing","label":"see paid template pricing"}],
  },
  "sports-match-hud": {
    slug: "sports-match-hud",
    howToUse: "The Sports Match HUD renders score, clock, stamina and skill cooldown states pushed by your match script. After the one-time purchase, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui SportsMatchHUD with ResetOnSpawn=false and CoreUISafeInsets. Scoring, clock and cooldown rules are not computed locally, so forward validated values into child BindableEvent SportsMatchCommand. Fire SetScoreboard with team names, scores and round counts (tied scores highlight amber), SetRoundTimer with seconds and isOvertime for the OT prefix and color, and SetCooldown for slots 1 to 4 with remaining and total seconds; note each cooldown ring is a rotating hand over a circular stroke rather than a filled radial wipe. ShowGoalBanner with home or away teamKey slides in with TweenService Back easing, cancels prior tweens on re-trigger and honors GuiService.ReducedMotionEnabled. Bridge child BindableEvent SportsMatchLocalEvent: SkillPressed emits slotIndex from button Activated and should be treated only as an intent for your server to check cooldown and possession, while TimerVisibilityRequested stores local hide preference and Preview Drain animates stamina locally until SetStamina overwrites it. Below NARROW_WIDTH (720) the scoreboard collapses to a 46px strip. Press Play in Studio to test rapid goal banners.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What does the sports match HUD include?",        "answer": "A two-team scoreboard, round timer, stamina bar, cooldown pips and a goal banner, delivered as editable Luau."      },      {        "question": "Does it track scores and stamina on the server?",        "answer": "No. It renders the values your match script passes in; scoring rules and physics checks stay in your own code."      },      {        "question": "Can I preview it before buying?",        "answer": "Yes: preview images, the feature list and the first 25 lines of the interface signatures are free; one $11.99 purchase unlocks the full Luau."      },      {        "question": "Is it free with Pro?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-gui-scaling-problems","label":"roblox gui scaling problems"},{"href":"/editor","label":"open the free editor"}],
  },
  "street-racing-telemetry-hud": {
    slug: "street-racing-telemetry-hud",
    howToUse: "The Racing Telemetry HUD formats speed, gear, boost, drift and lap values passed from your vehicle script; it never reads vehicle assemblies or keyboard throttle input itself. Complete the one-time $7.99 purchase, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui StreetRacingTelemetryHUD with CoreUISafeInsets. Sample vehicle velocity on Heartbeat in your wrapper and forward into child BindableEvent RacingTelemetryCommand, throttling pushes to roughly 10–20 Hz to avoid text layout churn on low-end phones. SetSpeed always takes km/h and rotates speedRing against MAX_SPEED_KMH (280), while SetSpeedUnit with KMH or MPH converts display text only. Push SetDriftScore for live multiplier readout and SettleDrift to show the banked points times multiplier popup for SETTLE_DURATION (2.6s), SetGear for the 0.18s gear flash, SetBoost for nitro ratio, SetLapTimes for current, best and green/red delta, and SetPosition for rank and gapAheadMeters. Child BindableEvent RacingTelemetryLocalEvent fires SpeedUnitChanged from the Activated unit button so your wrapper knows the display preference. Below NARROW_WIDTH (720) the cluster becomes a compact strip; press Play in Studio to check needle readability and overlap with touch throttle controls.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is in the racing telemetry HUD?",        "answer": "A speedometer, drift score panel, gear and boost meters, lap timer and position tracker as editable Luau."      },      {        "question": "Does it read the vehicle physics itself?",        "answer": "It displays velocity, gear and drift values you pass from your vehicle script; the physics and scoring stay in your code."      },      {        "question": "How do I look at it before paying?",        "answer": "Preview images, the feature list and the first 25 lines of the interface signatures are free; the full script unlocks after the one-time $7.99 purchase."      },      {        "question": "Do Pro users get paid templates free?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/templates/fps-hud","label":"roblox fps hud template"},{"href":"/pricing","label":"see paid template pricing"}],
  },
  "anime-td-unit-hud": {
    slug: "anime-td-unit-hud",
    howToUse: "The Anime TD Unit HUD covers unit selection, upgrade comparison and range preview while your game code decides placement and prices. After the one-time purchase, download the ZIP and put client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui AnimeTDUnitHUD with CoreUISafeInsets and bundles no server scripts or RemoteEvents. Adjust UNIT_KEYS and UNIT_COSTS (six sample cards) and DEFAULT_COOLDOWN (3s) to fit your roster. Bridge child BindableEvent TDLocalEvent into your server RemoteEvent bridge: DeployUnit and ConfirmUpgrade carry unit keys as intents only, while RequestSell and RequestWithdraw fire only on a second press within SELL_CONFIRM_WINDOW (3s). Those cooldown timers and two-step arms are UI feedback, so your server must stay authoritative over currency, refunds and levels. Push state back via child BindableEvent TDCommand: SetUnitState updates cost, cooldown seconds and placed counts; SetUpgradePreview fills damage and range deltas; SetSelectedUnit and SetRangePreview control the circle and drop-point text, where radius is in screen pixels rather than world studs; SetWaveState accepts -1 for nextWaveSeconds during manual wave starts; SetSellEnabled toggles button availability. Viewports below NARROW_WIDTH (760) stack panels. Press Play in Studio to compare range circle scale against actual studs.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What does the tower defense HUD cover?",        "answer": "A unit deploy bar, upgrade panel, range preview circle, wave counter and sell buttons, delivered as editable Luau."      },      {        "question": "Does it place and upgrade towers by itself?",        "answer": "It sends the selected unit and upgrade choice to your own functions; placement checks, currency and stats stay in your scripts."      },      {        "question": "Can I try it first?",        "answer": "Yes: preview images, the feature list and the first 25 lines of the interface signatures are free, and one $14.99 purchase unlocks the full Luau."      },      {        "question": "Will Pro include this template?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/use-cases/tycoon","label":"roblox gui for tycoon games"},{"href":"/editor","label":"open the free editor"}],
  },
  "tactical-radial-wheel": {
    slug: "tactical-radial-wheel",
    howToUse: "The Tactical Radial Wheel handles slot layout, cooldown arcs and selection input, then fires a callback with the chosen slot. Once the one-time purchase is complete, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui TacticalRadialWheel with CoreUISafeInsets. Configure MAX_SLOTS (up to 8), WHEEL_RADIUS_PX (185) and SLOW_MO_ON_OPEN in the script header. Push slot labels, icons, ammo and cooldown ratios through child BindableEvent RadialWheelCommand: SetSlot fills one slot (empty iconGlyphText shows EMPTY), SetAmmo and SetCharge update readouts, and SetCooldown draws 16 perimeter arc segments and blocks selection while ratio exceeds 0. Cooldown ratios are never timed locally, so cooling slots stay locked until your script pushes 0. Listen on child BindableEvent RadialWheelLocalEvent for SlotConfirmed (slotIndex, slotKey) and forward to your server-authoritative equip or ability RemoteEvent. Input uses Tab, ButtonL2 or ButtonR2 hold-to-open and release-to-confirm, Thumbstick1 or Thumbstick2 direction or touch drag to highlight (24px deadzone), and Activated to confirm immediately. TimeScaleRequest emits 0.25 on open and 1 on close when slow-mo is on, but LocalScripts cannot set server timeScale, so connect your own time-scale system. Below 680px width the radius shrinks to 0.74; press Play in Studio to test.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is inside the radial wheel template?",        "answer": "A configurable radial slot wheel, ammo readout, cooldown arcs and gamepad or touch input handling as editable Luau."      },      {        "question": "Does it switch weapons and cast abilities?",        "answer": "It fires a selection event you listen to; the actual equip and ability logic stays in your own scripts."      },      {        "question": "How can I check it before purchase?",        "answer": "Preview images, the feature list and the first 25 lines of the interface signatures are free; the full script unlocks with the one-time $7.99 purchase."      },      {        "question": "Is the full script included in Pro?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/templates/fps-hud","label":"roblox fps hud template"},{"href":"/pricing","label":"see paid template pricing"}],
  },
  "avatar-glam-wardrobe-ui": {
    slug: "avatar-glam-wardrobe-ui",
    howToUse: "The Avatar Glam Wardrobe UI collects outfit, makeup and emote selections and hands them back to your apply functions; it never edits HumanoidDescription, accessories, Animator or DataStores itself. After the one-time purchase, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui AvatarGlamWardrobeUI with CoreUISafeInsets. The left Frame named RunwayStage is an empty container where you can parent a ViewportFrame or WorldModel, and the bottom marker spin is only a UI indicator. Push catalogs and persisted looks via child BindableEvent WardrobeCommand using SetCatalog, SetSavedLooks (for example after PlayerAdded from your DataStore loader) and SetRunwaySpin. Wire child BindableEvent WardrobeLocalEvent in your client bridge: SelectItem passes category and itemName for ownership-checked apply, MakeupPreview passes color3 and opacity01 from the drag slider (map to your own decal tint or face system), and EmotePreview emits emoteName for local Animator track playback. SaveLook caches up to MAX_SAVED_LOOKS (8) in session memory and fires a persistence intent, so forward to a server RemoteEvent if looks must survive rejoin. DeleteLook removes the row locally at once; if server deletion fails, re-push SetSavedLooks. Below NARROW_WIDTH (760) layout stacks; press Play in Studio to test multi-touch slider drags and mobile keyboard naming.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What does the wardrobe template include?",        "answer": "Outfit slots, a makeup color swatch panel, an emote picker, saved looks and a preview stage as editable Luau."      },      {        "question": "Does it change the avatar appearance itself?",        "answer": "It hands your chosen items to your own apply function; applying the accessories and DataStore saving stay in your scripts."      },      {        "question": "Can I preview it for free?",        "answer": "Yes: preview images, the feature list and the first 25 lines of the interface signatures are free; the full Luau downloads after the one-time $11.99 purchase."      },      {        "question": "Do Pro users get this for free?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-shop-gui-tutorial","label":"roblox shop gui tutorial"},{"href":"/editor","label":"open the free editor"}],
  },
  "p2p-trading-escrow-ui": {
    slug: "p2p-trading-escrow-ui",
    howToUse: "The P2P Trading Escrow UI renders offer columns, lock badges and confirmation timers, and never moves items or checks ownership by itself. Complete the one-time purchase, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui P2PTradingEscrowUI with CoreUISafeInsets. Adjust CONFIRM_COUNTDOWN (3s), TRADE_TIMEOUT_SECONDS (180s) and SLOTS_PER_SIDE (6) in the config. Drive it from server-replicated RemoteEvents into child BindableEvent TradeEscrowCommand. Calling SetOfferItems on either side or NotifyOfferChanged resets both lock flags and emits LockReset, so your server must also invalidate lock tokens on every mutation. Prefer SetLockState (myLocked, partnerLocked) after server confirmation over trusting local toggles, and end sessions with EndTrade (completed, declined, timeout or cancelled plus reason). Bridge child BindableEvent TradeEscrowLocalEvent: forward RequestLock and Decline to your server, let CancelConfirm cancel the local countdown, and treat RequestEscrowComplete (fired once at countdown zero with both locks true) as a signal for your server to re-verify locks, item UUIDs and ownership before committing. Local inactivity timeout only displays a local banner until your server pushes EndTrade. Press Play in Studio with two clients to test narrow portrait scaling and rapid lock changes.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What is in the P2P trading UI template?",        "answer": "A two-column trade window, two-step locking, confirmation countdown, change-reset logic and decline or timeout flows as editable Luau."      },      {        "question": "Does it move items safely by itself?",        "answer": "No. Item validation and the actual transfer must be handled by your own server code; the template only reflects the lock and confirm states."      },      {        "question": "How can I see it before buying?",        "answer": "Preview images, the feature list and the first 25 lines of the interface signatures are free; one $11.99 purchase unlocks the full Luau."      },      {        "question": "Will Pro unlock paid templates?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/roblox-shop-gui-tutorial","label":"roblox shop gui tutorial"},{"href":"/pricing","label":"see paid template pricing"}],
  },
  "party-vote-round-ui": {
    slug: "party-vote-round-ui",
    howToUse: "The Party Vote Round UI presents lobby cards, map votes, round progress and spectator controls for minigame rooms. After the one-time purchase, download the ZIP and place client.luau in StarterPlayerScripts or StarterGui; it creates ScreenGui PartyVoteRoundUI with CoreUISafeInsets. Avatars use rbxthumb strings. Drive display state from server RemoteEvents into child BindableEvent PartyLobbyCommand: SetPlayers supplies userId, name, ready and isHost for cards, SetVoteOptions pushes options and voteSeconds (-1 hides the timer), SetVoteTimer updates the display countdown mirror, SetRoundState and ShowBanner control round text and banners, SetSpectateTargets lists alive players, and SetRoomCode sets the code. Bridge child BindableEvent PartyLobbyLocalEvent to your server: ToggleReady toggles locally for responsiveness and reconciles on SetPlayers, whereas CastVote only highlights the VOTED border and never increments local bars until SetVoteOptions arrives; the timer hitting 0s never picks a winner locally. Connect SpectateTarget (targetUserId, followEnabledBool) to your own camera controller since this script never writes Camera.CFrame or CameraType. COPY focuses roomCodeBox for Ctrl+C or touch selection because there is no universal LocalScript clipboard API, and also emits CopyRoomCode for custom utilities. Press Play in Studio to verify narrow font fit and touch selection.",
    codeSteps: PAID_DOWNLOAD_CODE_STEPS,
    faqs: [      {        "question": "What does the party vote UI include?",        "answer": "Player lobby cards, a map vote panel with live bars, a round counter, a spectator panel and a room code box as editable Luau."      },      {        "question": "Does it manage rooms and voting results?",        "answer": "It shows the player list, votes and round state you push from your server; room assignment and vote tallying stay in your scripts."      },      {        "question": "Can I check it before purchase?",        "answer": "Yes: preview images, the feature list and the first 25 lines of the interface signatures are free, and the one-time $7.99 purchase unlocks the full Luau."      },      {        "question": "Is it free with Pro?",        "answer": "No. Pro subscribers receive a 30% discount on paid templates; paid templates are not included."      }    ],
    internalLinks: [{"href":"/templates","label":"Roblox GUI templates"},{"href":"/blog/how-to-create-roblox-gui","label":"how to create a Roblox GUI"},{"href":"/editor","label":"open the free editor"}],
  },
};
