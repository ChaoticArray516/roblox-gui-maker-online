import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumb, JsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";
import { SITE_URL } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { COMPARES, COMPARE_SLUGS } from "./[slug]/data";

const OG = OG_PAGES["/compare"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/compare" },
  ...buildPageOpenGraph({ url: "/compare", ...OG }), // SOP-3W-02
};

const HUB_CARD_DESCRIPTIONS: Record<string, string> = {
  "best-roblox-gui-makers":
    "A side-by-side look at browser editors, prompt-to-UI workflows, Luau export quality, and free starter libraries for Roblox developers.",
  "roblox-gui-maker-vs-bloxsmith":
    "How visual canvas editing and hand-adjustable Luau compare with an AI-first prompt workflow on real menu and HUD builds.",
  "figma-to-roblox-plugin-comparison":
    "Design-import plugin workflows versus browser-based UI building, including current availability and what each path exports to Studio.",
};

const linkClass = "text-cyan-accent underline underline-offset-4";

export default function CompareIndexPage() {
  return (
    <>
      <head>
        <JsonLd
          id="compare-collection-jsonld"
          data={{
            "@type": "CollectionPage",
            "@id": `${SITE_URL}/compare#collection`,
            name: "Roblox GUI Maker Comparisons",
            description: OG.description,
            url: `${SITE_URL}/compare`,
            isPartOf: { "@id": `${SITE_URL}/#website` },
          }}
        />
      </head>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-6 py-24">
        <Breadcrumb
          items={[
            { name: "Home", url: "/" },
            { name: "Compare", url: "/compare" },
          ]}
        />

        <header className="space-y-4">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
            Roblox GUI Maker Comparisons
          </h1>
          <p className="text-lg text-text-muted">
            Side-by-side looks at Roblox GUI tools, based on public feature
            notes and what each workflow hands you when it is time to build in
            Studio.
          </p>
          <Link href="/editor" className={cn(buttonVariants({ size: "lg" }))}>
            Try Editor Free
          </Link>
        </header>

        <ul className="flex flex-col gap-4">
          {COMPARE_SLUGS.map((slug) => {
            const compare = COMPARES[slug];
            return (
              <li key={slug}>
                <Link
                  href={`/compare/${slug}`}
                  className="block rounded-2xl border border-glass-border bg-surface p-6 transition-colors hover:border-cyan-accent/40"
                >
                  <h2 className="font-display text-xl font-semibold text-text">
                    {compare.h1}
                  </h2>
                  <p className="mt-2 text-sm text-text-muted">
                    {HUB_CARD_DESCRIPTIONS[slug] ?? compare.description}
                  </p>
                  <span className="mt-4 inline-block text-sm font-medium text-cyan-accent">
                    Read the comparison →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            What we compare, and what we leave out
          </h2>
          <p className="text-text-muted">
            Every comparison checks what a tool publicly documents and what you
            can verify in its editor or export output. We look at canvas
            control, how much of the layout becomes editable Luau, and how each
            workflow hands off to Roblox Studio. We do not publish guessed
            private metrics or roadmap promises as facts. If a feature is
            announced but not released, we say so instead of scoring it as
            available today.
          </p>
          <p className="text-text-muted">
            Our head-to-head page on{" "}
            <Link href="/compare/roblox-gui-maker-vs-bloxsmith" className={linkClass}>
              Roblox GUI Maker vs Bloxsmith
            </Link>{" "}
            applies that rule to prompt-to-UI generation and visual editing.
            Treat any single review as a starting point, because browser tools
            ship updates often. Run the same small menu or HUD through each
            candidate yourself and judge the result in a real Studio Play
            session before changing your team&apos;s workflow. Note how many clicks it takes to fix a misaligned button or adjust a color after export, because maintenance time usually costs more than the first draft. A generator that produces tidy hierarchy names and grouped containers saves hours once a UI grows past a single screen.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Free tiers, code export and trying the tools yourself
          </h2>
          <p className="text-text-muted">
            Roblox GUI Maker&apos;s free tier includes 50 AI credits per month,
            browser canvas editing, Luau export, and 13 free templates you can
            open and remix without paying. Pro is a monthly plan whose benefits
            are Everything in Free, Unlimited AI generations, and Priority
            email support; the template library stays free on every plan. Other
            tools split free credits and template access differently, which is
            why a like-for-like checklist beats a headline number alone.
          </p>
          <p className="text-text-muted">
            Code export matters just as much as speed on the canvas. Check
            whether you get readable Instance.new Luau you can maintain in
            Studio or a snippet you have to rewrite after one layout change.
            Our roundup of the{" "}
            <Link href="/compare/best-roblox-gui-makers" className={linkClass}>
              Best Roblox GUI Makers Compared (2026)
            </Link>{" "}
            compares export habits directly, and the{" "}
            <Link href="/compare/figma-to-roblox-plugin-comparison" className={linkClass}>
              Figma to Roblox plugin comparison
            </Link>{" "}
            contrasts design-import plugins with prompt-first browser editors
            so you can pick the workflow that fits your project. Also check where scripts live after export: code placed directly inside StarterGui is simple to audit, whereas hidden dependencies on external packages can surprise you later. Keep a small test place handy and paste each tool&apos;s output into the same empty folder to compare the resulting Explorer tree fairly.
          </p>
          <p className="text-text-muted">
            Before you decide on any tool, build the same three-screen menu twice and time how long revisions take on day two, not just during the first demo. Note whether padding, corner radius, and font settings survive export cleanly, and check if resizing the root frame breaks child buttons. Those small maintenance details tell you more about a GUI maker than a long feature list on a marketing page.
          </p>
        </section>

        <section className="rounded-2xl border border-glass-border bg-surface-raised p-8 text-center">
          <h2 className="font-display text-2xl font-semibold text-text">
            Want to try it yourself?
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-text-muted">
            The editor is free. Start from scratch or open{" "}
            <Link href="/templates" className={linkClass}>
              Roblox GUI templates
            </Link>
            , generate a UI from a prompt, and export Luau to Studio.
          </p>
          <Link
            href="/editor"
            className={cn(buttonVariants({ size: "lg" }), "mt-6")}
          >
            Try Editor Free
          </Link>
        </section>
      </main>
    </>
  );
}
