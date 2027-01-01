import { expect, test } from "@playwright/test";
import { canonicalTimeZone } from "../src/api/timezone";

// Chrome still reports legacy names such as "Asia/Calcutta"; the server image only knows the current names,
// so Play Now and Create league answered "Unknown time zone." for those players.
test("legacy zone names become their current names", () => {
  expect(canonicalTimeZone("Asia/Calcutta")).toBe("Asia/Kolkata");
  expect(canonicalTimeZone("Asia/Katmandu")).toBe("Asia/Kathmandu");
  expect(canonicalTimeZone("Asia/Saigon")).toBe("Asia/Ho_Chi_Minh");
  expect(canonicalTimeZone("Asia/Rangoon")).toBe("Asia/Yangon");
});

test("current names pass through and empty falls back to UTC", () => {
  expect(canonicalTimeZone("Asia/Kolkata")).toBe("Asia/Kolkata");
  expect(canonicalTimeZone("Europe/London")).toBe("Europe/London");
  expect(canonicalTimeZone("")).toBe("UTC");
  expect(canonicalTimeZone(undefined)).toBe("UTC");
});
