import { expect, test } from "@playwright/test";
import { resultLine } from "../src/api/result";

// The engine stores only the margin ("3 wickets", "12 runs"). Shown alone it does not say who won.

test("a margin names the winner", () => {
  expect(resultLine("3 wickets", "RR")).toBe("RR won by 3 wickets");
  expect(resultLine("12 runs", "Goa Lanterns")).toBe("Goa Lanterns won by 12 runs");
});

test("a margin of one is singular", () => {
  expect(resultLine("1 wickets", "RR")).toBe("RR won by 1 wicket");
  expect(resultLine("1 runs", "RR")).toBe("RR won by 1 run");
});

test("other results are shown as they are", () => {
  expect(resultLine("Super Over", "RR")).toBe("Super Over");
  expect(resultLine("3 wickets", null)).toBe("3 wickets");
  expect(resultLine(null, "RR")).toBeNull();
});
