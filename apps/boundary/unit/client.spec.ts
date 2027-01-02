import { expect, test } from "@playwright/test";
import { ApiError, api, setTokenProvider, tradesApi } from "../src/api/client";
import { clearOffline, saveRead, staleSince } from "../src/api/offline";
import { forgetLocalData } from "../src/api/local";
import { installStorage, scriptFetch } from "./fakes";

const wallet = { purse_available: 900, purse_reserved: 0, coins_available: 5, coins_reserved: 0, server_time: "2027-01-01T00:00:00Z" };
const bid = { auction_id: "a1", status: "open", current_price_lakh: 50, end_at: "2027-01-01T01:00:00Z", leading: true, my_max_lakh: 50, my_escrow_lakh: 50, min_next_bid_lakh: 55, extended: false, revision: 2 };
const listed = { id: "p1", name: "R. Vale", role: "Opener", age: 24, rating: 70, potential: 80, batting: 70, bowling: 20, fielding: 60, pace_handling: 60, spin_handling: 60, power: 60, accuracy: 60, composure: 60, bat_hand: "right", bowl_style: "off_spin", specialisations: [] };
const auction = {
  id: "a9", status: "open", kind: "peer", reserve_lakh: 40, current_price_lakh: 40, min_next_bid_lakh: 40, end_at: "2027-01-02T00:00:00Z", server_time: "2027-01-01T00:00:00Z",
  bid_count: 0, revision: 1, i_am_seller: true, i_am_leading: false, my_max_lakh: null, buy_now_lakh: null, seller_name: "Club", player: listed,
};
const trade = { id: "t1", status: "open", direction: "sent", other_club_id: "c2", other_club_name: "Other", topup_lakh: 0, fee_lakh: 0, counter_of: null, expires_at: "2027-01-03T00:00:00Z", created_at: "2027-01-01T00:00:00Z", give: [listed], get: [] };

test.beforeEach(() => {
  installStorage();
  clearOffline();
  forgetLocalData();
  setTokenProvider(async () => "token");
  saveRead("/me", { account_id: "acct-a", status: "active", club: null });
});

test.describe("offline fallback on gateway errors", () => {
  for (const status of [502, 503, 504]) {
    test(`a cached read answers from the saved copy on ${status}`, async () => {
      saveRead("/wallet", wallet);
      scriptFetch([[status, { code: "UNAVAILABLE" }]]);
      expect(await api.wallet()).toEqual(wallet);
      expect(staleSince()).not.toBeNull();
    });
  }

  test("a cached read answers from the saved copy on a network error", async () => {
    saveRead("/wallet", wallet);
    scriptFetch(["network"]);
    expect(await api.wallet()).toEqual(wallet);
  });

  test("a 500 is a real server fault and is reported, not hidden behind the cache", async () => {
    saveRead("/wallet", wallet);
    scriptFetch([[500, { code: "INTERNAL" }]]);
    await expect(api.wallet()).rejects.toBeInstanceOf(ApiError);
  });

  test("the calendar and standings reads are saved and served offline", async () => {
    const cal: unknown[] = [];
    scriptFetch([[200, cal], [200, []]]);
    await api.calendar();
    await api.standings("s-1");
    scriptFetch([[503, {}]]);
    expect(await api.calendar()).toEqual([]);
    expect(await api.standings("s-1")).toEqual([]);
  });

  test("a write never falls back to the cache and is not retried", async () => {
    const seen = scriptFetch([[503, { code: "UNAVAILABLE" }]]);
    await expect(api.bid("a1", 50)).rejects.toMatchObject({ status: 503 });
    expect(seen).toHaveLength(1);
  });
});

