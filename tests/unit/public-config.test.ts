import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getPublicSupabaseConfig, isSupabaseConfigured } from "../../src/lib/env";

const URL_KEY = "NEXT_PUBLIC_SUPABASE_URL";
const ANON_KEY = "NEXT_PUBLIC_SUPABASE_ANON_KEY";
const originalUrl = process.env[URL_KEY];
const originalKey = process.env[ANON_KEY];

function restoreEnv() {
  if (originalUrl === undefined) delete process.env[URL_KEY];
  else process.env[URL_KEY] = originalUrl;
  if (originalKey === undefined) delete process.env[ANON_KEY];
  else process.env[ANON_KEY] = originalKey;
}

test("accepts a complete HTTP(S) public Supabase config", () => {
  restoreEnv();
  process.env[URL_KEY] = "http://127.0.0.1:3100";
  process.env[ANON_KEY] = "test-anon";
  assert.deepEqual(getPublicSupabaseConfig(), { url: "http://127.0.0.1:3100", key: "test-anon" });
  assert.equal(isSupabaseConfigured(), true);
  restoreEnv();
});

test("rejects missing, placeholder and malformed configs", () => {
  restoreEnv();
  delete process.env[URL_KEY];
  delete process.env[ANON_KEY];
  assert.equal(getPublicSupabaseConfig(), null);

  for (const url of ["https://your-project.supabase.co", "https://example.supabase.co", "not-a-url", "ftp://example.com"]) {
    process.env[URL_KEY] = url;
    process.env[ANON_KEY] = "test-anon";
    assert.equal(getPublicSupabaseConfig(), null, url);
  }
  restoreEnv();
});

test("layout does not preconnect to an unused CDN hostname", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert(!layout.includes("https://cdn.roblox-gui-maker.online"));
});
