import { expect, test } from "@playwright/test";
import { friendlyMessage } from "../src/api/friendly";

test("auth failures ask the person to sign in again, never show token wording", () => {
  expect(friendlyMessage(401, "Invalid or expired token.")).toBe("Your session has ended. Sign in again to continue.");
  expect(friendlyMessage(401, "Missing bearer token.")).toMatch(/Sign in again/);
});
test("server faults and rate limits get plain wording", () => {
  expect(friendlyMessage(500, undefined)).toMatch(/server had a problem/);
  expect(friendlyMessage(503, "Temporarily busy, retry.")).toMatch(/server had a problem/);
  expect(friendlyMessage(429, "x")).toMatch(/Too many requests/);
});
test("internal codes are never shown raw", () => {
  expect(friendlyMessage(409, "schedule_review")).toBe("That didn't work. Try again.");
  expect(friendlyMessage(409, undefined)).toBe("That didn't work. Try again.");
});
test("readable domain messages pass through unchanged", () => {
  expect(friendlyMessage(409, "That club name is taken.")).toBe("That club name is taken.");
  expect(friendlyMessage(422, "Request is invalid.")).toBe("Request is invalid.");
});
