import { defineConfig } from "@playwright/test";

const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests/e2e",
  // The Linux runner renders WebGL in software. Run one browser test at a time.
  workers: ci ? 1 : undefined,
  timeout: ci ? 90_000 : 30_000,
  expect: { timeout: ci ? 15_000 : 5_000 },
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "node scripts/serve-static.mjs",
    port: 4173,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
