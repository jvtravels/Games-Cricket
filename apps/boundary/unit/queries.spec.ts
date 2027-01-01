import { expect, test } from "@playwright/test";
import { QueryObserver } from "@tanstack/react-query";
import { clearServerState, qk, queryClient, reloadInto } from "../src/api/queries";
import { loadRead, saveRead } from "../src/api/offline";
import { installStorage } from "./fakes";

// The server-state cache: responses land under the key that asked for them, and sign-out forgets everything.

const later = <T,>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));

test.beforeEach(() => { installStorage(); queryClient.clear(); });

test("a late answer for the previous season never shows on the new season", async () => {
  const obs = new QueryObserver<string>(queryClient, { queryKey: qk.standings("s1"), queryFn: () => later(80, "table for s1") });
  const seen: (string | undefined)[] = [];
  const stop = obs.subscribe((r) => seen.push(r.data));
  // The manager switches to season 2 before season 1 has answered.
  obs.setOptions({ queryKey: qk.standings("s2"), queryFn: () => later(10, "table for s2") });
  await later(150, null);
  expect(obs.getCurrentResult().data).toBe("table for s2");
  expect(seen).not.toContain("table for s1");
  // The slow answer is kept for season 1 only.
  expect(queryClient.getQueryData(qk.standings("s1"))).toBe("table for s1");
  stop();
});

test("season and fixture keys never collide", () => {
  expect(qk.standings("a")).not.toEqual(qk.standings("b"));
  expect(qk.fixtures("a")).not.toEqual(qk.standings("a"));
  expect(qk.seasonPick(undefined)).toEqual(["season-pick", null]);
  expect(qk.fixturePick("f1", undefined)).not.toEqual(qk.fixturePick("f1", "s1"));
});

test("sign-out clears the server cache and the offline copy", async () => {
  queryClient.setQueryData(qk.wallet, { purse_available: 900 });
  queryClient.setQueryData(qk.standings("s1"), ["row"]);
  saveRead("/me", { account_id: "acct-1" });
  saveRead("/wallet", { purse_available: 900 });
  expect(loadRead("/wallet")).not.toBeNull();
  clearServerState();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  expect(loadRead("/wallet")).toBeNull();
});

test("reloadInto refetches into the cache and reports the first error as text", async () => {
  queryClient.setQueryData(qk.wallet, "old");
  expect(await reloadInto([[qk.wallet, async () => "new"]])).toBeNull();
  expect(queryClient.getQueryData(qk.wallet)).toBe("new");
  const err = await reloadInto([[qk.roster, async () => { throw new Error("boom"); }]]);
  expect(err).toBe("Something went wrong. Try again.");
});

test("queries keep running offline so the client can serve its offline copy", () => {
  expect(queryClient.getDefaultOptions().queries?.networkMode).toBe("always");
});
