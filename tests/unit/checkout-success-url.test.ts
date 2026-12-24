import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("checkout success URL stays on the current deployment origin", () => {
  const route = readFileSync("src/app/api/checkout/route.ts", "utf8");
  assert(route.includes('successUrl: new URL("/dashboard?checkout=success", req.url).toString(),'));
});
