import { expect, test } from "@playwright/test";
import { MatchAnalysis, MatchHistoryItem } from "../src/api/client";
import { cacheable } from "../src/api/offline";
import fixture from "./fixtures/analysis-v1.json";

// A real analysis-v1 payload from the backend test database (fictional generated names).
const sample: any = fixture;

test("a full analysis-v1 payload parses and its totals reconcile", () => {
  const a = MatchAnalysis.parse(sample);
  expect(a.detail).toBe("full");
  for (const i of a.innings) {
    expect(i.batters.reduce((t, b) => t + b.runs, 0) + i.extras).toBe(i.runs);
    expect(i.progression.at(-1)?.total).toBe(i.runs);
    expect(i.fall_of_wickets).toHaveLength(i.wickets);
  }
  expect(a.innings[1].target).toBe(a.innings[0].runs + 1);
});

test("nothing private reaches the client: no seed, origin or opponent intents", () => {
  const body = JSON.stringify(sample);
  for (const k of ['"seed"', '"origin"', "bat_intent", "bowl_intent"]) expect(body).not.toContain(k);
});

test("a totals-only match (no ball-by-ball record) still parses", () => {
  const t = structuredClone(sample);
  t.detail = "totals"; t.turning_points = [];
  for (const i of t.innings) { i.extras_detail = null; i.fall_of_wickets = []; i.partnerships = []; i.progression = []; i.target = null; i.bowlers.forEach((b: Record<string, unknown>) => { b.dots = null; b.wides = null; b.no_balls = null; }); }
  expect(MatchAnalysis.parse(t).detail).toBe("totals");
});

test("history rows carry which analysis is available", () => {
  const row = { id: "f", season_id: "s", stage: "league", round: 1, home_club_id: "h", away_club_id: "a", home_name: "H", away_name: "A", scheduled_at: "2027-01-01T00:00:00Z", status: "completed", league_name: "L", analysis: "full" };
  expect(MatchHistoryItem.parse(row).analysis).toBe("full");
  expect(() => MatchHistoryItem.parse({ ...row, analysis: "maybe" })).toThrow();
});

test("finished-match reads are kept for offline reading", () => {
  expect(cacheable("GET", "/fixtures/abc-1/analysis")).toBe(true);
  expect(cacheable("GET", "/me/matches")).toBe(true);
  expect(cacheable("GET", "/me/matches?before=2027-01-01")).toBe(true);
  expect(cacheable("POST", "/fixtures/abc-1/analysis")).toBe(false);
});
