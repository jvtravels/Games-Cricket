import { expect, test } from "@playwright/test";
import { api, setTokenProvider } from "../src/api/client";
import { forgetAgeConfirmation, needsAgeGate, pendingAgeConfirmation, rememberAgeConfirmed, settleAge } from "../src/api/age";
import { clearOffline, loadRead, saveRead } from "../src/api/offline";
import { MemoryStorage, installStorage, scriptFetch } from "./fakes";
import { LEGAL_VERSION } from "../src/legal/content";

const me = (age_confirmed?: boolean) => ({ account_id: "acct-a", status: "active", club: null, ...(age_confirmed === undefined ? {} : { age_confirmed }) });
const record = { age_confirmed_at: "2027-01-01T00:00:00Z", age_policy: "min-age-13-v1" };

test.beforeEach(() => {
  installStorage();
  (globalThis as { sessionStorage?: Storage }).sessionStorage = new MemoryStorage();
  clearOffline();
  setTokenProvider(async () => "token");
});

test("confirmAge posts exactly the strict contract body, no idempotency key", async () => {
  const seen = scriptFetch([[200, record]]);
  expect(await api.confirmAge()).toEqual(record);
  expect(seen[0]).toMatchObject({ method: "POST", url: "http://api.test/v1/me/age-confirmation", body: { minimum_age: 13, confirmed: true, legal_version: LEGAL_VERSION } });
  expect(seen[0].headers["Idempotency-Key"]).toBeUndefined();
});

test("a tick before sign-in is remembered for this tab and sent once Me says unconfirmed", async () => {
  rememberAgeConfirmed();
  expect(pendingAgeConfirmation()).toBe(true);
  const seen = scriptFetch([[200, record]]);
  const out = await settleAge(me(false));
  expect(out.age_confirmed).toBe(true);
  expect(seen).toHaveLength(1);
  expect(pendingAgeConfirmation()).toBe(false);
  // The saved offline copy is updated too, so an offline boot does not show the age screen again.
  expect((loadRead("/me")?.json as { age_confirmed: boolean }).age_confirmed).toBe(true);
});

test("nothing is sent without a tick on this device", async () => {
  const seen = scriptFetch([[200, record]]);
  const out = await settleAge(me(false));
  expect(out.age_confirmed).toBe(false);
  expect(seen).toHaveLength(0);
  expect(needsAgeGate(out)).toBe(true);
});

test("an already confirmed account sends nothing and drops the local tick", async () => {
  rememberAgeConfirmed();
  const seen = scriptFetch([[200, record]]);
  await settleAge(me(true));
  expect(seen).toHaveLength(0);
  expect(pendingAgeConfirmation()).toBe(false);
});

test("a failed send keeps the tick for the next load and does not block", async () => {
  rememberAgeConfirmed();
  scriptFetch(["network"]);
  const out = await settleAge(me(false));
  expect(out.age_confirmed).toBe(false);
  expect(pendingAgeConfirmation()).toBe(true);
  expect(needsAgeGate(out)).toBe(false);
});

test("the gate shows only for an explicit false: no Me (offline), an older saved copy or an older server never block", () => {
  expect(needsAgeGate(null)).toBe(false);
  expect(needsAgeGate(me())).toBe(false);
  expect(needsAgeGate(me(true))).toBe(false);
  expect(needsAgeGate(me(false))).toBe(true);
});

test("an older saved /me copy without the field still parses offline", async () => {
  saveRead("/me", me());
  scriptFetch(["network"]);
  expect(await api.me()).toEqual(me());
});

test("storage that throws (private mode) never breaks sign-in", async () => {
  const broken = new MemoryStorage();
  broken.setItem = () => { throw new Error("blocked"); };
  broken.getItem = () => { throw new Error("blocked"); };
  broken.removeItem = () => { throw new Error("blocked"); };
  (globalThis as { sessionStorage?: Storage }).sessionStorage = broken;
  expect(() => rememberAgeConfirmed()).not.toThrow();
  expect(pendingAgeConfirmation()).toBe(false);
  expect(() => forgetAgeConfirmation()).not.toThrow();
});
