import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testIgnore: "**/env-missing.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", testIgnore: ["**/cross-browser.spec.ts", "**/env-missing.spec.ts"], use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", testMatch: "**/cross-browser.spec.ts", testIgnore: "**/env-missing.spec.ts", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", testMatch: "**/cross-browser.spec.ts", testIgnore: "**/env-missing.spec.ts", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chrome", testMatch: "**/cross-browser.spec.ts", testIgnore: "**/env-missing.spec.ts", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "pnpm build && pnpm start -p 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_DIST_DIR: ".next-test",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3100",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
      NEXT_PUBLIC_GA_ID: "",
      OPENROUTER_API_KEY: "",
      CREEM_API_KEY: "",
      CREEM_WEBHOOK_SECRET: "test-webhook-secret",
      CREEM_PRODUCT_PRO_MONTHLY: "prod_test_pro_monthly",
    },
  },
});
