"use client";

import { useEffect } from "react";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/site-config";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-full bg-background text-foreground antialiased">
        <main data-fatal-error className="mx-auto flex w-full max-w-2xl flex-col items-start gap-5 px-6 py-24">
          <h1 className="font-display text-3xl font-semibold text-text">Something went wrong</h1>
          <p className="text-text-muted">Try this page again. If the problem continues, contact support and include the error reference.</p>
          {error.digest && <p className="text-sm text-text-muted">Reference: {error.digest}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={reset} className={cn(buttonVariants())}>Try again</button>
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>Back to home</Link>
            <a href={`mailto:${SUPPORT_EMAIL}`} className={cn(buttonVariants({ variant: "ghost" }))}>Contact support</a>
          </div>
        </main>
      </body>
    </html>
  );
}
