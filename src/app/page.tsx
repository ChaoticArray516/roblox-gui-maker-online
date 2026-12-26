import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SITE_NAME } from "@/lib/site-config";
import { HomeJsonLd, buildPageOpenGraph } from "@/components/seo";
import { TEMPLATES } from "@/lib/templates";
import { OG_PAGES } from "@/lib/og-pages";
import { HomepageToolIslandLazy } from "@/components/home/HomepageToolIslandLazy";

const HOME_OG = OG_PAGES["/"];

export const metadata: Metadata = {
  title: HOME_OG.title,
  description: HOME_OG.description,
  alternates: { canonical: "/" },
  ...buildPageOpenGraph({ url: "/", ...HOME_OG }),
};

// SOP-3T-05: 精选结果展示（12-16 卡，精选非全量）——模板卡 → /editor?template=，
// examples 卡 → /templates。卡片文案只用场景词，禁止出现主词（词密度防线）。
const FEATURED_TEMPLATES = [
  {
    slug: "rpg-inventory",
    alt: "RPG inventory GUI with drag-and-drop equip slots and item rarity colors",
    caption: "Drag-and-drop equip slots with rarity colors",
  },
  {
    slug: "shop-ui",
    alt: "Roblox shop UI with gamepass and dev product purchase buttons",
    caption: "Gamepass and dev product purchase flow",
  },
  {
    slug: "fps-hud",
    alt: "FPS HUD with ammo counter, health bar and crosshair for Roblox shooters",
    caption: "Ammo, health bar and crosshair overlay",
  },
  {
    slug: "main-menu",
    alt: "Game main menu GUI with play, settings and store buttons",
    caption: "Play, settings and store entry points",
  },
  {
    slug: "simulator-hud",
    alt: "Simulator HUD with click counter, rebirth badge and pet tracker",
    caption: "Click counter and rebirth tracking",
  },
  {
    slug: "settings",
    alt: "Settings menu GUI with volume sliders, toggles and keybind list",
    caption: "Sliders, toggles and keybinds",
  },
  {
    slug: "pet-shop",
    alt: "Pet shop GUI with a 3x3 egg grid and a green buy button",
    caption: "Egg grid with a buy button",
  },
  {
    slug: "leaderboard",
    alt: "Leaderboard panel GUI with player rankings and stat columns",
    caption: "Ranked player stats panel",
  },
] as const;

const FEATURED_EXAMPLES = [
  {
    image: "/examples/admin-dashboard.png",
    name: "Admin Dashboard",
    alt: "Admin panel GUI with moderation tools and player stats tables",
    caption: "Moderation tools and player stats",
  },
  {
    image: "/examples/daily-reward-popup.png",
    name: "Daily Reward Popup",
    alt: "Daily reward popup GUI with seven-day streak calendar and claim button",
    caption: "Seven-day streak claim flow",
  },
  {
    image: "/examples/dark-fantasy-inventory.png",
    name: "Dark Fantasy Inventory",
    alt: "Dark fantasy inventory GUI with glowing rarity borders and equipment slots",
    caption: "Glowing rarity equipment grid",
  },
  {
    image: "/examples/sci-fi-weapon-shop.png",
    name: "Sci-Fi Weapon Shop",
    alt: "Sci-fi weapon shop UI with neon rarity tags and purchase panel",
    caption: "Neon weapon purchase panel",
  },
  {
    image: "/examples/secure-trading-window.png",
    name: "Secure Trading Window",
    alt: "Trading window GUI with dual offer panels and confirm countdown",
    caption: "Dual-offer trade confirmation",
  },
] as const;

