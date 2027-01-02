import { expect, test } from "@playwright/test";
import { Inbox, NotificationPrefs } from "../src/api/client";
import { byDay, collapse, countdown, dayLabel, expired, iconFor, labelFor, split, startsIn, targetFor, type Note } from "../src/screens/notifications/model";

const n = (seq: number, kind: string, group: Note["group"] = "news", created_at = "2027-01-02T10:00:00Z", data: Note["data"] = {}): Note =>
  ({ seq, kind, title: kind, body: "", group, data, created_at });

test("unread items split by group; read items always land in Earlier", () => {
  const s = split([n(5, "bid.outbid", "needs_you"), n(4, "auction.won"), n(3, "trade.offered", "needs_you"), n(2, "auction.won")], 3);
  expect(s.needs.map((x) => x.seq)).toEqual([5]);
  expect(s.news.map((x) => x.seq)).toEqual([4]);
  expect(s.earlier.map((x) => x.seq)).toEqual([3, 2]); // a stale action no longer looks open
});

test("collapse merges same kind on the same day only", () => {
  const out = collapse([n(4, "auction.closed"), n(3, "auction.closed"), n(2, "auction.closed", "news", "2027-01-01T10:00:00Z"), n(1, "auction.won")]);
  expect(out.map((l) => [l.note.seq, l.count])).toEqual([[4, 2], [2, 1], [1, 1]]);
});

test("deep links: auctions use the auction id, unknown kinds are plain text", () => {
  expect(targetFor({ kind: "bid.outbid", data: { auction_id: "a1" } })?.dest).toBe("bid?l=a1");
  expect(targetFor({ kind: "auction.won", data: {} })?.dest).toBe("s11");
  expect(targetFor({ kind: "match.result", data: {} })?.dest).toBe("leagues");
  expect(targetFor({ kind: "support.resolved", data: {} })?.dest).toBe("s48");
  expect(targetFor({ kind: "something.new", data: {} })).toBeNull();
  expect(iconFor("something.new")).toBe("bell");
  expect(iconFor("auction.won")).toBe("check"); // a win no longer shares the outbid gavel
  expect(iconFor("bid.outbid")).toBe("gavel");
});

test("kick-off countdown", () => {
  const now = Date.parse("2027-01-02T12:00:00Z");
  expect(startsIn("2027-01-02T12:30:00Z", now)).toBe("Starts in 30 min.");
  expect(startsIn("2027-01-02T11:00:00Z", now)).toBe("");
});

test("contract: group defaults to news for an older server, prefs are strict booleans", () => {
  const i = Inbox.parse({ unread: 1, last_read_seq: 0, items: [{ seq: 1, kind: "auction.won", title: "t", body: "b", data: {}, created_at: "x" }] });
  expect(i.items[0].group).toBe("news");
  expect(() => NotificationPrefs.parse({ match_reminder: "yes" })).toThrow();
});

test("day labels and grouping use local days, newest first", () => {
  const now = new Date(2027, 0, 10, 15, 0).getTime();
  const at = (d: number, h: number) => new Date(2027, 0, d, h, 0).toISOString();
  expect(dayLabel(at(10, 1), now)).toBe("Today");
  expect(dayLabel(at(9, 23), now)).toBe("Yesterday");
  expect(dayLabel("nonsense", now)).toBe("Earlier");
  const g = byDay(collapse([n(5, "a", "news", at(10, 9)), n(4, "b", "news", at(10, 8)), n(3, "c", "news", at(9, 20)), n(2, "d", "news", at(3, 20))]), now);
  expect(g.map((x) => [x.label, x.lines.length])).toEqual([["Today", 2], ["Yesterday", 1], [dayLabel(at(3, 20), now), 1]]);
});

test("labels per kind", () => {
  expect(labelFor("bid.outbid")).toBe("Outbid");
  expect(labelFor("fixture.reminder")).toBe("Match soon");
  expect(labelFor("mystery.kind")).toBe("Update");
});

test("countdown reads mm:ss, hours, and ended", () => {
  const now = Date.parse("2027-01-02T10:00:00Z");
  expect(countdown("2027-01-02T10:04:32Z", now)).toBe("04:32 left");
  expect(countdown("2027-01-02T12:10:30Z", now)).toBe("2 h 10 min left");
  expect(countdown("2027-01-02T09:59:59Z", now)).toBe("Ended");
  expect(countdown(undefined, now)).toBeNull();
});

test("countdown can use its own word when finished", () => {
  const now = Date.parse("2027-01-02T10:00:00Z");
  expect(countdown("2027-01-02T09:00:00Z", now, "Started")).toBe("Started");
  expect(countdown("2027-01-02T10:10:00Z", now, "Started")).toBe("10:00 left");
});

test("an auction notice whose clock ran out leaves Needs you", () => {
  const now = Date.parse("2027-01-02T10:00:00Z");
  const live = { ...n(5, "bid.outbid", "needs_you"), data: { end_at: "2027-01-02T10:05:00Z" } };
  const over = { ...n(4, "bid.outbid", "needs_you"), data: { end_at: "2027-01-02T09:59:00Z" } };
  const trade = n(3, "trade.offered", "needs_you");
  expect(expired(live, now)).toBe(false);
  expect(expired(over, now)).toBe(true);
  expect(expired(trade, now)).toBe(false);
  const s = split([live, over, trade], 0, now);
  expect(s.needs.map((x) => x.seq)).toEqual([5, 3]);
  expect(s.news.map((x) => x.seq)).toEqual([4]);
});
