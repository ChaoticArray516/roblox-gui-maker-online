import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/env-missing.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report-missing-env", open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3101",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "pnpm build && pnpm start -p 3101",
    url: "http://127.0.0.1:3101",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_DIST_DIR: ".next-missing-env",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      NEXT_PUBLIC_GA_ID: "",
      OPENROUTER_API_KEY: "",
      CREEM_API_KEY: "",
      CREEM_WEBHOOK_SECRET: "test-webhook-secret",
      CREEM_PRODUCT_PRO_MONTHLY: "prod_test_pro_monthly",
    },
  },
});
