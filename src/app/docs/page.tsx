import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Breadcrumb, DocsJsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";

const OG = OG_PAGES["/docs"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/docs" },
  ...buildPageOpenGraph({ url: "/docs", ...OG }), // SOP-3W-02
};

const DOC_HEADLINE = "Roblox GUI Maker Docs";
const DOC_INTRO =
  "Docs for the Roblox GUI Maker editor: quick start, canvas and export options, AI prompt tips, and template development. The Studio plugin and Figma import are Planned features and are not available today.";

const DOCS = [
  {
    slug: "quick-start",
    title: "Quick Start",
    description: "Create your first GUI in under five minutes.",
  },
  {
    slug: "editor-guide",
    title: "Editor Guide",
    description: "Learn the canvas, layers, properties, and export options.",
  },
  {
    slug: "plugin-guide",
    title: "Plugin Guide",
    description:
      "Planned Studio plugin workflow: how importing saved browser projects into StarterGui will work after Marketplace review.",
    badge: "Planned",
  },
  {
    slug: "ai-generation-api",
    title: "AI Generation API",
    description: "How the AI endpoint works and how to shape prompts.",
  },
  {
    slug: "figma-import-guide",
    title: "Figma Import Guide",
    description:
      "Planned Figma import workflow for turning design frames into Roblox GUI objects once the converter ships.",
    badge: "Planned",
  },
  {
    slug: "template-developer-guide",
    title: "Template Developer Guide",
    description: "Build templates that others can reuse.",
  },
];

const linkClass = "text-cyan-accent underline underline-offset-4";

export default function DocsPage() {
  return (
    <>
      <head>
        <DocsJsonLd headline={DOC_HEADLINE} description={DOC_INTRO} />
      </head>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-24">
        <Breadcrumb items={[{ name: "Home", url: "/" }, { name: "Docs", url: "/docs" }]} />
        <header className="space-y-4">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
            {DOC_HEADLINE}
          </h1>
          <p className="max-w-2xl text-text-muted">{DOC_INTRO}</p>
          <Link href="/editor" className={cn(buttonVariants({ size: "lg" }))}>
            Open Editor
          </Link>
        </header>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Editor basics: canvas, layers, properties and export
          </h2>
          <p className="text-text-muted">
            Start in the canvas: it is where every Frame, TextLabel, and button
            sits inside a visible hierarchy. The{" "}
            <Link href="/docs/quick-start" className={linkClass}>
              Quick Start
            </Link>{" "}
            walks through creating a project, adding a container, and placing
            your first control. Layers behave much like a Studio Explorer tree,
            so renaming them early keeps scripts easier to follow. Select a
            layer to edit Position, Size, AnchorPoint, and corner rounding, and
            watch the preview update immediately.
          </p>
          <p className="text-text-muted">
            Keep one ScreenGui per menu or HUD instead of nesting unrelated panels under one giant frame. Use UIStroke and UICorner sparingly so exported properties stay easy to audit, and check ZIndex behavior whenever two windows overlap during a Play test.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            What each export option gives you
          </h2>
          <p className="text-text-muted">
            Export turns your canvas hierarchy into Luau that Studio can run. A
            LocalScript for StarterGui builds Frames and controls with explicit
            Instance.new calls, sets properties in a predictable order, and
            parents each child after its values are set. Before pasting output
            into Studio, check the{" "}
            <Link href="/docs/editor-guide" className={linkClass}>
              Editor Guide
            </Link>{" "}
            for notes on which dimensions were written as Scale and which stayed
            Offset, so your layout resizes cleanly on phone and tablet screens.
          </p>
          <p className="text-text-muted">
            Exported Luau uses standard Instance constructors rather than proprietary modules, which means you can delete a frame in Studio or edit a script by hand without breaking an import link back to the browser project.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Template development: how a template is structured
          </h2>
          <p className="text-text-muted">
            A reusable template has a clear ScreenGui root, descriptive instance
            names, and Luau that assumes little about the place file. Use Scale
            for outer containers, group decorative colors in shared values, and
            avoid scripts tied to one camera angle. The{" "}
            <Link href="/docs/template-developer-guide" className={linkClass}>
              Template Developer Guide
            </Link>{" "}
            explains folder conventions and metadata fields. All 13 templates
            in the gallery are free to remix, so you can open one and compare
            its hierarchy against these rules before publishing your own kit.
          </p>
          <p className="text-text-muted">
            Document which script owns state changes, especially for buttons that fire RemoteEvents to the server. Keeping client visuals in a LocalScript and currency checks on the server prevents exploits and makes templates safer to share with other builders.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Plugin and Figma import: current status
          </h2>
          <p className="text-text-muted">
            Two entries in this documentation describe features that are still
            in development, not tools you can install today. The Roblox Studio
            plugin and Figma import are both Planned, and their cards carry a
            Planned badge. The plugin page sketches a future import path into
            StarterGui after Creator Marketplace review; the Figma page outlines
            planned frame mapping. Neither feature is live yet. For walkthroughs
            that work right now, visit the{" "}
            <Link href="/blog" className={linkClass}>
              Roblox GUI Maker blog
            </Link>{" "}
            for tutorials on layout and Luau export in the browser editor.
          </p>
          <p className="text-text-muted">
            We will update both pages and remove the Planned badges once each feature passes review and is enabled for all accounts. Until then, treat any install or conversion steps in those drafts as a preview of the planned workflow.
          </p>
        </section>

        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {DOCS.map((doc) => (
            <li key={doc.slug}>
              <Link
                href={`/docs/${doc.slug}`}
                className="flex h-full flex-col gap-2 rounded-2xl border border-glass-border bg-surface p-6 transition-colors hover:border-cyan-accent/40"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-semibold text-text">{doc.title}</h2>
                  {doc.badge && (
                    <span className="rounded-full bg-surface-raised px-2.5 py-0.5 text-xs font-medium text-cyan-accent">
                      {doc.badge}
                    </span>
                  )}
                </div>
                <p className="flex-1 text-sm text-text-muted">{doc.description}</p>
                <span className="text-sm font-medium text-cyan-accent">Read →</span>
              </Link>
            </li>
          ))}
        </ul>

        <section className="rounded-2xl border border-glass-border bg-surface-raised p-8 text-center">
          <h2 className="font-display text-2xl font-semibold text-text">
            Stuck?
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-text-muted">
            Open the editor and try the features hands-on, or browse the FAQ.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/editor" className={cn(buttonVariants({ size: "lg" }))}>
              Open Editor
            </Link>
            <Link
              href="/faq"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }))}
            >
              Visit FAQ
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
