import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { loadEnvFile } from "../../scripts/verify-env";

const KEY = "NEXT_PUBLIC_SUPABASE_URL";
const MOCK_KEY = "ALLOW_MOCK_AI";
const original = process.env[KEY];
const originalMock = process.env[MOCK_KEY];

test("pulled deployment env file overrides stale shell values", () => {
  const directory = mkdtempSync(join(tmpdir(), "verify-env-"));
  const file = join(directory, "production.env");

  try {
    writeFileSync(file, `${KEY}="https://pulled-project.supabase.co"\n`);
    process.env[KEY] = "https://stale-project.supabase.co";
    process.env[MOCK_KEY] = "true";
    loadEnvFile(file);
    assert.equal(process.env[KEY], "https://pulled-project.supabase.co");
    assert.equal(process.env[MOCK_KEY], undefined);
  } finally {
    if (original === undefined) delete process.env[KEY];
    else process.env[KEY] = original;
    if (originalMock === undefined) delete process.env[MOCK_KEY];
    else process.env[MOCK_KEY] = originalMock;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("deployment validates the Vercel production pull output", () => {
  const script = readFileSync("scripts/deploy.sh", "utf8");
  assert(script.includes('VERCEL_ENV_FILE="$WORKSPACE_DIR/.vercel/.env.production.local"'));
  assert(!script.includes('VERCEL_ENV_FILE="$WORKSPACE_DIR/.env.local"'));
});

test("redacted production secrets pass presence checks without weakening missing-key failures", () => {
  const directory = mkdtempSync(join(tmpdir(), "verify-env-redacted-"));
  const file = join(directory, "production.env");
  const redactedKeys = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "CREEM_API_KEY",
    "CREEM_WEBHOOK_SECRET",
    "CREEM_PRODUCT_PRO_MONTHLY",
  ];
  writeFileSync(file, `${redactedKeys.map(key => `${key}=""`).join("\n")}\nOPENROUTER_API_KEY="test-openrouter"\n`);

  try {
    const result = spawnSync(process.execPath, ["--import", "tsx", "scripts/verify-env.ts"], {
      env: { ...process.env, VERCEL_ENV_FILE: file, REQUIRE_PRODUCTION_ENV: "true" },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);

    writeFileSync(file, redactedKeys.filter(key => key !== "CREEM_API_KEY").map(key => `${key}=""`).join("\n"));
    const missing = spawnSync(process.execPath, ["--import", "tsx", "scripts/verify-env.ts"], {
      env: { ...process.env, VERCEL_ENV_FILE: file, REQUIRE_PRODUCTION_ENV: "true" },
      encoding: "utf8",
    });
    assert.notEqual(missing.status, 0);
    assert(missing.stderr.includes("CREEM_API_KEY is required"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
