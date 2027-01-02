import { useEffect, useState } from "react";
import type { Roster } from "../../../api/client";
import { ApiError } from "../../../api/client";
import { useServer } from "../../../api/server";
import { navigate } from "../../../nav";
import { formatMoney } from "../../../money";
import { isOverseas, OVERSEAS_XI_CAP } from "../../../ui/overseas";

export type P = Roster["players"][number];

/** A purse amount in the player's chosen currency (display only; see src/money.ts). */
export const lakh = (n: number) => formatMoney(n);
export const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;
export const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

// Roles the frozen engine counts as bowlers (backend engine is_bowler).
export const isBowler = (p: P) => ["Fast bowler", "Spinner", "All-rounder"].includes(p.role);

/** country: the club's home country; with it, overseas starters count against the cap (server rule overseas-v1). */
export function lineupProblems(by: Map<string, P>, xi: string[], bench: string[], country?: string | null): string[] {
  const out: string[] = [];
  const sel = xi.map((id) => by.get(id)).filter((p): p is P => !!p);
  if (xi.length !== 11) out.push(`The XI needs 11 players. It has ${xi.length}.`);
  if (bench.length !== 5) out.push(`The impact bench needs 5 players. It has ${bench.length}.`);
  if (!sel.some((p) => p.role === "Wicketkeeper")) out.push("The XI needs a wicketkeeper.");
  const b = sel.filter(isBowler).length;
  if (b < 5) out.push(`The XI needs at least 5 bowlers or all-rounders. It has ${b}.`);
  const o = sel.filter((p) => isOverseas(p.nationality, country)).length;
  if (o > OVERSEAS_XI_CAP) out.push(`Pick at most ${OVERSEAS_XI_CAP} overseas players in the XI; you have ${o}.`);
  return out;
}

// Loads roster, lineup and tactics from the server once per mount (and on retry).
export function useSquadData() {
  const refresh = useServer((s) => s.refreshSquad);
  const roster = useServer((s) => s.roster);
  const lineup = useServer((s) => s.lineup);
  const tactics = useServer((s) => s.tactics);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = async () => { setLoading(true); setError(await refresh()); setLoading(false); };
  // First load on mount: state is set only once the request settles (loading starts true).
  useEffect(() => {
    let live = true;
    void refresh().then((e) => { if (live) { setError(e); setLoading(false); } });
    return () => { live = false; };
  }, [refresh]);
  const ready = !!(roster && lineup && tactics);
  return { roster, lineup, tactics, ready, loading, error: ready ? null : error, reload };
}

export const Status = ({ error, loading, what, onRetry }: { error: string | null; loading: boolean; what: string; onRetry: () => void }) =>
  error ? (
    <div className="card" role="alert" style={{ padding: 12, borderColor: "var(--err)", display: "grid", gap: 8 }}>
      <div style={{ fontWeight: 700, fontSize: 14 }}>Couldn&apos;t load {what}.</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{error}</div>
      {/^Sign in/i.test(error) ? <button className="btn p" onClick={() => navigate("s01")}>Sign in</button> : <button className="btn s" onClick={onRetry}>Try again</button>}
    </div>
  ) : loading ? <div style={{ color: "var(--muted)" }} role="status">Loading {what}…</div> : null;
