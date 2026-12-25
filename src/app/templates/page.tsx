import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TemplatesListJsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";
import { TemplateBrowser } from "@/components/templates/TemplateBrowser";
import { TEMPLATES } from "@/lib/templates";
import type { FAQItem } from "@/lib/types";

export const revalidate = 3600; // ISR — keep in sync with ISR_REVALIDATE_SECONDS in @/lib/constants

const OG = OG_PAGES["/templates"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/templates" },
  ...buildPageOpenGraph({ url: "/templates", ...OG }), // SOP-3W-02
};

const templates = Object.values(TEMPLATES);

const TEMPLATES_HUB_FAQS: FAQItem[] = [
  {
    question: "Are all 13 Roblox GUI templates free?",
    answer: "Yes. All 13 templates are free to open, edit, and export as Luau.",
  },
  {
    question: "Can I customize a template before exporting?",
    answer: "Yes. Open any template in the web editor to change its colors, sizes, layout, and scripts, then export clean Luau for your game.",
  },
  {
    question: "What does each template export?",
    answer: "Each template exports clean Luau for the UI layout and its interactions. Client and server scripts are included where the template needs server-side logic.",
  },
  {
    question: "How do I add a template to Roblox Studio?",
    answer: "Open the template in the web editor, click Export, and paste the Luau into StarterGui. A Studio plugin for direct import is planned.",
  },
];

