import { defineConfig } from "@playwright/test";

/** Signed-in flows against a real local API. Needs the web build made with EXPO_PUBLIC_API_URL and
 *  EXPO_PUBLIC_DEV_TOKEN, plus E2E_SEED (path written by `python -m dev.e2e_seed`). */
export default defineConfig({
  testDir: "e2e-api",
  timeout: 45_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:4173", viewport: { width: 390, height: 844 } },
  webServer: { command: "npx serve -s dist -l 4173", url: "http://localhost:4173", reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
