import { test, expect } from "@playwright/test";

// Smoke tests against the static web build in local mode (no API configured). Run: npm run build:web && npm run e2e
test("welcome renders with one primary action and no unnamed controls", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Build your team/i }).or(page.getByText(/Build your team/i).first())).toBeVisible();
  const unnamed = await page.$$eval("button:visible, [role=button]:visible, a:visible, input:visible", (els) =>
    els.filter((e) => !((e.getAttribute("aria-label") || (e as HTMLElement).innerText || (e as HTMLInputElement).placeholder || "").trim())).length);
  expect(unnamed).toBe(0);
});

test("unknown route shows an explicit not-found state", async ({ page }) => {
  await page.goto("/zzz");
  await expect(page.getByText("Page not found")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to Home" })).toBeVisible();
});

test("age confirmation is stated on the welcome screen, with no tick box", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/you confirm you are 13/i)).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
});

test("demo sign-in reaches club setup", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email address").fill("smoke@example.test");
  await page.getByRole("button", { name: /Continue with email/i }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: /Verify and continue/i }).click();
  await expect(page.getByText(/Create franchise/i).first()).toBeVisible();
});

test("no horizontal overflow at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test("service worker takes control and the shell loads offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  const off = await context.newPage();
  await off.goto("/");
  await expect(off.getByText(/Build your team/i).first()).toBeVisible({ timeout: 15_000 });
});

test("franchise steps: crest on step 1, colours and open patterns on step 2", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email address").fill("smoke@example.test");
  await page.getByRole("button", { name: /Continue with email/i }).click();
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: /Verify and continue/i }).click();
  await page.getByLabel("Manager name").fill("Alex Morgan");
  await page.getByLabel("Franchise name").fill("Harbour Hawks");
  await page.getByRole("combobox", { name: /Country/i }).fill("India");
  await page.getByRole("option", { name: /India/i }).first().click();
  await expect(page.getByRole("radiogroup", { name: /Franchise crest/i })).toBeVisible();
  await page.getByRole("radio", { name: /Royal crest/i }).first().click();
  await page.getByRole("button", { name: /^Continue$/i }).click();
  await expect(page.getByText(/Customize franchise/i).first()).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: /Jersey pattern/i })).toBeVisible();
  await page.getByRole("radio", { name: /Hoops/i }).click();
  await expect(page.getByRole("radio", { name: /Hoops, selected/i })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: /Franchise crest/i })).toHaveCount(0);
});
