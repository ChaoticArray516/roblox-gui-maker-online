import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServiceClient } from "@/lib/supabase/service";

/**
 * SOP-3X-04: 解析失败退款兜底端点
 *
 * POST /api/ai/generate/refund
 * body: { generationId }
 *
 * 场景：SSE 流完整结束（服务端已结算 charged=true）但客户端 JSON.parse 失败——
 * 用户没拿到结果，额度应退回。
 *
 * 幂等：claim_generation_refund 原子认领 + 状态迁移 + 积分返还，
 * 重复调用不重复加积分；匿名/非本人/未扣费 → 404（不泄露行存在性）。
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

  // 匿名 404
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!generationId && clientRequestId) {
    const { data, error } = await getServiceClient()
      .from("generations")
      .select("id")
      .eq("user_id", user.id)
      .eq("client_request_id", clientRequestId)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: "Refund failed. Please contact support." }, { status: 500 });
    }
    generationId = data?.id;
  }
  if (!generationId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { error } = await getServiceClient().rpc("claim_generation_refund", {
    p_generation_id: generationId,
    p_user_id: user.id,
    p_reason: "ai_generate_parse_failed",
  });

  if (error) {
    if (error.message.includes("refund_rate_limited")) {
      return NextResponse.json({ error: "Too many refund requests" }, { status: 429 });
    }
    if (error.message.includes("generation_not_found") || error.message.includes("refund_not_claimable")) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    console.error("[ai/generate/refund] atomic refund failed:", error.message);
    return NextResponse.json(
      { error: "Refund failed. Please contact support." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true, refunded: 1 });
}
