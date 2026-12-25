import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FigmaToRobloxJsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";
import { SUPPORT_EMAIL } from "@/lib/site-config";

const OG = OG_PAGES["/figma-to-roblox"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/figma-to-roblox" },
  ...buildPageOpenGraph({ url: "/figma-to-roblox", ...OG }), // SOP-3W-02
};

const WAITLIST_EMAIL = SUPPORT_EMAIL;
const WAITLIST_SUBJECT = "Notify me when the Figma to Roblox converter launches";

const PAIN_POINTS = [
  "Manually exporting Figma layers as PNGs and re-uploading to Roblox is slow.",
  "Copying Asset IDs and recreating layouts in Studio causes drift from the design.",
  "Scale/Offset math is easy to get wrong when moving from a design tool to Roblox.",
];

const PLANNED_STEPS = [
  {
    title: "Upload your Figma design",
    body: "Paste a public Figma file URL or connect your Figma account. We read frames, components, and image layers.",
  },
  {
    title: "Auto-convert & upload assets",
    body: "Frames become ScreenGui/Frame instances, text becomes TextLabel/TextButton, and images are uploaded to your Roblox library.",
  },
  {
    title: "Import via Studio plugin",
    body: "Once the Roblox GUI Maker Studio plugin is live, pick the converted file and drop the UI into StarterGui in one click.",
  },
];

export default function FigmaToRobloxPage() {
  return (
    <>
      <head>
        <FigmaToRobloxJsonLd />
      </head>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-6 py-24">
        <header className="text-center">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-cyan-accent">
            Coming soon
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text sm:text-5xl">
            Figma to Roblox UI Converter (Coming Soon)
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-text-muted">
            The converter is not yet available. This page shows the planned workflow and what exists today. Join the waitlist for a release notice, or build and export a GUI in the free browser editor.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a
              href={`mailto:${WAITLIST_EMAIL}?subject=${encodeURIComponent(WAITLIST_SUBJECT)}`}
              className={cn(buttonVariants({ size: "lg" }))}
            >
              Join Converter Waitlist
            </a>
            <Link
              href="/editor"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }))}
            >
              Try in Editor
            </Link>
          </div>
          <p className="mx-auto mt-4 max-w-xl text-xs text-text-muted">
            Not affiliated with Figma or Roblox Corporation. The converter and
            Studio plugin are third-party tools under development.
          </p>
        </header>

        {/* Pain points */}
        <section className="rounded-2xl border border-glass-border bg-surface p-8">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text">
            Why Figma → Studio usually hurts
          </h2>
          <ul className="mt-6 flex flex-col gap-3 text-text-muted">
            {PAIN_POINTS.map((p) => (
              <li key={p}>• {p}</li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-text-muted">
            The difficult part is not only moving pixels. A usable Roblox interface also needs a sensible instance hierarchy, readable text, input events, and sizes that survive different screens. Rebuilding those decisions by hand can introduce differences between the approved design and the playable UI. The planned converter is intended to reduce that repetitive work while leaving the generated Luau available for inspection and customization.
          </p>
        </section>

        {/* Planned steps */}
        <section>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text">
            Planned workflow
          </h2>
          <ol className="mt-6 flex flex-col gap-4">
            {PLANNED_STEPS.map((step, i) => (
              <li
                key={step.title}
                className="flex gap-4 rounded-2xl border border-glass-border bg-surface p-5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-raised font-semibold text-cyan-accent">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold text-text">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm text-text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-text-muted">
            The conversion and import stages are both planned. A future <Link href="/plugin" className="text-cyan-accent hover:underline">Roblox Studio plugin (coming soon)</Link> would handle the final placement into StarterGui after review. Until those pieces ship, this workflow is documentation of the intended behavior, not an available import service.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-text">
            What you can do in the browser editor today
          </h2>
          <p className="mt-3 text-text-muted">
            You do not need to wait for automatic conversion to build the interface. Open the editor, choose a blank canvas or one of the <Link href="/templates" className="text-cyan-accent hover:underline">Roblox GUI templates</Link>, and recreate the layout with Frames, labels, buttons, images, and layout constraints. The canvas lets you tune Scale and Offset directly, so the result already uses Roblox sizing rules instead of approximating them from a screenshot.
          </p>
          <p className="mt-3 text-text-muted">
            When the layout is ready, export a LocalScript and paste it into StarterGui, or choose a Client+Server bundle for interactions that need server validation. The <Link href="/script-generator" className="text-cyan-accent hover:underline">Roblox GUI script generator</Link> can also create an initial hierarchy from a plain-text description. Every exported line remains editable, which gives you a practical path from a design reference to a working Roblox UI today.
          </p>
        </section>

        {/* Demo placeholder */}
        <section className="rounded-2xl border border-glass-border bg-surface p-8 text-center">
          <h2 className="font-display text-2xl font-semibold text-text">
            Interactive demo coming soon
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-text-muted">
            A future demo will let you inspect how frames, text, and image layers map to Roblox instances before exporting. For now, open the editor to build from scratch or use a template, then test the exported Luau in Studio at desktop and mobile sizes.
          </p>
          <Link
            href="/editor"
            className={cn(buttonVariants({ size: "lg" }), "mt-6")}
          >
            Open the Editor
          </Link>
        </section>
      </main>
    </>
  );
}