export default function TemplatesPage() {
  return (
    <>
      <head>
        <TemplatesListJsonLd faqs={TEMPLATES_HUB_FAQS} />
      </head>
      <main className="bg-ambient-mesh flex-1">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-20">
        <header className="space-y-4">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
            Roblox GUI Templates
          </h1>
          <p className="max-w-2xl text-text-muted">
            Start from a template, not a blank screen. Open any of the 13 free
            layouts in the editor, customize it, and export clean Luau.
          </p>
          <div>
            <Link
              href="/editor"
              className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary rounded-xl")}
            >
              Open the editor
            </Link>
          </div>
          <p className="glass-card max-w-2xl rounded-xl border-cyan-accent/30 px-4 py-3 text-sm text-text">
            <strong className="text-cyan-accent">Every template ships with
            REAL Luau logic</strong>{" "}
            — shop validation, inventory drag-and-drop, DataStore persistence —
            not just static visuals.
          </p>
        </header>

        <section className="max-w-3xl">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text">
            Free templates for HUD, inventory and menus
          </h2>
          <p className="mt-3 leading-7 text-text-muted">
            Pick an FPS or simulator HUD, an inventory grid, a shop, a leaderboard,
            or a menu. Each layout includes its Luau interactions and can be edited
            before export. Start with the{" "}
            <Link href="/templates/rpg-inventory" className="text-cyan-accent hover:underline">
              roblox inventory GUI template
            </Link>
            , or read the{" "}
            <Link href="/blog/top-10-free-roblox-gui-templates" className="text-cyan-accent hover:underline">
              free roblox GUI templates guide
            </Link>
            {" "}to compare common starting points.
          </p>
        </section>

        <TemplateBrowser templates={templates} />

        <section aria-labelledby="paid-bundles-heading" className="grid gap-4 sm:grid-cols-2">
          <Link href="/bundles/simulation-3-pack" className="glass-card rounded-2xl p-6 transition-colors hover:border-cyan-accent/50">
            <h2 id="paid-bundles-heading" className="font-display text-xl font-semibold text-text">Simulation 3-Template Bundle — $24.99</h2>
            <p className="mt-2 text-sm text-text-muted">Three paid templates, one-time purchase. Preview each free before buying.</p>
          </Link>
          <Link href="/bundles/all-templates" className="glass-card rounded-2xl p-6 transition-colors hover:border-cyan-accent/50">
            <h2 className="font-display text-xl font-semibold text-text">All 15 Paid Templates Bundle — $79.99</h2>
            <p className="mt-2 text-sm text-text-muted">All 15 paid templates together, once. Pro members get 30% off, not free access.</p>
          </Link>
        </section>

        {/* SOP-C: 长内容枢纽 — 模板使用指南 + 分类速查（扩字数 + 长尾） */}
        <section className="mt-4 grid gap-10 lg:grid-cols-[2fr_1fr]">
          <article className="glass-card prose prose-invert min-w-0 max-w-none rounded-2xl p-8 [&_code]:[overflow-wrap:anywhere]">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-text">
              How to use these Roblox GUI templates in Studio
            </h2>
            <p className="mt-3 text-text-muted">
              Every template in this library is a complete Roblox GUI — not a
              static mockup. Click <strong>Open in Web Editor</strong> on any
              card to load the layout into the visual editor, then export to
              StarterGui.
            </p>
            <h3 className="mt-6 font-display text-lg font-semibold text-text">
              Three ways to ship a template
            </h3>
            <ol className="mt-3 list-decimal pl-5 text-text-muted">
              <li>
                <strong className="text-text">One-click Luau export.</strong>{" "}
                Generate a clean LocalScript that builds the entire UI hierarchy
                programmatically. Paste it into <code>StarterGui</code> as a{" "}
                <code>LocalScript</code>.
              </li>
              <li>
                <strong className="text-text">Studio plugin sync (planned).</strong>{" "}
                The Roblox GUI Maker plugin is currently on the waitlist. Once
                it launches on the Creator Marketplace, click Sync in the editor
                and the GUI will land in Studio as real{" "}
                <code>ScreenGui</code>, <code>Frame</code>, and{" "}
                <code>TextButton</code> instances you can edit further.
              </li>
              <li>
                <strong className="text-text">JSON import.</strong> Save the
                template as a project JSON, share it with collaborators, and
                re-import it into any other Roblox GUI Maker workspace.
              </li>
            </ol>
            <h3 className="mt-6 font-display text-lg font-semibold text-text">
              What each template exports
            </h3>
            <p className="mt-3 text-text-muted">
              Each template exports clean Luau with Scale-based sizing and the
              event handlers for its UI: shop cards bind to{" "}
              <code>MarketplaceService:PromptProductPurchase</code>, inventories
              use drag-and-drop handlers and DataStore stubs, leaderboards read{" "}
              <code>OrderedDataStore</code>, and HUDs respond to health and input
              events. For responsive layouts, read{" "}
              <Link href="/guides/fix-gui-scaling" className="text-cyan-accent hover:underline">
                how to fix GUI scaling
              </Link>
              .
            </p>
            <h3 className="mt-6 font-display text-lg font-semibold text-text">
              Mobile, tablet, and desktop scaling
            </h3>
            <p className="mt-3 text-text-muted">
              Every template defaults to Scale-based <code>UDim2</code> sizing
              with <code>AnchorPoint</code> set on key panels. Touch targets are
              at least 44×44 px on mobile, and{" "}
              <code>UIAspectRatioConstraint</code> is applied to icons and
              square buttons so they stay sharp across viewports. Use the device
              preview toggle in the editor to verify before exporting.
            </p>
            <h3 className="mt-6 font-display text-lg font-semibold text-text">
              Editing the layout
            </h3>
            <p className="mt-3 text-text-muted">
              Once a template is open in the editor you can drag elements on the
              canvas, snap to grid, change Scale and Offset in the right-side
              properties panel, pick exact hex colors, or duplicate any element
              with <kbd>Ctrl+D</kbd>. The layer tree on the left supports
              rename, reorder, and nested grouping, so you can restructure the
              UI without breaking event bindings.
            </p>
          </article>

          <aside className="flex flex-col gap-6">
            <div className="glass-card rounded-2xl p-6">
              <h3 className="font-display text-lg font-semibold text-text">
                Browse by category
              </h3>
              <ul className="mt-4 flex flex-col gap-2 text-sm text-text-muted">
                <li>• Inventory — RPG slot grids, equipment panels</li>
                <li>• Menu — main menu, obby start screens, settings</li>
                <li>• Shop — gamepass, dev product, pet hatching</li>
                <li>• HUD — FPS, simulator, mobile-first</li>
                <li>• Leaderboard — OrderedDataStore powered top-10</li>
                <li>• Health Bar — tweened damage feedback</li>
                <li>• Loading Screen — progress bar with tips</li>
                <li>• Dialogue — typewriter text, branching choices</li>
                <li>• Settings — toggles, sliders, keybind panels</li>
                <li>• Rewards — daily claim, streak counters</li>
              </ul>
            </div>
            <div className="glass-card rounded-2xl border-cyan-accent/30 p-6">
              <h3 className="font-display text-lg font-semibold text-text">
                Need a specific UI?
              </h3>
              <p className="mt-2 text-sm text-text-muted">
                Describe it in plain English in the AI panel and the generator
                will scaffold a custom Roblox GUI in seconds — editable on the
                canvas afterwards.
              </p>
              <Link
                href="/editor"
                className="mt-4 inline-flex text-sm font-medium text-cyan-accent hover:underline"
              >
                Generate a custom GUI →
              </Link>
            </div>
          </aside>
        </section>

        {/* SOP-3K-07: screen-gui-generator section（P2 词：roblox screen gui generator） */}
        <section className="glass-card rounded-2xl p-8">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text">
            Roblox ScreenGui generator
          </h2>
          <p className="mt-3 max-w-3xl text-text-muted">
            Need a ScreenGui from scratch instead of a template? The editor
            generates one from a prompt. Describe the layout - main menu, HUD,
            inventory - and get a ScreenGui with Frames, TextLabels, and
            TextButtons wired up, ready to paste into StarterGui.
          </p>
          <Link
            href="/editor"
            className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary mt-6 rounded-xl")}
          >
            Generate a ScreenGui
          </Link>
        </section>

        <section aria-labelledby="templates-faq-heading">
          <h2
            id="templates-faq-heading"
            className="font-display text-2xl font-semibold tracking-tight text-text"
          >
            Frequently asked questions
          </h2>
          <div className="mt-6 flex flex-col gap-3">
            {TEMPLATES_HUB_FAQS.map((faq) => (
              <details
                key={faq.question}
                className="glass-card rounded-xl p-4"
              >
                <summary className="cursor-pointer font-medium text-text">
                  {faq.question}
                </summary>
                <p className="mt-3 text-sm leading-7 text-text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA band */}
        <section className="glass-card-glow rounded-2xl p-8 text-center">
          <h2 className="font-display text-2xl font-semibold text-text">
            Need something custom?
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-text-muted">
            Build any Roblox GUI from scratch in our visual editor — then export
            clean Luau in one click.
          </p>
          <Link
            href="/editor"
            className={cn(buttonVariants({ size: "lg" }), "btn-glow-primary mt-6 rounded-xl")}
          >
            Open the editor
          </Link>
          <p className="mt-4 text-sm text-text-muted">
            Return to <Link href="/" className="text-cyan-accent hover:underline">Roblox GUI maker</Link>
            {" "}to generate a custom layout from a prompt.
          </p>
        </section>
      </div>
      </main>
    </>
  );
}
