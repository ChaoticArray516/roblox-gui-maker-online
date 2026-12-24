import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceClient } from "@/lib/supabase/service";

/**
 * SOP-3X-10 真修（第二轮）：用户主动取消上报端点
 *
 * POST /api/ai/generate/cancel
 * body: { generationId } 或 { clientRequestId }
 *
 * clientRequestId 在生成行尚未创建时会写入 cancelled 占位，初始化 RPC 随后拒绝该请求。
 *
 * 背景：Vercel serverless 不透传客户端断连到函数 invocation——
 * ReadableStream cancel() 回调与 req.signal abort 在线上均不可靠触发
 * （第一轮 signal 方案 production 实测定性失效）。取消的确定性改由
 * DB 行状态互斥保证，不依赖传输层：
 *
 * 第一击：status='streaming' → 'cancelled'（释放首免名额；streaming 行
 *   charged 必为 false，无需退款）。与 generate 路由 settle 的
 *   `.eq("status","streaming")` 条件更新构成互斥——恰有一方命中。
 * 第二击（迟到取消：settle 已 completed+charged）→ 'refunded' + 退款
 *   （语义同 refund 端点，用户点了取消就没拿到结果的意图优先）。
 * 幂等：重复调用/匿名/非本人/免费行 → 404，零影响。
 */
export async function POST(req: NextRequest) {
  let generationId: string | undefined;
  let clientRequestId: string | undefined;
  try {
    const body = await req.json();
    generationId = typeof body?.generationId === "string" ? body.generationId : undefined;
    clientRequestId = typeof body?.clientRequestId === "string" ? body.clientRequestId : undefined;
    if (!generationId && !clientRequestId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // 匿名 404（匿名 Mock 无 generations 行，本就不该有凭证）
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: outcome, error } = await getServiceClient().rpc("cancel_generation_request", {
    p_generation_id: generationId ?? null,
    p_client_request_id: clientRequestId ?? null,
    p_user_id: user.id,
  });

  if (error) {
    if (error.message.includes("refund_rate_limited")) {
      return NextResponse.json({ error: "Too many refund requests" }, { status: 429 });
    }
    console.error("[ai/generate/cancel] atomic cancel failed:", error.message);
    return NextResponse.json(
      { error: "Cancel failed. Please contact support." },
      { status: 500 },
    );
  }
  if (outcome === "cancelled") {
    return NextResponse.json({ ok: true, cancelled: true });
  }
  if (outcome === "refunded") {
    return NextResponse.json({ ok: true, refunded: true });
  }
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}
