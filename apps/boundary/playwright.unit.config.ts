import { defineConfig } from "@playwright/test";

// Logic tests that need no browser and no server: the API client, offline cache and DTO parsing.
// Playwright's runner is used so the app needs no second test framework. No page fixture, no webServer.
process.env.EXPO_PUBLIC_API_URL = "http://api.test";

export default defineConfig({
  testDir: "unit",
  timeout: 10_000,
  workers: 1,
});
