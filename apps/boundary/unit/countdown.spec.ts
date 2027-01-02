import { expect, test } from "@playwright/test";
import { endsAt, timeLeft } from "../src/screens/server/market/shared";

test("auction countdown ticks at every length", () => {
  expect(timeLeft(0)).toBe("00:00");
  expect(timeLeft(-5000)).toBe("00:00");
  expect(timeLeft(59_001)).toBe("01:00");
  expect(timeLeft(12 * 60_000 + 9_000)).toBe("12:09");
  expect(timeLeft(4 * 3_600_000 + 12 * 60_000 + 9_000)).toBe("4:12:09");
  expect(timeLeft(2 * 86_400_000 + 4 * 3_600_000 + 12 * 60_000 + 9_000)).toBe("2d 04:12:09");
  expect(timeLeft(86_400_000)).toBe("1d 00:00:00");
});

test("end time says today, tomorrow or the date", () => {
  const now = new Date(2027, 0, 2, 10, 0).getTime();
  expect(endsAt(new Date(2027, 0, 2, 15, 45).toISOString(), now)).toMatch(/^today /);
  expect(endsAt(new Date(2027, 0, 3, 9, 0).toISOString(), now)).toMatch(/^tomorrow /);
  expect(endsAt(new Date(2027, 0, 6, 9, 0).toISOString(), now)).toMatch(/Jan/);
  expect(endsAt("nonsense", now)).toBe("");
});
