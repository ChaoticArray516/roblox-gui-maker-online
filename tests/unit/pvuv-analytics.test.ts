import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layoutSource = readFileSync(new URL("../../src/app/layout.tsx", import.meta.url), "utf8");

test("root layout loads the PVUV probe with low-priority defer attributes", () => {
  const match = layoutSource.match(/<script\b[^>]*https:\/\/www\.pvuv\.ai\/f\.js[^>]*>/);
  assert.ok(match, "PVUV script tag missing from root layout");

  const tag = match[0];
  assert.match(tag, /\bsrc="https:\/\/www\.pvuv\.ai\/f\.js"/);
  assert.match(tag, /\bdata-site="62yAovfi"/);
  assert.match(tag, /\bdata-api="https:\/\/in\.pvuv\.ai"/);
  assert.match(tag, /\sdefer(?=[\s/>])/);
  assert.match(tag, /\bfetchPriority="low"/);
});

test("PVUV integration preserves GA4 and adds no custom identify calls", () => {
  assert.match(layoutSource, /<GoogleAnalytics gaId=\{GA_ID\} \/>/);
  assert.doesNotMatch(layoutSource, /identify|pvuv\(/);
});
