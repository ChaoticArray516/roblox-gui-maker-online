import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Breadcrumb, BlogListJsonLd, buildPageOpenGraph } from "@/components/seo";
import { OG_PAGES } from "@/lib/og-pages";

const OG = OG_PAGES["/blog"];

export const metadata: Metadata = {
  title: OG.title,
  description: OG.description,
  alternates: { canonical: "/blog" },
  ...buildPageOpenGraph({ url: "/blog", ...OG }), // SOP-3W-02
};

const POSTS = [
  {
    slug: "best-roblox-ui-maker-no-coding",
    headline: "The Best Roblox UI Maker Without Coding in 2026",
    description:
      "Compare the top visual Roblox UI builders and see why a controllable AI editor beats black-box generators.",
    category: "Comparison",
    datePublished: "2026-06-20",
    dateModified: "2026-06-20",
  },
  {
    slug: "convert-figma-to-roblox-studio-ui",
    headline: "Figma to Roblox Studio UI Converter — Coming Soon",
    description:
      "What the planned Figma-to-Roblox converter will do: frame mapping, asset upload, Scale/Offset conversion, and Studio plugin import.",
    category: "News",
    datePublished: "2026-06-20",
    dateModified: "2026-06-20",
  },
  {
    slug: "top-10-free-roblox-gui-templates",
    headline: "Top 10 Free Roblox GUI Templates for Your Game",
    description:
      "The best free templates for inventories, shops, HUDs, and leaderboards — all with real Luau logic.",
    category: "Templates",
    datePublished: "2026-06-20",
    dateModified: "2026-06-20",
  },
];

const linkClass = "text-cyan-accent underline underline-offset-4";

export default function BlogPage() {
  return (
    <>
      <head>
        <BlogListJsonLd posts={POSTS} />
      </head>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-24">
        <Breadcrumb items={[{ name: "Home", url: "/" }, { name: "Blog", url: "/blog" }]} />
        <header className="space-y-4">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-text">
            Roblox GUI Tutorials & Blog
          </h1>
          <p className="max-w-2xl text-text-muted">
            Practical walkthroughs on building Roblox interfaces, reading template
            Luau, fixing layout bugs on small screens, and tracking planned Studio
            tools honestly.
          </p>
          <Link href="/editor" className={cn(buttonVariants({ size: "lg" }))}>
            Try Editor Free
          </Link>
        </header>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Start here: build a Roblox GUI from scratch
          </h2>
          <p className="text-text-muted">
            New to Roblox UI? Start with a single ScreenGui and one clear goal,
            such as a main menu or a small HUD. Our guide on{" "}
            <Link href="/blog/how-to-create-roblox-gui" className={linkClass}>
              how to create a Roblox GUI
            </Link>{" "}
            walks through Frame hierarchy, UDim2 sizing, anchoring, and the
            LocalScripts that make buttons respond. You will see why a label
            inherits layout rules from its parent, how clear instance names keep
            scripts readable, and where StarterGui fits during Play tests. Once
            the basics click, rebuilding the same layout in the browser editor
            lets you compare hand-set properties against a visual canvas. Keep each screen focused on one task so players read it at a glance mid-match.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Templates and UI kits, with code you can read
          </h2>
          <p className="text-text-muted">
            A template is easiest to judge by reading what sits behind it. Our{" "}
            <Link href="/templates" className={linkClass}>
              free Roblox GUI templates
            </Link>{" "}
            cover 13 kits for inventories, shops, HUDs, leaderboards, and menus,
            and every one of them is free. Open a kit, inspect the Frame tree,
            check the UIListLayout or UIGridLayout settings, and read the scripts
            before changing a color or font. Each template ships real Luau rather
            than a static mockup, so you can trace button events line by line.
            Reusing a tested skeleton also cuts down the small alignment mistakes
            that slow down a first build. Check the card notes below for a template roundup and a no-code builder comparison before picking a starting layout.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Scaling, layout and things that break on phones
          </h2>
          <p className="text-text-muted">
            A GUI that looks neat on a desktop monitor can spill off a phone or
            overlap the Roblox top bar on a tablet. Most of these defects trace
            back to mixing Offset with Scale on the same axis, forgetting
            AnchorPoint when centering a modal, or turning on ClipsDescendants at
            the wrong level. Our write-up of{" "}
            <Link href="/blog/roblox-gui-scaling-problems" className={linkClass}>
              Roblox GUI scaling problems
            </Link>{" "}
            shows concrete fixes and explains how UIScale and safe areas change
            the result. For broader layout habits and reusable Luau patterns,
            browse our{" "}
            <Link href="/guides" className={linkClass}>
              Roblox GUI guides
            </Link>
            .
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border border-glass-border bg-surface p-6">
          <h2 className="font-display text-2xl font-semibold text-text">
            Figma, plugins and what is still coming
          </h2>
          <p className="text-text-muted">
            Two topics on this blog describe tools that are not shipped yet, and
            we label them plainly instead of implying they work today. The Roblox
            Studio plugin workflow is Planned: its article explains how importing
            saved browser projects into StarterGui should work once the plugin
            clears Creator Marketplace review. The Figma to Roblox converter is
            also Planned and marked Coming soon on its card below. That piece
            covers the planned mapping for frames, text styles, and image assets,
            including Scale and Offset conversion. Until either tool passes
            review, the browser editor and direct Luau export cover the full
            build-and-ship loop without a plugin install. We update those two notes as review milestones land rather than quietly rewriting what was promised.
          </p>
        </section>

        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {POSTS.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="flex h-full flex-col gap-3 rounded-2xl border border-glass-border bg-surface p-6 transition-colors hover:border-cyan-accent/40"
              >
                <div className="flex flex-wrap gap-2">
                  <span className="w-fit rounded-full bg-surface-raised px-2.5 py-1 text-xs font-medium text-text-muted">
                    {post.category}
                  </span>
                  {post.slug === "convert-figma-to-roblox-studio-ui" && (
                    <span className="w-fit rounded-full bg-surface-raised px-2.5 py-1 text-xs font-medium text-cyan-accent">
                      Coming soon
                    </span>
                  )}
                </div>
                <h3 className="font-display text-xl font-semibold text-text">{post.headline}</h3>
                <p className="flex-1 text-sm text-text-muted">{post.description}</p>
                <time className="text-xs text-text-muted" dateTime={post.datePublished}>
                  {post.datePublished}
                </time>
              </Link>
            </li>
          ))}
        </ul>

        <section className="rounded-2xl border border-glass-border bg-surface-raised p-8 text-center">
          <p className="font-display text-2xl font-semibold text-text">
            Build faster with AI
          </p>
          <p className="mx-auto mt-2 max-w-lg text-text-muted">
            Try the editor and generate a custom Roblox GUI from a text prompt.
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
