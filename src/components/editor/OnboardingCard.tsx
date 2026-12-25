"use client";

/**
 * ONB-01: 编辑器首次进入三步引导条。
 *
 * localStorage "onboarded_v1" 门控：未设置时显示，
 * 点「Got it」或任一引导动作后永久消失。
 * ②步显式指路 AI 入口（藏在 Toolbar "AI" 按钮 → 侧栏 tab 两层之后，
 * 是 28/33 注册用户从未用 AI 的可见性元凶）。
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { currentPathAsNext } from "@/lib/auth-next";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "onboarded_v1";

export function OnboardingCard() {
  // 首渲染一律 null，避免 hydration 不一致；mount 后读 localStorage
  const [visible, setVisible] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      // 隐私模式等场景读不到 localStorage —— 不显示引导条
    }

    if (!isSupabaseConfigured()) {
      setLoggedIn(false);
      return;
    }
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser()
      .then(async ({ data: { user } }) => {
        if (!active) return;
        setLoggedIn(Boolean(user));
        if (!user) return;
        const { data: profile } = await supabase
          .from("profiles")
          .select("plan")
          .eq("id", user.id)
          .single();
        if (active) setIsPro(profile?.plan === "Pro");
      })
      .catch(() => {
        if (active) setLoggedIn(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
    setVisible(false);
  };

  const goAiTab = () => {
    window.dispatchEvent(
      new CustomEvent("editor-switch-tab", { detail: "ai" }),
    );
    dismiss();
  };

  return (
    <div
      aria-label="Getting started"
      className="mx-3 mt-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-cyan-accent/25 bg-surface-raised/85 px-4 py-2 text-xs text-text-muted backdrop-blur-md"
    >
      <span className="font-semibold text-text">
        {loggedIn === true ? "Get started:" : "Get started (no login required):"}
      </span>
      <span>
        ①{" "}
        <Link
          href="/templates"
          onClick={dismiss}
          className="text-cyan-accent hover:underline"
        >
          Pick {loggedIn === true ? "any of the 13 free templates" : "a free template"}
        </Link>{" "}
        or drag components
      </span>
      <span aria-hidden="true">→</span>
      <span>
        ②{" "}
        <button
          type="button"
          onClick={goAiTab}
          className="text-cyan-accent hover:underline"
        >
          Describe your UI
        </button>{" "}
        {loggedIn === true
          ? isPro
            ? "(Pro plan — unlimited AI generations)"
            : "(your first live generation is free, then 50 credits/month)"
          : "(demo mode; log in for 50 free AI credits/month and cloud save)"}
      </span>
      <span aria-hidden="true">→</span>
      <span>③ Export clean Luau for free</span>
      {loggedIn !== true && (
        <Link
          href={`/auth/login?next=${encodeURIComponent(currentPathAsNext())}`}
          onClick={(event) => {
            event.preventDefault();
            window.location.assign(event.currentTarget.href);
          }}
          className="text-cyan-accent hover:underline"
        >
          Log in to save & unlock 50 credits/mo
        </Link>
      )}
      <button
        type="button"
        onClick={dismiss}
        className="ml-auto rounded-lg border border-glass-border bg-bg/60 px-2.5 py-1 text-[11px] font-medium text-text transition-colors hover:border-white/20"
      >
        Got it
      </button>
    </div>
  );
}
