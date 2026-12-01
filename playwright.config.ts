import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4399";

export default defineConfig({
  testDir: "./tests",
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  webServer: {
    command: "pnpm build && node scripts/serve-static.mjs",
    url: baseURL,
    env: { SITE_URL: process.env.SITE_URL || baseURL },
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
