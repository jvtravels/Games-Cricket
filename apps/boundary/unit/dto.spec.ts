import { expect, test } from "@playwright/test";
import { Live, MarketCriteria, MyCommand, SavedSearch, SupportReportList } from "../src/api/client";

test.describe("saved search criteria are parsed, not cast", () => {
  const base = { id: "s1", name: "Openers", new_count: 0, match_count: 3, created_at: "2027-01-01T00:00:00Z", last_seen_at: "2027-01-01T00:00:00Z" };

  test("the server's full dump (nulls for unset fields) becomes a clean criteria object", () => {
    const s = SavedSearch.parse({ ...base, criteria: { role: "Opener", age_min: null, age_max: 30, rating_min: null, status: "all", source: "peer", fit: false, sort: "rating_desc" } });
    expect(s.criteria).toEqual({ role: "Opener", age_max: 30, status: "all", source: "peer", fit: false, sort: "rating_desc" });
  });

  test("unknown keys are dropped and a malformed field is ignored instead of breaking the list", () => {
    const s = SavedSearch.parse({ ...base, criteria: { role: "Opener", age_max: "thirty", sort: "sideways", extra: 1 } });
    expect(s.criteria).toEqual({ role: "Opener" });
  });

  test("criteria that is not an object parses to an empty search", () => {
    expect(SavedSearch.parse({ ...base, criteria: "nope" }).criteria).toEqual({});
    expect(MarketCriteria.parse({})).toEqual({});
  });
});

test.describe("live my_command is parsed, not cast", () => {
  const live = {
    fixture_id: "f1", status: "live", over_no: 3, window_ends_at: "2027-01-01T00:00:18Z", server_time: "2027-01-01T00:00:00Z", innings: 1, my_side: "bat",
    score: { runs: 20, wickets: 1, balls: 18, target: null }, bowlers: [], batters: [], impact: null, last_over: null,
    toss: { winner_club_id: "c1", can_choose: false, pitch: "flat", choice: "bat" },
  };

  test("a stored command keeps its known fields", () => {
    const c = { over_no: 3, intent: "attack", bowler: null, next_batter: "p9", impact: { incoming: "p12", outgoing: "p4" }, secret: "x" };
    expect(Live.parse({ ...live, my_command: c }).my_command).toEqual({ over_no: 3, intent: "attack", bowler: null, next_batter: "p9", impact: { incoming: "p12", outgoing: "p4" } });
  });

  test("no command is null", () => {
    expect(Live.parse({ ...live, my_command: null }).my_command).toBeNull();
  });

  test("a malformed command does not break the live screen, it reads as no plan yet", () => {
    expect(Live.parse({ ...live, my_command: { intent: 5, impact: { incoming: 1 } } }).my_command).toEqual({});
    expect(MyCommand.parse({})).toEqual({});
  });
});

test.describe("support reports (screen 48)", () => {
  const r = { id: "r1", category: "bug", message: "The toss screen stayed blank.", fixture_id: null, subject_club_id: null, status: "open", created_at: "2027-01-01T00:00:00Z", resolved_at: null };

  test("the server's list parses", () => {
    expect(SupportReportList.parse({ items: [r, { ...r, id: "r2", status: "resolved", resolved_at: "2027-01-01T01:00:00Z" }] }).items).toHaveLength(2);
  });

  test("an unknown status or category is refused rather than shown wrongly", () => {
    expect(SupportReportList.safeParse({ items: [{ ...r, status: "closed" }] }).success).toBe(false);
    expect(SupportReportList.safeParse({ items: [{ ...r, category: "refund" }] }).success).toBe(false);
  });

  test("a report about an offensive league name parses, and older servers without the league field still do", () => {
    const league = { ...r, category: "offensive_name", subject_league_id: "l1" };
    expect(SupportReportList.parse({ items: [league] }).items[0]).toMatchObject({ category: "offensive_name", subject_league_id: "l1" });
    expect(SupportReportList.parse({ items: [r] }).items[0].subject_league_id).toBeUndefined();
  });
});
