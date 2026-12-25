import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Breadcrumb, GuidesListJsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";

const OG = OG_PAGES["/guides"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/guides" },
  ...buildPageOpenGraph({ url: "/guides", ...OG }), // SOP-3W-02
};

const GUIDES = [
  {
    slug: "fix-gui-scaling",
    title: "How to Fix Roblox GUI Scaling",
    description:
      "Understand Scale vs Offset, when to use each, and how to keep your UI crisp on every device.",
    category: "Layout",
  },
  {
    slug: "uilistlayout-uigridlayout",
    title: "UIListLayout & UIGridLayout Explained",
    description:
      "Build responsive lists and grids without manual positioning. Padding, spacing, and sort order covered.",
    category: "Layout",
  },
  {
    slug: "draggable-gui",
    title: "How to Make a Draggable GUI",
    description:
      "Add drag behavior to any Frame with a short, reusable Luau snippet and clamp it to the screen.",
    category: "Scripting",
  },
];

const linkClass = "text-cyan-accent underline underline-offset-4";

export default function GuidesPage() {
  return (
    <>
      <head>
        <GuidesListJsonLd />
      </head>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-24">
        <Breadcrumb items={[{ name: "Home", url: "/" }, { name: "Guides", url: "/guides" }]} />
        <header className="space-y-4">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
            Roblox GUI Guides & Tutorials
          </h1>
          <p className="max-w-2xl text-text-muted">
            Step-by-step Studio tutorials on layout, scaling, and input behavior.
            Each guide pairs copy-paste Luau with a layout you can open and test
            in the browser editor.
          </p>
          <Link href="/editor" className={cn(buttonVariants({ size: "lg" }))}>
            Open the Editor
          </Link>
        </header>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Layout and scaling: the two things that break first
          </h2>
          <p className="text-text-muted">
            Most layout bugs come down to Scale versus Offset and a container
            that fights its children. A button sized in Offset keeps a fixed
            pixel width, which looks fine on a desktop monitor and cramped on a
            390-pixel phone. Switching width and height to Scale lets the element
            track its parent. Before changing properties one by one, read{" "}
            <Link href="/guides/fix-gui-scaling" className={linkClass}>
              How to Fix Roblox GUI Scaling
            </Link>{" "}
            for a pass over AnchorPoint, Position, and ClipsDescendants. For
            repeating rows or tile grids,{" "}
            <Link href="/guides/uilistlayout-uigridlayout" className={linkClass}>
              UIListLayout & UIGridLayout Explained
            </Link>{" "}
            covers padding, fill direction, and sort order so you stop nudging
            sibling frames by hand. Turn on Device Emulation early so you catch text overflow before a UI ever reaches a published place.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Scripting a draggable frame without a library
          </h2>
          <p className="text-text-muted">
            You do not need a UI library to let players move a window. A
            draggable frame needs InputBegan, InputChanged, and InputEnded
            handling, a start position recorded on press, and a delta applied to
            the frame Position. Clamp the result against the parent size so the
            title bar cannot be dragged off screen. Touch input differs from a
            mouse, so checking input types and disconnecting listeners on
            destroy prevents stuck drags.{" "}
            <Link href="/guides/draggable-gui" className={linkClass}>
              How to Make a Draggable GUI
            </Link>{" "}
            includes a compact LocalScript for a shop or settings window. Test it with a touch emulator as well, since finger movement sends slightly different input positions.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            What each guide assumes you already know
          </h2>
          <p className="text-text-muted">
            Each tutorial assumes you have Roblox Studio installed and can press
            Play to run a test session. You should know how to insert a ScreenGui
            into StarterGui, add a Frame or TextButton inside it, and find a
            property in the Properties window. Basic Luau reading helps too:
            variables, functions, and connecting an event with Connect. None of
            the guides assume prior experience beyond that. Code samples are
            short enough to read end to end, and property names match Studio
            exactly so you can cross-check each line as you go. If an API name looks unfamiliar, search it in the official Roblox documentation before running the snippet.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Build alongside the guide in the browser editor
          </h2>
          <p className="text-text-muted">
            Reading about padding and Scale values only goes so far; changing
            them on a live canvas makes the trade-offs obvious. Open the browser
            editor beside this tab, apply a rule to a frame, and watch spacing
            update immediately. When a guide mentions inspecting a working
            structure, start from our{" "}
            <Link href="/templates" className={linkClass}>
              Roblox GUI templates
            </Link>{" "}
            instead of an empty screen. All 13 templates are free to open and
            remix. Once the hierarchy matches what the article describes, export
            the Luau and test it inside Studio. Exporting small, single-purpose layouts keeps diffs readable when you tweak spacing again next week.
          </p>
        </section>

        <div className="flex flex-wrap gap-2">
          {["Basics", "Layout", "Scripting", "Systems"].map((cat) => (
            <span
              key={cat}
              className="rounded-full border border-glass-border bg-surface px-3 py-1 text-xs font-medium text-text-muted"
            >
              {cat}
            </span>
          ))}
        </div>

        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/guides/${guide.slug}`}
                className="flex h-full flex-col gap-3 rounded-2xl border border-glass-border bg-surface p-6 transition-colors hover:border-cyan-accent/40"
              >
                <span className="w-fit rounded-full bg-surface-raised px-2.5 py-1 text-xs font-medium text-text-muted">
                  {guide.category}
                </span>
                <h3 className="font-display text-xl font-semibold text-text">{guide.title}</h3>
                <p className="flex-1 text-sm text-text-muted">{guide.description}</p>
                <span className="text-sm font-medium text-cyan-accent">Read guide →</span>
              </Link>
            </li>
          ))}
        </ul>

        <section className="rounded-2xl border border-glass-border bg-surface-raised p-8 text-center">
          <p className="font-display text-2xl font-semibold text-text">
            Want to build alongside the guide?
          </p>
          <p className="mx-auto mt-2 max-w-lg text-text-muted">
            Open the visual editor and apply each step as you read.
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
