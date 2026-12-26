"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const NAV = [
  { label: "Overview", href: "/dashboard" },
  { label: "Projects", href: "/dashboard/projects" },
  { label: "Billing", href: "/dashboard/billing" },
];

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
              active
                ? "border border-brand-400/50 bg-brand-500/15 text-text shadow-[0_0_20px_-6px_rgba(109,93,251,0.55)]"
                : "border border-transparent text-text-muted hover:bg-surface-raised/60 hover:text-text",
            )}
          >
            {active && (
              <span
                aria-hidden
                className="absolute -left-2 top-2 bottom-2 w-1 rounded-full bg-cyan-accent shadow-[0_0_10px_#22D3EE]"
              />
            )}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
