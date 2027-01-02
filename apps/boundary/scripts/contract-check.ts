// Contract check: calls every read endpoint the web app uses on a running API and parses the answer
// with the app's own Zod schemas. Fails on any mismatch, so API and client drift shows up early.
//   cd backend && .venv/bin/python -m dev.token <subject>        (local dev token)
//   EXPO_PUBLIC_API_URL=http://localhost:8010 CHECK_TOKEN=<token> npx tsx scripts/contract-check.ts
import { setTokenProvider, api, leagueApi, supportApi, tradesApi } from "../src/api/client";
import { accountApi } from "../src/api/account";
import { squadExtraApi } from "../src/api/squadExtra";

const token = process.env.CHECK_TOKEN ?? "";
setTokenProvider(async () => token);
let bad = 0, ok = 0;
async function t<T>(name: string, f: () => Promise<T>): Promise<T | undefined> {
  try { const r = await f(); ok++; console.log("ok  ", name); return r; }
  catch (e) { bad++; console.log("FAIL", name, e instanceof Error ? e.message.slice(0, 300) : e); return undefined; }
}
async function main() {
  await t("me", api.me); await t("wallet", api.wallet);
  const roster = await t("roster", api.roster); await t("lineup", api.lineup); await t("tactics", api.tactics);
  await t("auctions", () => api.auctions()); await t("myBids", api.myBids); await t("myListings", api.myListings);
  await t("discover", api.discoverLeagues); const mine = (await t("myLeagues", api.myLeagues)) ?? [];
  await t("calendar", api.calendar); await t("trades", tradesApi.list); await t("inbox", accountApi.inbox);
  await t("export", accountApi.exportData); await t("supportMine", supportApi.mine);
  const p = roster?.players[0];
  if (p) { await t("training", () => squadExtraApi.training(p.id)); await t("typicalPrice", () => api.typicalPrice(p.id)); }
  for (const s of mine.slice(0, 3)) {
    await t(`season ${s.id.slice(0, 8)}`, () => api.season(s.id));
    const fx = (await t("fixtures", () => api.fixtures(s.id))) ?? [];
    await t("standings", () => api.standings(s.id)); await t("members", () => leagueApi.members(s.id)); await t("bracket", () => leagueApi.bracket(s.id));
    for (const f of fx.filter((x) => x.status === "completed").slice(0, 2)) await t("scorecard (404 is fine for auto-played)", () => leagueApi.scorecard(f.id).catch((e) => { if (e?.status === 404) return null; throw e; }));
  }
  console.log(`\n${ok} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
}
main();