test.describe("idempotency key per user intent", () => {
  const key = (s: { headers: Record<string, string> }) => s.headers["Idempotency-Key"];

  test("retrying the same bid after a network error reuses the key", async () => {
    const seen = scriptFetch(["network", [200, bid]]);
    await expect(api.bid("a1", 50)).rejects.toBeInstanceOf(ApiError);
    await api.bid("a1", 50);
    expect(key(seen[0])).toBeTruthy();
    expect(key(seen[1])).toBe(key(seen[0]));
  });

  test("retrying after a gateway error reuses the key", async () => {
    const seen = scriptFetch([[504, {}], [200, bid]]);
    await expect(api.bid("a1", 50)).rejects.toBeInstanceOf(ApiError);
    await api.bid("a1", 50);
    expect(key(seen[1])).toBe(key(seen[0]));
  });

  test("a different amount is a different intent and gets a new key", async () => {
    const seen = scriptFetch(["network", [200, bid]]);
    await expect(api.bid("a1", 50)).rejects.toBeInstanceOf(ApiError);
    await api.bid("a1", 60);
    expect(key(seen[1])).not.toBe(key(seen[0]));
  });

  test("after a success the same action again is a new intent", async () => {
    const seen = scriptFetch([[200, bid], [200, bid]]);
    await api.bid("a1", 50);
    await api.bid("a1", 50);
    expect(key(seen[1])).not.toBe(key(seen[0]));
  });

  test("listing a player: a manual retry reuses the key", async () => {
    const seen = scriptFetch(["network", [200, auction]]);
    const l = { player_id: "p1", reserve_lakh: 40, duration_hours: 24, buy_now_lakh: null };
    await expect(api.listPlayer(l)).rejects.toBeInstanceOf(ApiError);
    await api.listPlayer({ ...l });
    expect(key(seen[1])).toBe(key(seen[0]));
  });

  test("a trade offer: a manual retry reuses the key, key order does not matter", async () => {
    const seen = scriptFetch(["network", [200, trade]]);
    await expect(tradesApi.offer({ to_club_id: "c2", give_player_ids: ["p1"], get_player_ids: [], topup_lakh: 0 })).rejects.toBeInstanceOf(ApiError);
    await tradesApi.offer({ topup_lakh: 0, get_player_ids: [], give_player_ids: ["p1"], to_club_id: "c2" });
    expect(key(seen[1])).toBe(key(seen[0]));
  });

  test("a 5xx or 429 gave no definite answer: the retry reuses the key", async () => {
    for (const status of [500, 502, 503, 504, 429]) {
      forgetLocalData();
      const seen = scriptFetch([[status, { code: "X" }], [200, bid]]);
      await expect(api.bid("a1", 50)).rejects.toBeInstanceOf(ApiError);
      await api.bid("a1", 50);
      expect(key(seen[1]), String(status)).toBe(key(seen[0]));
    }
  });

  test("a definite 4xx rejection is stored by the server, so the next attempt gets a new key", async () => {
    for (const status of [400, 403, 404, 409, 422]) {
      forgetLocalData();
      const seen = scriptFetch([[status, { code: "REJECTED" }], [200, bid]]);
      await expect(api.bid("a1", 50)).rejects.toMatchObject({ status });
      await api.bid("a1", 50);
      expect(key(seen[1]), String(status)).not.toBe(key(seen[0]));
    }
  });

  test("changing the body and changing it back is a new intent, not the old key", async () => {
    const seen = scriptFetch(["network", "network", [200, bid]]);
    await expect(api.bid("a1", 50)).rejects.toBeInstanceOf(ApiError);
    await expect(api.bid("a1", 60)).rejects.toBeInstanceOf(ApiError);
    await api.bid("a1", 50);
    expect(new Set(seen.map(key)).size).toBe(3);
  });

  test("sign-out forgets pending intents", async () => {
    const seen = scriptFetch(["network", [200, bid]]);
    await expect(api.bid("a1", 50)).rejects.toBeInstanceOf(ApiError);
    forgetLocalData();
    await api.bid("a1", 50);
    expect(key(seen[1])).not.toBe(key(seen[0]));
  });
});

test("a suspended or closed account gets a plain explanation, not the raw server sentence", async () => {
  const { friendlyMessage } = await import("../src/api/friendly");
  expect(friendlyMessage(403, "Account is not active.")).toMatch(/suspended for breaking Boundary's community rules/);
  expect(friendlyMessage(403, "Moderator role needed.")).toBe("Moderator role needed.");
});
