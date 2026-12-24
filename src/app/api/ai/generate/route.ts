import { NextResponse, type NextRequest } from "next/server";
import {
  buildSystemPrompt,
  buildUserPrompt,
  generateMockElements,
  getOpenRouterModels,
  OPENROUTER_API_URL,
} from "@/lib/openrouter";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";
import type { AIGenerationRequest } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getServiceClient } from "@/lib/supabase/service";
import { getCreditStatus } from "@/lib/credits";
import { moderatePrompt } from "@/lib/creem-moderation";

/**
 * SOP-3F-12 + SOP-3H-08: AI 生成路由
 *
 * POST /api/ai/generate
 * Creem 合规(2026-09): 所有 prompt 先经 Creem Moderation API 筛查,
 *   deny/flag 一律 400 拦截; 已登录请求(会触达真实模型)在筛查不可用时
 *   fail closed 返回 503。匿名 Mock 不触达模型,筛查不可用时仍允许试用。
 * 认证 + 积分策略（SOP-3X-03 重构：流完成才扣 + 首免认领制）：
 *   - 未登录：直接走 Mock 流（不扣费、不落库、不拦 OpenRouter 之外的访问），保留匿名试用
 *   - 已登录 Free：首次生成免扣（generations 部分唯一索引认领制）；
 *     第 N 次先原子预留并发额度，完整输出校验通过后才 deduct_credit(1)；cancel/断网/启动失败一律不扣
 *   - 已登录 Pro：旁路扣费，直接跑 OpenRouter
 *   - 已登录但积分=0（非首免）：返回 402 + upgradeUrl
 * - 无 OPENROUTER_API_KEY 或全部模型失败时建 failed 行 + 回退 Mock 流
 *   （不扣费；回退响应不带 X-Generation-Id，客户端缺头识别 mock）
 * - 统一输出 SSE：每行 `data: <chunk>`，结束 `data: [DONE]`
 *
 * 流内容是一段 JSON 字符串（与 useEditorState.importJSON 格式一致）。
 */

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
};

function buildMockStream(req: AIGenerationRequest): ReadableStream<Uint8Array> {
  const elements = generateMockElements(req);
  const payload = JSON.stringify({
    version: "1.0",
    exportedAt: new Date().toISOString(),
    gui: {
      name: `${req.style} ${req.guiType}`,
      elements: Object.values(elements),
    },
  });

  const encoder = new TextEncoder();
  // 把 JSON 切成 32 字符块模拟流式输出
  const chunkSize = 32;

  return new ReadableStream({
    start(controller) {
      let i = 0;
      function push() {
        if (i >= payload.length) {
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
          return;
        }
        const chunk = payload.slice(i, i + chunkSize);
        controller.enqueue(encoder.encode(`data: ${chunk}\n\n`));
        i += chunkSize;
        setTimeout(push, 12);
      }
      push();
    },
  });
}

async function buildOpenRouterPayload(req: AIGenerationRequest) {
  return {
    model: getOpenRouterModels()[0] ?? "deepseek/deepseek-chat",
    messages: [
      { role: "system", content: buildSystemPrompt() },
      { role: "user", content: buildUserPrompt(req) },
    ],
    stream: true,
    temperature: 0.2,
    max_tokens: 4000,
  };
}

type StreamOutcome = "completed" | "cancelled" | "failed";

export function isValidGeneratedPayload(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as {
      gui?: { elements?: { type?: string; parentId?: string | null }[] };
    };
    return Array.isArray(parsed.gui?.elements) && parsed.gui.elements.some(
      (element) => element.type === "ScreenGui" && element.parentId === null,
    );
  } catch {
    return false;
  }
}

function createOpenRouterStream(
  upstreamBody: ReadableStream<Uint8Array> | null,
  onSettle?: (outcome: StreamOutcome) => Promise<void>,
  shouldCancel?: () => Promise<boolean>,
): ReadableStream<Uint8Array> | null {
  if (!upstreamBody) return null;
  const reader = upstreamBody.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let settled = false;
  async function settle(outcome: StreamOutcome): Promise<void> {
    if (settled) return;
    settled = true;
    try {
      await onSettle?.(outcome);
    } catch (err) {
      console.error("[ai/generate] settle failed:", err);
    }
  }

  return new ReadableStream({
    start(controller) {
      let buffer = "";
      let fullText = "";
      let readCount = 0;

      async function complete(): Promise<void> {
        if (!isValidGeneratedPayload(fullText)) {
          await settle("failed");
          controller.error(new Error("Generated payload is incomplete or invalid"));
          return;
        }
        await settle("completed");
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }

      async function pump(): Promise<void> {
        while (true) {
          if (shouldCancel && ++readCount % 5 === 0 && (await shouldCancel())) {
            await reader.cancel();
            await settle("cancelled");
            controller.close();
            return;
          }

          const { done, value } = await reader.read();
          if (done) {
            await complete();
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              await complete();
              return;
            }
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (typeof content === "string" && content.length > 0) {
                const safe = content.replace(/[\r\n]+/g, "");
                if (safe.length > 0) {
                  fullText += safe;
                  controller.enqueue(encoder.encode(`data: ${safe}\n\n`));
                }
              }
              const finishReason = parsed.choices?.[0]?.finish_reason;
              if (finishReason === "length") {
                await settle("failed");
                controller.error(new Error("Generated payload exceeded the token limit"));
                return;
              }
              if (finishReason === "stop") {
                await complete();
                return;
              }
            } catch {
              // 忽略无法解析的杂项行
            }
          }
        }
      }

      pump().catch(async (err) => {
        await settle("failed");
        controller.error(err);
      });
    },
    cancel() {
      void settle("cancelled");
      reader.cancel().catch(() => {});
    },
  });
}

