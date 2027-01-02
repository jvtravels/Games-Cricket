import { expect, test } from "@playwright/test";
import { countOverseas, countryName, isOverseas, natText } from "../src/ui/overseas";
import { lineupProblems, type P } from "../src/screens/server/squad/shared";

const player = (id: string, role: string, nationality: string | null): P => ({
  id, name: `A ${id}`, role, age: 25, rating: 60, potential: 70, batting: 50, bowling: 50, fielding: 50, pace_handling: 50, spin_handling: 50,
  power: 50, accuracy: 50, composure: 50, tradable: true, nationality,
});

test("overseas only when both the club country and the nationality are known and differ", () => {
  expect(isOverseas("AU", "IN")).toBe(true);
  expect(isOverseas("IN", "IN")).toBe(false);
  expect(isOverseas("AU", null)).toBe(false);
  expect(isOverseas(null, "IN")).toBe(false);
  expect(countOverseas(["a", "b", "c"], (id) => ({ a: "AU", b: "IN", c: "ZA" })[id], "IN")).toBe(2);
});

test("country names and the nationality line", () => {
  expect(countryName("BR")).toBe("Brazil");
  expect(countryName(null)).toBe("");
  expect(natText("AU", "IN")).toBe("Australia, overseas");
  expect(natText("IN", "IN")).toBe("India");
  expect(natText(null, "IN")).toBe("");
});

test("line-up check flags a fifth overseas starter, like the server", () => {
  const roles = ["Wicketkeeper", "Batter", "Batter", "Batter", "Batter", "Batter", "All-rounder", "Fast bowler", "Fast bowler", "Spinner", "Spinner"];
  const xi = roles.map((r, i) => player(`x${i}`, r, i < 5 ? "AU" : "IN"));
  const bench = [0, 1, 2, 3, 4].map((i) => player(`b${i}`, "Batter", "IN"));
  const by = new Map([...xi, ...bench].map((p) => [p.id, p]));
  const ids = xi.map((p) => p.id), bids = bench.map((p) => p.id);
  expect(lineupProblems(by, ids, bids, "IN")).toEqual(["Pick at most 4 overseas players in the XI; you have 5."]);
  expect(lineupProblems(by, ids, bids, null)).toEqual([]);
  expect(lineupProblems(by, ids, bids, "AU")).toEqual(["Pick at most 4 overseas players in the XI; you have 6."]);
});
