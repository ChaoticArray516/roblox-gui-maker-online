"use client";

/**
 * UPG-26: 402 AI 额度耗尽弹窗（原生 <dialog> + showModal）。
 *
 * 文案与按钮契约与既有内联卡片保持一致（editor.spec.ts 断言：
 * 标题文案、父容器内 View Pro plans 的 href 透传 upgradeUrl）。
 * 原生模态提供焦点圈禁、Esc 关闭与背景 inert；玻璃拟态仅做视觉层。
 */

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { currentPathAsNext } from "@/lib/auth-next";

interface CreditLimitModalProps {
  open: boolean;
  loggedIn: boolean;
  upgradeUrl: string;
  onClose: () => void;
}

export function CreditLimitModal({
  open,
  loggedIn,
  upgradeUrl,
  onClose,
}: CreditLimitModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="credit-limit-title"
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="credit-limit-dialog glass-card-glow w-full max-w-md rounded-2xl border border-brand-400/50 p-7 text-text"
    >
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full border border-cyan-accent/50 bg-gradient-to-br from-brand-500/35 to-cyan-accent/25 shadow-[0_0_28px_rgba(109,93,251,0.55)]">
        <Sparkles className="size-6 text-cyan-accent" />
      </div>

      {loggedIn ? (
        <div>
          <p id="credit-limit-title" className="font-display text-lg font-semibold text-text">
            You&apos;ve used all 50 monthly AI credits
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-text-muted">
            You can still edit on the canvas and export clean Luau for free, or
            view Pro ($9.99/month) for unlimited AI generations.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              className="h-10 rounded-xl border border-glass-border bg-surface-raised/90 px-4 text-sm font-medium text-text transition-colors hover:border-white/25"
            >
              Back to editor
            </button>
            <Link
              href={upgradeUrl}
              className="btn-glow-primary inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold"
            >
              View Pro plans
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <p id="credit-limit-title" className="font-display text-lg font-semibold text-text">
            You&apos;ve used all 50 free credits
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-text-muted">
            Log in to save your designs and claim monthly credits — your work
            stays in the editor.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`/auth/login?next=${encodeURIComponent(currentPathAsNext())}`}
              onClick={(event) => {
                event.preventDefault();
                try {
                  sessionStorage.setItem("pending_save_v1", "1");
                } catch {}
                window.location.assign(event.currentTarget.href);
              }}
              className="btn-glow-primary inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold"
            >
              Save My Work
            </Link>
            <Link
              href={upgradeUrl}
              className="text-sm font-semibold text-cyan-accent hover:underline"
            >
              View Pro plans
            </Link>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="mt-4 text-xs text-text-muted hover:text-text"
          >
            Back to editor
          </button>
        </div>
      )}

      <p className="mt-6 border-t border-glass-border pt-4 text-[11px] text-text-muted">
        Layouts and Luau export stay free · Pro $9.99/month · All 13 templates
        free
      </p>
    </dialog>
  );
}
