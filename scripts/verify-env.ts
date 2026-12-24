import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

const MANAGED_ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CREEM_API_KEY",
  "CREEM_WEBHOOK_SECRET",
  "CREEM_PRODUCT_PRO_MONTHLY",
  "OPENROUTER_API_KEY",
  "ALLOW_MOCK_AI",
] as const;

const VERCEL_REDACTED = "__VERCEL_REDACTED__";

export function loadEnvFile(path: string, markRedacted = false): void {
  const values = parseEnv(readFileSync(path, "utf8"));
  for (const key of MANAGED_ENV_KEYS) {
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else if (markRedacted && value === "") process.env[key] = VERCEL_REDACTED;
    else process.env[key] = value;
  }
}

function isVercelRedacted(value: string | undefined): boolean {
  return value === VERCEL_REDACTED;
}

function main(): void {
  const strict = process.env.REQUIRE_PRODUCTION_ENV === "true";
  if (process.env.VERCEL_ENV_FILE) loadEnvFile(process.env.VERCEL_ENV_FILE, strict);


  const errors: string[] = [];

  function keyKind(value: string | undefined): "anon" | "service_role" | "unknown" {
    if (!value) return "unknown";
    if (value.startsWith("sb_publishable_")) return "anon";
    if (value.startsWith("sb_secret_")) return "service_role";
    const parts = value.split(".");
    if (parts.length !== 3) return "unknown";
    try {
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { role?: string };
      return payload.role === "anon" || payload.role === "service_role" ? payload.role : "unknown";
    } catch {
      return "unknown";
    }
  }

  function validatePublicUrl(value: string | undefined, required: boolean) {
    if (!value) {
      if (required) errors.push("NEXT_PUBLIC_SUPABASE_URL is required");
      return;
    }
    if (isVercelRedacted(value)) return;
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        errors.push("NEXT_PUBLIC_SUPABASE_URL must use HTTP(S)");
      } else if (strict && url.protocol !== "https:") {
        errors.push("NEXT_PUBLIC_SUPABASE_URL must use HTTPS in production");
      }
      if (/your-project|your_project|example\.supabase\.co|xxx/i.test(value)) {
        errors.push("NEXT_PUBLIC_SUPABASE_URL contains a placeholder");
      }
    } catch {
      errors.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL");
    }
  }

  validatePublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL, strict);

  if (strict) {
    if (!isVercelRedacted(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && keyKind(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) !== "anon") {
      errors.push("NEXT_PUBLIC_SUPABASE_ANON_KEY must be an anon/publishable key");
    }
    if (!isVercelRedacted(process.env.SUPABASE_SERVICE_ROLE_KEY) && keyKind(process.env.SUPABASE_SERVICE_ROLE_KEY) !== "service_role") {
      errors.push("SUPABASE_SERVICE_ROLE_KEY must be a service-role/secret key");
    }
    if (!process.env.CREEM_API_KEY) errors.push("CREEM_API_KEY is required");
    if (!isVercelRedacted(process.env.CREEM_API_KEY) && process.env.CREEM_API_KEY?.startsWith("creem_test_")) {
      errors.push("CREEM_API_KEY must not use test mode in production");
    }
    if (!process.env.CREEM_WEBHOOK_SECRET) errors.push("CREEM_WEBHOOK_SECRET is required");
    if (!isVercelRedacted(process.env.CREEM_PRODUCT_PRO_MONTHLY) && !process.env.CREEM_PRODUCT_PRO_MONTHLY?.startsWith("prod_")) {
      errors.push("CREEM_PRODUCT_PRO_MONTHLY is required");
    }
    if (!process.env.OPENROUTER_API_KEY && process.env.ALLOW_MOCK_AI !== "true") {
      errors.push("OPENROUTER_API_KEY is required unless ALLOW_MOCK_AI=true");
    }
  }

  if (errors.length > 0) {
    console.error(`[verify-env] ${errors.join("; ")}`);
    process.exit(1);
  }

  console.log(`[verify-env] environment check passed${strict ? " (production)" : ""}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
