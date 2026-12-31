import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:4173", viewport: { width: 390, height: 844 } },
  webServer: { command: "npx serve -s dist -l 4173", url: "http://localhost:4173", reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
