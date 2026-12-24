"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { currentPathAsNext } from "@/lib/auth-next";

/**
 * SOP-3H-03: Header 账户入口（Client island）
 *
 * Header 本身是 Server Component（SSG 页面静态预渲染不动）。
 * 本组件在客户端 hydrate 后读取 session：
 *   - 已登录：显示 Dashboard 链接 + Sign out
 *   - 未登录：显示 Log in 链接
 * 初次渲染（SSR/首屏）显示 Log in 占位，避免 hydration mismatch。
 */
export function AccountMenu() {
  const [loggedIn, setLoggedIn] = useState(false);
  // SOP-3X-13 P1-3：实测修正版——施工图原案（useState 惰性初始化带参）在 SSR 页不成立：
  // ① React hydration 不打补丁不匹配的属性，SSR 裸链永久残留；
  // ② 惰性初值与 mount effect 同值 → setState bail-out，DOM 永不更新（fiber 实测定案）。
  // 因此回到「SSR 裸链 + effect 落参」 proven 路径，并加 pathname 依赖：
  // AccountMenu 随 layout 跨页存活，[] 依赖会在客户端导航后留下陈旧 next——
  // pathname 变化即重算（中键新开 tab/右键复制在导航后仍拿到当前页回跳）。
  // onClick 点击时现算保留（最终兜底），三保险。
  const pathname = usePathname();
  const [loginHref, setLoginHref] = useState("/auth/login");

  useEffect(() => {
    setLoginHref(`/auth/login?next=${encodeURIComponent(currentPathAsNext())}`);
    if (!isSupabaseConfigured()) {
      setLoggedIn(false);
      return;
    }
    const supabase = createClient();
    supabase.auth.getUser()
      .then(({ data: { user } }) => {
        setLoggedIn(!!user);
      })
      .catch(() => {
        setLoggedIn(false);
      });
  }, [pathname]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // SOP-3U-02: 整页跳转，绕开客户端路由（CSR bailout 页发起的 transition 会悬挂）
    window.location.assign("/auth/login");
  }

  if (!loggedIn) {
    // SOP-3U-02/04: next 透传 + 整页跳转兜底（Link 保留语义，点击时 preventDefault 接管）
    return (
      <Link
        href={loginHref}
        onClick={(e) => {
          e.preventDefault();
          window.location.assign(
            `/auth/login?next=${encodeURIComponent(currentPathAsNext())}`,
          );
        }}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
      >
        Log in
      </Link>
    );
  }

  return (
    <div className="hidden items-center gap-2 md:flex">
      <Link
        href="/dashboard"
        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
      >
        Dashboard
      </Link>
      <button
        onClick={handleSignOut}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
      >
        Sign out
      </button>
    </div>
  );
}
