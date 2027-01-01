import { test, expect } from "@playwright/test";

// Smoke tests against the static web build in local mode (no API configured). Run: npm run build:web && npm run e2e
test("welcome renders with one primary action and no unnamed controls", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Run a (T20|cricket) club/i }).or(page.getByText(/Run a (T20|cricket) club/i).first())).toBeVisible();
  const unnamed = await page.$$eval("button:visible, [role=button]:visible, a:visible, input:visible", (els) =>
    els.filter((e) => !((e.getAttribute("aria-label") || (e as HTMLElement).innerText || (e as HTMLInputElement).placeholder || "").trim())).length);
  expect(unnamed).toBe(0);
});

test("unknown route shows an explicit not-found state", async ({ page }) => {
  await page.goto("/zzz");
  await expect(page.getByText("Page not found")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to Home" })).toBeVisible();
});

test("sign-in stays locked until the person confirms they are 13 or older", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email address").fill("smoke@example.test");
  const send = page.getByRole("button", { name: /Email me a code/i });
  await expect(send).toBeDisabled();
  await expect(page.getByText(/You must be 13 or older/i)).toBeVisible();
  await page.getByRole("checkbox", { name: /I am 13 or older/i }).check();
  await expect(send).toBeEnabled();
});

test("demo sign-in reaches club setup", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Email address").fill("smoke@example.test");
  await page.getByRole("checkbox", { name: /I am 13 or older/i }).check();
  await page.getByRole("button", { name: /Email me a code/i }).click();
  await page.locator("input:visible").first().fill("123456");
  await page.getByRole("button", { name: /Verify and continue/i }).click();
  await expect(page.getByText(/club/i).first()).toBeVisible();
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
  await expect(off.getByText(/Run a (T20|cricket) club/i).first()).toBeVisible({ timeout: 15_000 });
});
