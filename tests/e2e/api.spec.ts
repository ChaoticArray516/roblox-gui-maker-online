import { test, expect } from "@playwright/test";
import { PRICING_FAQ } from "../../src/lib/pricing-faq";

test("checkout validates inputs and preserves the Pro login redirect", async ({ request }) => {
  expect((await request.get("/api/checkout")).status()).toBe(400);
  expect((await request.get("/api/checkout?productId=legacy&templateSlug=fps-hud")).status()).toBe(503);
  expect((await request.get("/api/checkout?productId=unknown")).status()).toBe(503);

  const response = await request.get("/api/checkout?productId=prod_test_pro_monthly", {
    maxRedirects: 0,
  });
  expect([302, 307]).toContain(response.status());
  expect(response.headers().location).toContain("/auth/login");
  expect(response.headers().location).toContain("next=");
});

test("pricing visible FAQ and JSON-LD are verbatim from the same source", async ({ request }) => {
  const html = await (await request.get("/pricing")).text();
  const match = html.match(/<script[^>]*id="pricing-jsonld"[^>]*>([\s\S]*?)<\/script>/);
  expect(match).not.toBeNull();
  const payload = JSON.parse(match![1]);
  const graph = Array.isArray(payload) ? payload : payload["@graph"];
  const faq = graph.find((node: { "@type": string }) => node["@type"] === "FAQPage");
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
  for (const item of PRICING_FAQ) {
    const entity = faq.mainEntity.find((question: { name: string }) => question.name === item.q);
    expect(entity?.acceptedAnswer.text).toBe(item.a);
    expect(visible).toContain(item.a);
  }
});

test("portal rejects an anonymous caller without contacting Creem", async ({ request }) => {
  const response = await request.get("/api/portal", { maxRedirects: 0 });
  expect([401, 503]).toContain(response.status());
  expect(response.headers()["content-type"]).toContain("application/json");
});

test("webhook rejects an invalid signature", async ({ request }) => {
  const response = await request.post("/api/webhooks/creem", {
    data: {},
    headers: { "creem-signature": "invalid" },
  });
  expect(response.status()).toBe(400);
});

test("anonymous AI uses the documented Mock SSE without a generation credential", async ({ request }) => {
  const response = await request.post("/api/ai/generate", {
    data: { prompt: "A simple main menu", guiType: "menu", style: "dark", device: "desktop" },
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["x-generation-id"]).toBeUndefined();
  expect(response.headers()["content-type"]).toContain("text/event-stream");
  expect(await response.text()).toContain("data: [DONE]");
});

test("AI generation validates malformed requests", async ({ request }) => {
  expect((await request.post("/api/ai/generate", { data: {} })).status()).toBe(400);
  expect((await request.post("/api/ai/generate", { data: { prompt: "" } })).status()).toBe(400);
});

test("anonymous cancel and refund remain not found", async ({ request }) => {
  const id = crypto.randomUUID();
  expect((await request.post("/api/ai/generate/cancel", { data: { generationId: id } })).status()).toBe(404);
  expect((await request.post("/api/ai/generate/refund", { data: { generationId: id } })).status()).toBe(404);
});
