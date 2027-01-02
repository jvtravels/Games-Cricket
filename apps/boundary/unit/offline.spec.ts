import { expect, test } from "@playwright/test";
import { cacheable, clearOffline, loadRead, saveRead } from "../src/api/offline";
import { forgetLocalData } from "../src/api/local";
import { intentKey } from "../src/api/intent";
import { installStorage, type MemoryStorage } from "./fakes";

let ls: MemoryStorage;
test.beforeEach(() => { ls = installStorage(); });

const me = (account_id: string) => ({ account_id, status: "active", club: null });

test("allow-list matches the real read paths", () => {
  for (const p of ["/me", "/wallet", "/club/roster", "/club/lineup", "/me/calendar", "/seasons/6f1c-22/standings", "/seasons/6f1c-22", "/fixtures/ab-1/scorecard", "/support/reports/mine"]) {
    expect(cacheable("GET", p), p).toBe(true);
  }
  // Old guesses that never matched a real route, and reads that must never be cached.
  for (const p of ["/calendar", "/seasons/x/table", "/market/auctions", "/me/bids", "/trades", "/inbox", "/fixtures/f/live", "/club/tactics"]) {
    expect(cacheable("GET", p), p).toBe(false);
  }
  expect(cacheable("POST", "/me/calendar")).toBe(false);
  expect(cacheable("POST", "/support/reports")).toBe(false);
  expect(cacheable("GET", "/support/reports")).toBe(false);
  expect(cacheable("GET", "/me/calendar?x=1")).toBe(true);
});

test("cache is keyed by account: nothing is kept before the account is known", () => {
  saveRead("/wallet", { purse_available: 1 });
  expect(loadRead("/wallet")).toBeNull();
  saveRead("/me", me("acct-a"));
  saveRead("/wallet", { purse_available: 1 });
  expect(loadRead("/wallet")?.json).toEqual({ purse_available: 1 });
  expect(ls.keys().some((k) => k.includes("acct-a") && k.endsWith("/wallet"))).toBe(true);
});

test("a different account never sees the previous account's copy", () => {
  saveRead("/me", me("acct-a"));
  saveRead("/wallet", { purse_available: 1 });
  saveRead("/me", me("acct-b"));
  expect(loadRead("/wallet")).toBeNull();
  expect(ls.keys().some((k) => k.includes("acct-a"))).toBe(false);
  expect(loadRead("/me")?.json).toEqual(me("acct-b"));
});

test("clearOffline (sign-out) removes every saved read and the account marker", () => {
  ls.setItem("unrelated", "keep");
  saveRead("/me", me("acct-a"));
  saveRead("/club/roster", { players: [] });
  clearOffline();
  expect(loadRead("/me")).toBeNull();
  expect(loadRead("/club/roster")).toBeNull();
  expect(ls.keys()).toEqual(["unrelated"]);
});

test("forgetLocalData clears the offline copy and pending write intents", () => {
  saveRead("/me", me("acct-a"));
  saveRead("/wallet", { purse_available: 1 });
  const before = intentKey("POST", "/market/auctions/a1/bids", { max_lakh: 50 });
  forgetLocalData();
  expect(loadRead("/wallet")).toBeNull();
  expect(intentKey("POST", "/market/auctions/a1/bids", { max_lakh: 50 })).not.toBe(before);
});