async function tryOpenRouterStream(
  req: AIGenerationRequest,
  key: string,
  onSettle?: (outcome: StreamOutcome) => Promise<void>,
  shouldCancel?: () => Promise<boolean>,
): Promise<ReadableStream<Uint8Array> | null> {
  const models = getOpenRouterModels();
  const payloadBase = await buildOpenRouterPayload(req);

  for (const model of models) {
    if (shouldCancel && (await shouldCancel())) return null;
    try {
      const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
          "HTTP-Referer": SITE_URL,
          "X-Title": SITE_NAME,
        },
        body: JSON.stringify({ ...payloadBase, model }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) continue;

      const stream = createOpenRouterStream(response.body, onSettle, shouldCancel);
      if (stream) return stream;
    } catch {
      // 继续 fallback
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  let aborted = req.signal.aborted;
  let settleAbort: (() => Promise<void>) | null = null;
  req.signal.addEventListener(
    "abort",
    () => {
      aborted = true;
      if (settleAbort) {
        void settleAbort().catch((error) => {
          console.error("[ai/generate] abort settlement failed:", error);
        });
      }
    },
    { once: true },
  );

  let body: AIGenerationRequest & { clientRequestId?: string };
  try {
    body = await req.json();
    if (!body.prompt || typeof body.prompt !== "string") {
      return NextResponse.json({ error: "Missing prompt" }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 认证：未登录或公共配置缺失 → 匿名 Mock 试用（不扣费、不跑 OpenRouter）
  const user = await (async () => {
    if (!isSupabaseConfigured()) return null;
    const supabase = await createClient();
    return (await supabase.auth.getUser()).data.user;
  })();

  // Creem 合规: Moderation 前置筛查 — 在扣费/模型调用之前执行。
  // deny/flag 一律拦截; 已登录请求会触达真实模型,筛查失败时 fail closed。
  const moderation = await moderatePrompt(
    body.prompt,
    user ? `user_${user.id}` : "anonymous",
  );
  if (moderation.ok && moderation.decision !== "allow") {
    return NextResponse.json(
      {
        error: "prompt_rejected",
        message:
          "Your prompt was rejected because it violates our content policy. Please revise and try again.",
      },
      { status: 400 },
    );
  }
  if (!moderation.ok && user) {
    return NextResponse.json(
      {
        error: "moderation_unavailable",
        message:
          "Content moderation is temporarily unavailable. Please try again later.",
      },
      { status: 503 },
    );
  }

  if (!user) {
    return new Response(buildMockStream(body), { headers: SSE_HEADERS });
  }

  // ── SOP-3X-03: 已登录 = 原子初始化 + 预检只读 + 流完成才扣 ──────────────

  // 与提前取消共用用户级锁；若取消占位已存在，初始化直接终止，不触达模型。
  const service = getServiceClient();
  const clientRequestId = body.clientRequestId ?? crypto.randomUUID();
  const { data: initialized, error: initializeError } = await service
    .rpc("initialize_generation", {
      p_user_id: user.id,
      p_client_request_id: clientRequestId,
      p_prompt: body.prompt,
      p_gui_type: body.guiType,
      p_style: body.style,
      p_device: body.device,
    })
    .single();
  if (initializeError || !initialized) {
    console.error("[ai/generate] generation initialization failed:", initializeError);
    return NextResponse.json(
      { error: "Generation init failed. Please try again later." },
      { status: 500 },
    );
  }
  const initialization = initialized as {
    generation_id: string;
    claimed_free_first: boolean;
    outcome: "created" | "cancelled" | "duplicate";
  };
  if (initialization.outcome === "cancelled") {
    return NextResponse.json({ error: "Generation cancelled" }, { status: 409 });
  }
  if (initialization.outcome !== "created") {
    return NextResponse.json({ error: "Duplicate generation request" }, { status: 409 });
  }
  const generationId = initialization.generation_id;
  const isFreeFirst = initialization.claimed_free_first;

  // ② 预检只读不扣（首免与 Pro 跳过 402 判定）
  const pre = await getCreditStatus(user.id);
  if (!pre) {
    await service.rpc("fail_generation", {
      p_generation_id: generationId,
      p_user_id: user.id,
    });
    return NextResponse.json(
      { error: "Account error. Please contact support." },
      { status: 500 },
    );
  }
  if (!isFreeFirst && !pre.isPro && pre.remaining <= 0) {
    await service.rpc("fail_generation", {
      p_generation_id: generationId,
      p_user_id: user.id,
    });
    return NextResponse.json(
      {
        error: "Out of AI credits. Upgrade to Pro for unlimited generations.",
        remaining: 0,
        upgradeUrl: "/pricing",
      },
      { status: 402 },
    );
  }

  const { data: reserved, error: reserveError } = await service.rpc(
    "reserve_generation_credit",
    {
      p_generation_id: generationId,
      p_user_id: user.id,
      p_is_free_first: isFreeFirst,
    },
  );
  if (reserveError) {
    console.error("[ai/generate] credit reservation failed:", reserveError.message);
    await service.rpc("fail_generation", {
      p_generation_id: generationId,
      p_user_id: user.id,
    });
    return NextResponse.json(
      { error: "Generation init failed. Please try again later." },
      { status: 500 },
    );
  }
  if (!reserved) {
    return NextResponse.json(
      {
        error: "Out of AI credits. Upgrade to Pro for unlimited generations.",
        remaining: 0,
        upgradeUrl: "/pricing",
      },
      { status: 402 },
    );
  }

  // settled 一次性守卫保证与流尾互斥；completed 分支另有 aborted 守卫（竞态窗口按取消结算）
  let settleDone = false;

  // ④ 结算：只在完整输出校验通过后扣费；取消/失败不扣，退款统一走原子 RPC
  const settle = async (outcome: StreamOutcome): Promise<void> => {
    if (outcome === "completed" && aborted) outcome = "cancelled";
    if (settleDone) return;
    settleDone = true;

    if (outcome === "completed") {
      const { data: status, error } = await service.rpc("settle_generation", {
        p_generation_id: generationId,
        p_user_id: user.id,
        p_is_free_first: isFreeFirst,
      });
      if (error) {
        console.error("[ai/generate] atomic settlement failed:", error.message);
        await service.rpc("fail_generation", {
          p_generation_id: generationId,
          p_user_id: user.id,
        });
      } else if (status === "insufficient_credits") {
        console.warn("[ai/generate] settlement rejected: insufficient credits");
      }
      return;
    }

    if (outcome === "cancelled") {
      const { error } = await service.rpc("cancel_generation", {
        p_generation_id: generationId,
        p_user_id: user.id,
      });
      if (error) console.error("[ai/generate] atomic cancel failed:", error.message);
      return;
    }

    const { error } = await service.rpc("fail_generation", {
      p_generation_id: generationId,
      p_user_id: user.id,
    });
    if (error) console.error("[ai/generate] fail_generation failed:", error.message);
  };

  settleAbort = () => settle("cancelled");
  if (aborted) {
    await settleAbort();
    return NextResponse.json({ error: "Generation cancelled" }, { status: 409 });
  }

  const key = process.env.OPENROUTER_API_KEY;
  let stream: ReadableStream<Uint8Array> | null = null;
  const shouldCancel = async () => {
    const { data, error } = await service
      .from("generations")
      .select("status")
      .eq("id", generationId)
      .single();
    return !error && data?.status === "cancelled";
  };

  if (key) {
    stream = await tryOpenRouterStream(body, key, settle, shouldCancel);
  }

  if (!stream) {
    if (aborted || (key && (await shouldCancel()))) {
      await settle("cancelled");
      return NextResponse.json({ error: "Generation cancelled" }, { status: 409 });
    }
    // OpenRouter 启动失败 → status=failed + 不扣 + 回退 Mock（仍返回 200）
    // 不携带 X-Generation-Id——客户端缺头识别 mock 场景
    await settle("failed");
    console.warn("[ai/generate] OpenRouter failed, Mock fallback (no charge)");
    stream = buildMockStream(body);
    return new Response(stream, { headers: SSE_HEADERS });
  }

  // ⑤ 响应头携带生成 id（退款端点凭证）+ 首免标记（客户端埋点用）
  const headers: Record<string, string> = {
    ...SSE_HEADERS,
    "X-Generation-Id": generationId,
  };
  if (isFreeFirst) headers["X-Free-First"] = "1";
  return new Response(stream, { headers });
}