const USE_CASES = [
  {
    slug: "simulator-hud",
    name: "Simulator HUD",
    description: "Click counters, rebirth badges, and pet trackers.",
  },
  {
    slug: "fps-game-ui",
    name: "FPS Game UI",
    description: "Ammo, health bars, crosshairs, and kill feeds.",
  },
  {
    slug: "roleplay-menu",
    name: "Roleplay Menu",
    description: "Character panels, dialogue boxes, and shop UIs.",
  },
  {
    slug: "tycoon-ui",
    name: "Tycoon UI",
    description: "Cash counters, upgrade buttons, and purchase panels.",
  },
];

const COMPARISON = [
  { feature: "Visual drag-and-drop canvas", us: "Yes", others: "Partial" },
  { feature: "Editable Luau export (not a black box)", us: "Yes", others: "Rarely" },
  { feature: "Templates with real game logic", us: "Yes (13 free)", others: "Static visuals" },
  { feature: "Free tier with AI credits", us: "50 / month", others: "Limited" },
  { feature: "Controllable AI (edit output on canvas)", us: "Yes", others: "Black box" },
  { feature: "Roblox Studio plugin sync", us: "Planned", others: "Manual copy" },
  { feature: "Mobile + desktop device preview", us: "Yes", others: "Desktop only" },
];

// SOP-A: FAQ — 嵌入首页的 Q&A，与 HomeJsonLd 的 FAQPage 共用同一数据源。
const HOMEPAGE_FAQ = [
  {
    q: "Do I need to know Lua to use Roblox GUI Maker?",
    a: "No. The drag-and-drop editor builds your GUI visually, and the AI generator writes editable Luau for you. Even if you have never opened a Studio script, you can ship a working UI on day one.",
  },
  {
    q: "What is included in the Free plan vs. Pro?",
    a: "The Free plan includes the drag-and-drop editor, 50 AI generation credits per month, clean Luau export, all 13 free templates, and commercial usage rights. The Pro plan includes everything in Free, plus unlimited AI generations and priority email support. Compare plans on the pricing page.",
  },
  {
    q: "Are all 13 Roblox GUI templates really free?",
    a: "Yes. All 13 templates in the library — including RPG Inventory, Shop UI, FPS HUD, Pet Shop, Global Leaderboard, and Dialogue System — are free to open in the editor, customize, and export as Luau.",
  },
  {
    q: "Can I try the editor without signing in?",
    a: "Yes. You can open the browser editor, remix any free template, edit elements on the canvas, and test AI generation with no login required. Creating a free account saves your projects and unlocks 50 monthly AI credits.",
  },
  {
    q: "How does the Luau export work?",
    a: "When you click Export, the editor outputs a self-contained LocalScript that builds your UI hierarchy programmatically. Paste it into StarterGui in Roblox Studio, hit Play, and your GUI appears as designed.",
  },
  {
    q: "Will my GUI scale properly on mobile and desktop?",
    a: "Yes. All 13 free templates and generated layouts default to Scale-based UDim2 sizing with anchor points and UIAspectRatioConstraint where needed. Use the editor's mobile preview to verify touch targets before exporting.",
  },
  {
    q: "Are the Figma converter and Roblox Studio plugin available now?",
    a: "Both the Figma-to-Roblox converter and the Roblox Studio sync plugin are planned (coming soon). Until they launch, you can design in the browser editor, export clean Luau for StarterGui, or share project JSON files.",
  },
  {
    q: "Can I use the generated GUIs and templates in commercial Roblox games?",
    a: "Yes. GUIs you create or export from the 13 free templates are yours to use in commercial Roblox games, including games that earn Robux. Free and Pro plans grant the exact same commercial usage rights.",
  },
];

