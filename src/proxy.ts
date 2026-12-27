import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isCrawlerPageRequest, reportCrawlerHitToPvuv } from "@/lib/pvuv-crawler";

/**
 * SOP-3H-02 / SOP-3U-06: 根 proxy（Next 16 约定，原 middleware 已弃用改名）
 *
 * /dashboard/* 走 session 刷新 + 未登录守卫；其余路径仅做 PVUV 爬虫命中异步上报，
 * 公开 SSG 营销页绝不调用 updateSession。
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return await updateSession(request);
  }

  const ua = request.headers.get("user-agent") ?? "";
  if (
    process.env.PVUV_SITE &&
    process.env.PVUV_INGEST_TOKEN &&
    isCrawlerPageRequest({ method: request.method, ua, path: pathname })
  ) {
    const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    event.waitUntil(reportCrawlerHitToPvuv({ ua, path: pathname, ip }));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
