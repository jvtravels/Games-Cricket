import { expect, test } from "@playwright/test";
import { AdOffer, AdsStatus } from "../src/api/ads";

const cur = { amount: 5000, per_day: 3, used_today: 0, used_cycle: 0, per_cycle: 10, available: true, placements: ["wallet"] };
const base = { policy_version: "ads-v1", wait_seconds: 0, purse: cur, coins: { ...cur, placements: ["result"] } };

test("an older server without ad integrity fields still parses", () => {
  const s = AdsStatus.parse(base);
  expect(s.eligible).toBeUndefined();
  expect(AdOffer.parse({ offer_id: "o", currency: "purse", amount: 5000, expires_at: "2027-01-02T00:00:00Z" }).mode).toBeUndefined();
});

test("ineligible status carries the reason and message", () => {
  const s = AdsStatus.parse({ ...base, integrity_version: "adint-v1", mode: "test", eligible: false,
    ineligible_reason: "play_a_match", ineligible_message: "Play your first match to unlock bonus videos.", paused: false });
  expect(s.eligible).toBe(false);
  expect(s.ineligible_message).toContain("first match");
  expect(s.mode).toBe("test");
});

test("an unknown ad mode is rejected", () => {
  expect(() => AdsStatus.parse({ ...base, mode: "prod" })).toThrow();
});
