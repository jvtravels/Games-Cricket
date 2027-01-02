import { expect, test } from "@playwright/test";
import { Live, MatchFeed, MatchWatch } from "../src/api/client";

const feed = {
  scoreboard: { innings: [{ batting_club_id: "c1", runs: 20, wickets: 1, balls: 18 }], target: null, run_rate: 6.67, runs_needed: null, balls_left: null, required_rate: null },
  crease: [{ id: "p1", name: "A One", on_strike: true, runs: 12, balls: 9, fours: 2, sixes: 0 }],
  partnership: { runs: 8, balls: 6 },
  bowler: { id: "p20", name: "B Two", overs: "1.0", runs: 7, wickets: 1, economy: 7 },
  recent_overs: [{ innings: 1, over: 3, bowler: "B Two", outcomes: ["1", "W", "4", "0", "Wd", "1", "0"], score: "20/1" }],
  commentary: [{ seq: 19, innings: 1, over: "2.6", kind: "dot", outcome: "0", text: "B Two to A One, no run. End of over 3: 20/1.", score: "20/1" }],
  timeline: [{ seq: 15, innings: 1, over: "2.2", kind: "wicket", club_id: "c1", text: "B Two to C Three, OUT, bowled!" }],
  last_seq: 19,
};
const live = {
  fixture_id: "f1", status: "live", over_no: 3, window_ends_at: "2027-01-01T00:00:18Z", server_time: "2027-01-01T00:00:00Z", innings: 1, my_side: "bat",
  score: { runs: 20, wickets: 1, balls: 18, target: null }, bowlers: [], batters: [], impact: null, last_over: null, my_command: null,
  toss: { winner_club_id: "c1", can_choose: false, pitch: "balanced", choice: "bat" },
};

test.describe("live match feed DTOs", () => {
  test("the participant view parses the public feed and alerts", () => {
    const v = Live.parse({ ...live, feed, alerts: [{ kind: "wicket", level: "high", text: "A wicket fell last over. Check who bats next." }] });
    expect(v.feed?.crease[0].on_strike).toBe(true);
    expect(v.feed?.recent_overs[0].outcomes).toContain("W");
    expect(v.alerts).toHaveLength(1);
  });

  test("an older server without the feed still renders the live screen", () => {
    const v = Live.parse(live);
    expect(v.feed ?? null).toBeNull();
    expect(v.alerts).toEqual([]);
  });

  test("a malformed feed or alert never breaks the live screen", () => {
    const v = Live.parse({ ...live, feed: { scoreboard: "x" }, alerts: [{ kind: 1 }] });
    expect(v.feed).toBeNull();
    expect(v.alerts).toEqual([]);
    expect(Live.parse({ ...live, alerts: [{ kind: "chase", level: "loud", text: "x" }] }).alerts[0].level).toBe("info");
  });

  test("the spectator view carries no tactical fields even if a server sent them", () => {
    const w = MatchWatch.parse({
      fixture_id: "f1", status: "live", over_no: 3, window_ends_at: "2027-01-01T00:00:18Z", server_time: "2027-01-01T00:00:00Z", innings: 1,
      home_club_id: "c1", away_club_id: "c2", toss: { winner_club_id: "c1", pitch: "balanced", choice: null }, feed,
      my_command: { intent: "attack" }, bowlers: [{ id: "p1" }], my_playbook: { name: "x" },
    });
    expect(Object.keys(w)).not.toContain("my_command");
    expect(Object.keys(w)).not.toContain("bowlers");
    expect(Object.keys(w)).not.toContain("my_playbook");
    expect(JSON.stringify(w).toLowerCase()).not.toContain("intent");
  });

  test("feed parsing is strict about types", () => {
    expect(() => MatchFeed.parse({ ...feed, last_seq: "19" })).toThrow();
  });
});