export default function HomePage() {
  return (
    <>
      <head>
        <HomeJsonLd faqs={HOMEPAGE_FAQ} />
      </head>
      <main className="bg-ambient-mesh relative flex flex-1 flex-col overflow-x-clip">
        <div
          aria-hidden
          className="bg-subtle-grid pointer-events-none absolute inset-x-0 top-0 h-[540px] [mask-image:linear-gradient(to_bottom,black_30%,transparent_100%)]"
        />
        {/* §A 第一屏：左 = SSR 真文字（眉题/H1/副标/CTA/trust 行），右 = CSR 工具岛 */}
        <section className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="badge-free-cyan inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em]">
              <span className="size-1.5 rounded-full bg-cyan-accent" />
              Free Roblox GUI Maker
            </p>
            <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-text sm:text-5xl">
              Roblox GUI Maker — Build Game UI Visually &amp; Export Clean Luau
            </h1>
            <p className="mt-4 max-w-xl text-lg text-text-muted">
              Use this free Roblox UI maker to compose game interfaces on a
              drag-and-drop canvas, generate editable Luau from plain English,
              or remix any of our 13 free templates and paste straight into
              Roblox Studio.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/editor"
                className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary rounded-xl")}
              >
                Start Building Free
              </Link>
              <Link
                href="/templates"
                className={cn(
                  buttonVariants({ size: "lg", variant: "outline" }),
                  "glass-card rounded-xl hover:border-brand-400/50",
                )}
              >
                Browse 13 Free Templates
              </Link>
            </div>
            <p className="mt-4 text-sm font-medium text-text-muted">
              Free · No login required · 50 free credits
            </p>
          </div>
          <HomepageToolIslandLazy />
        </section>

        {/* §B-1（~200 词，整合 Pain-point 内容） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Why Choose This Roblox GUI Maker
          </h2>
          <div className="mt-8 grid items-center gap-8 md:grid-cols-2">
            <div className="space-y-4 text-text-muted">
              <p>
                Ask any Roblox developer what slows them down and you will hear
                the same answer: building UI inside Studio means typing UDim2
                values, hitting Play, waiting for the game to load, and nudging
                Scale and Offset by hand until a button finally sits where it
                should. A single inventory panel can eat an afternoon. Wiring
                the Luau behind it — button events, inventory logic, DataStore
                calls — is where most tutorials stop and the real guessing
                begins.
              </p>
              <p>
                This Roblox GUI maker exists to remove those two bottlenecks.
                You compose the interface on a visual canvas that shows exactly
                what players will see, so the trial-and-error loop disappears.
                When you need logic, the AI generator drafts clean, editable
                Luau from a plain-English description, and every element it
                creates stays fully adjustable on the canvas. You keep full
                control of the result instead of accepting a black box.
              </p>
              <p>
                Because the whole tool runs in the browser, there is nothing to
                install and no Studio plugin required to get started. Open the
                editor, pick a template or describe your idea, and watch a
                working GUI take shape in under a minute.
              </p>
            </div>
            <figure className="glass-card overflow-hidden rounded-2xl">
              <Image
                src="/showcase/prompt-to-gui.png"
                alt="Prompt to GUI showcase — a dark editor panel with a glowing prompt beside a generated cyberpunk weapon shop interface"
                width={1280}
                height={720}
                sizes="(max-width: 768px) 100vw, 50vw"
                className="h-auto w-full"
                loading="lazy"
              />
              <figcaption className="px-5 py-4 text-sm text-text-muted">
                Type a prompt in natural language. Get a polished interface with
                editable Luau — not a black-box screenshot.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* §B-2 From Prompt to Playable UI in Three Steps（~180 词，整合 How it Works） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            From Prompt to Playable UI in Three Steps
          </h2>
          <div className="mt-6 max-w-3xl space-y-4 text-text-muted">
            <p>
              Everything in the editor follows one predictable pipeline, so you
              always know what comes next, whether you start from words or a
              ready-made layout.
            </p>
            <p>
              <strong className="text-text">First, describe what you need.</strong>{" "}
              A prompt like &quot;Pet shop GUI with a 3x3 egg grid and a green
              Buy button&quot; is enough — the generator understands
              Roblox-specific terms such as ScreenGui, Frame, UIGridLayout, and
              UDim2, and returns a working layout in seconds. For more ideas,
              browse our{" "}
              <Link href="/script-generator" className="text-cyan-accent hover:underline">
                Roblox GUI script generator
              </Link>
              . Prefer to start hands-on? Skip the prompt and open any of the
              13 free templates directly on the canvas.
            </p>
            <p>
              <strong className="text-text">Second, refine the layout visually.</strong>{" "}
              Drag elements into place, snap to the grid, adjust Scale and
              Offset, set anchor points, and pick exact colors in the
              properties panel. Device frames let you preview the same GUI on
              desktop, tablet, and phone before you commit. If panels drift on
              smaller screens, our{" "}
              <Link href="/guides/fix-gui-scaling" className="text-cyan-accent hover:underline">
                GUI scaling guide
              </Link>{" "}
              shows how to fix sizing without guesswork.
            </p>
            <p>
              <strong className="text-text">Third, export.</strong> One click
              produces a commented LocalScript that rebuilds your entire UI
              hierarchy. Paste it into StarterGui, hit Play in Studio, and the
              interface appears exactly as you designed it.
            </p>
          </div>
          <figure className="glass-card mt-8 overflow-hidden rounded-2xl">
            <Image
              src="/showcase/how-it-works.png"
              alt="Three-step workflow diagram — text prompt on the left, RPG inventory preview in the middle, clean Luau code on the right"
              width={1024}
              height={559}
              sizes="(max-width: 768px) 100vw, 896px"
              className="h-auto w-full"
              loading="lazy"
            />
          </figure>
        </section>

        {/* §B-3（~180 词，整合 Free & No-Code） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Free Roblox GUI Maker with 50 Monthly AI Credits
          </h2>
          <div className="mt-6 max-w-3xl space-y-4 text-text-muted">
            <p>
              The built-in AI panel works as a practical Roblox GUI maker for real game
              interfaces. Describe a &quot;dark fantasy inventory with rarity colors&quot;
              or a &quot;simulator HUD with a rebirth button&quot; and it generates
              editable frames, buttons, and starter Luau on the same canvas where you
              edit by hand.
            </p>
            <p>
              The Free plan includes the full drag-and-drop editor, 50 AI generation
              credits per month, clean Luau export, all 13 free templates, and the same
              commercial usage rights as Pro. No login is required to try the canvas in
              the browser, and signing up unlocks your 50 monthly credits and saved
              projects.
            </p>
            <p>
              If your team needs higher volume, Pro includes everything in Free plus
              unlimited AI generations and priority email support. Compare both tiers on
              the{" "}
              <Link href="/pricing" className="text-cyan-accent hover:underline">
                pricing page
              </Link>
              {" "}— exported code on the Free plan is never locked behind a paywall.
            </p>
          </div>
        </section>

        {/* §B-4（~200 词，整合 4 受众卡） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Roblox UI Maker for Every Game Genre
          </h2>
          <div className="mt-8 grid items-center gap-8 md:grid-cols-2">
            <div className="space-y-4 text-text-muted">
              <p>
                Different Roblox genres stress a UI in very different ways, and
                the templates and AI prompts here are tuned for each of them.
              </p>
              <p>
                <strong className="text-text">Simulator developers</strong> can
                spin up click counters, rebirth badges, pet hatch panels, and
                currency HUDs in minutes.{" "}
                <strong className="text-text">FPS and tactical game makers</strong>{" "}
                get ammo counters, health bars, and crosshairs built for low clutter.
                For storefronts, open our{" "}
                <Link href="/templates/shop-ui" className="text-cyan-accent hover:underline">
                  free Roblox shop UI template
                </Link>{" "}
                with gamepass and dev product buttons ready to customize.
              </p>
              <p>
                <strong className="text-text">Roleplay and RPG creators</strong>{" "}
                get dialogue boxes, quest choices, and inventory grids — start
                from our{" "}
                <Link href="/templates/rpg-inventory" className="text-cyan-accent hover:underline">
                  free Roblox inventory GUI template
                </Link>{" "}
                with rarity colors included.{" "}
                <strong className="text-text">Tycoon builders</strong> can lay out
                cash counters, upgrade buttons, and purchase panels, while{" "}
                <strong className="text-text">Obby and casual builders</strong>{" "}
                start from checkpoint timers and big tappable buttons. Whatever
                you ship, this Roblox UI maker gives you a genre-specific starting
                point instead of a blank frame.
              </p>
            </div>
            <figure className="glass-card overflow-hidden rounded-2xl">
              <Image
                src="/showcase/multi-device-preview.png"
                alt="Space Exploration main menu rendered identically on a desktop monitor and a smartphone with dark translucent panels"
                width={1280}
                height={720}
                sizes="(max-width: 768px) 100vw, 50vw"
                className="h-auto w-full"
                loading="lazy"
              />
              <figcaption className="px-5 py-4 text-sm text-text-muted">
                Toggle Desktop, Tablet, and Mobile in the editor. Scale-based
                UDim2 sizing keeps your UI sharp on every device.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* §B-5 Clean Luau Export — No Lock-In（~150 词，整合 Features bento） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Clean Luau Export — No Lock-In
          </h2>
          <div className="mt-6 max-w-3xl space-y-4 text-text-muted">
            <p>
              Every export is plain, commented Luau that reads like a developer
              wrote it. The generator builds your UI hierarchy programmatically
              — no redundant wrapper frames, no mystery variables — so the
              script pastes straight into StarterGui and runs.
            </p>
            <p>
              Exports cover the common handoffs. Grab a LocalScript when you
              want the GUI itself, a ModuleScript or Client+Server bundle for
              structured projects, the project JSON to back up or re-import
              your work, or a ZIP bundle with everything when you are handing
              the interface to a teammate or a client.
            </p>
            <p>
              Exporting is available on this free Roblox GUI maker with no watermark
              and no feature gating. Your designs, your code, your game — you keep
              every script you export and can share it with teammates or clients.
            </p>
            <p>
              Direct Roblox Studio plugin sync and Figma-to-Roblox import are planned (coming soon); today you can export clean Luau straight into StarterGui or share a project JSON.
            </p>
          </div>
        </section>

        {/* §C 精选结果展示列表（SSR 层，爬虫可读；卡片只用场景词） */}
        <section className="mx-auto w-full max-w-6xl px-6 py-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
              13 Free Roblox GUI Templates &amp; Examples Ready to Remix
            </h2>
            <Link
              href="/templates"
              className="text-sm font-medium text-cyan-accent hover:underline"
            >
              Browse all 13 free templates →
            </Link>
          </div>
          <p className="mt-2 max-w-2xl text-text-muted">
            All 13 templates in our library are free to inspect, customize in
            the browser editor, and export as clean Luau. Gallery-only examples
            link to the full template hub.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {FEATURED_TEMPLATES.map((item) => {
              const t = TEMPLATES[item.slug];
              return (
                <li
                  key={item.slug}
                  className="glass-card group relative flex flex-col overflow-hidden rounded-xl transition-all hover:-translate-y-0.5 hover:border-cyan-accent/40"
                >
                  <span className="absolute left-2 top-2 z-10 rounded-full bg-surface-raised/90 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-cyan-accent">
                    Free
                  </span>
                  <Link href={`/templates/${item.slug}`} className="block">
                    <Image
                      src={t.previewImage}
                      alt={item.alt}
                      width={450}
                      height={300}
                      className="aspect-video w-full object-cover transition group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col p-3">
                    <Link
                      href={`/templates/${item.slug}`}
                      className="font-medium text-text hover:text-cyan-accent"
                    >
                      {t.name}
                    </Link>
                    <p className="mt-1 flex-1 text-xs text-text-muted">
                      {item.caption}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs font-medium">
                      <Link
                        href={`/templates/${item.slug}`}
                        className="text-text-muted hover:text-text hover:underline"
                      >
                        View template
                      </Link>
                      <Link
                        href={`/editor?template=${item.slug}`}
                        className="text-cyan-accent hover:underline"
                      >
                        Open in editor →
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
            {FEATURED_EXAMPLES.map((item) => (
              <li key={item.image}>
                <Link
                  href="/templates"
                  className="glass-card group relative block overflow-hidden rounded-xl transition-all hover:-translate-y-0.5 hover:border-cyan-accent/40"
                >
                  <span className="absolute left-2 top-2 z-10 rounded-full bg-surface-raised/90 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-text-muted">
                    Gallery only
                  </span>
                  <Image
                    src={item.image}
                    alt={item.alt}
                    width={450}
                    height={300}
                    className="aspect-video w-full object-cover transition group-hover:scale-[1.02]"
                    loading="lazy"
                  />
                  <div className="p-3">
                    <p className="font-medium text-text">{item.name}</p>
                    <p className="mt-1 text-xs text-text-muted">
                      {item.caption}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Use-case strip（保留） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Built for every Roblox genre
          </h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {USE_CASES.map((uc) => (
              <li key={uc.slug}>
                <Link
                  href={`/use-cases/${uc.slug}`}
                  className="glass-card block rounded-2xl p-6 transition-all hover:-translate-y-0.5 hover:border-cyan-accent/40"
                >
                  <h3 className="font-display text-lg font-semibold text-text">{uc.name}</h3>
                  <p className="mt-2 text-sm text-text-muted">{uc.description}</p>
                  <span className="mt-4 inline-block text-sm font-medium text-cyan-accent">See the guide →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Comparison table（保留） */}
        <section className="mx-auto w-full max-w-5xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            How we compare
          </h2>
          <div className="glass-card mt-8 overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-raised text-text">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Feature
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    {SITE_NAME}
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Bloxsmith / FigBloxUI
                  </th>
                </tr>
              </thead>
              <tbody className="text-text-muted">
                {COMPARISON.map((row) => (
                  <tr key={row.feature} className="border-t border-glass-border">
                    <th scope="row" className="px-4 py-3 font-normal text-text">
                      {row.feature}
                    </th>
                    <td className="px-4 py-3 text-cyan-accent">{row.us}</td>
                    <td className="px-4 py-3">{row.others}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ（保留，词频治理后品牌词 2 处） */}
        <section className="mx-auto w-full max-w-4xl px-6 py-16">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Frequently asked questions
          </h2>
          <p className="mt-3 max-w-3xl text-text-muted">
            Quick answers about pricing, AI generation, the Studio plugin, and
            how the Luau export pipeline works.
          </p>
          <div className="mt-8 flex flex-col gap-3">
            {HOMEPAGE_FAQ.map((item) => (
              <details
                key={item.q}
                className="glass-card rounded-xl p-5"
              >
                <summary className="cursor-pointer font-medium text-text">
                  {item.q}
                </summary>
                <p className="mt-3 text-sm text-text-muted">{item.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm text-text-muted">
            More detailed questions covered on the{" "}
            <Link href="/faq" className="text-cyan-accent hover:underline">
              full FAQ page
            </Link>
            , including pricing, refunds, and commercial use.
          </p>
        </section>

        {/* §H Final CTA（升级文案） */}
        <section className="glass-card-glow mx-auto my-12 w-[calc(100%-3rem)] max-w-5xl rounded-2xl px-6 py-16 text-center">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-text">
            Start building your Roblox GUI for free
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-text-muted">
            Free drag-and-drop editor, 13 free templates, clean Luau export,
            and 50 monthly AI credits.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/editor"
              className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary rounded-xl")}
            >
              Start Building Free
            </Link>
            <Link
              href="/pricing"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "glass-card rounded-xl",
              )}
            >
              View Pricing
            </Link>
            <Link
              href="/templates"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "glass-card rounded-xl",
              )}
            >
              Browse All 13 Free Templates
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
