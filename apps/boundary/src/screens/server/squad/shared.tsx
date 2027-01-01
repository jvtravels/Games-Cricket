import type { Roster } from "../../../api/client";
import { ApiError } from "../../../api/client";
import { reloadSquad, useLineup, useRoster, useTactics } from "../../../api/queries";
import { navigate } from "../../../nav";

export type P = Roster["players"][number];

export const lakh = (n: number) => (n >= 100 ? `₹${(n / 100).toFixed(n % 100 ? 2 : 0)} Cr` : `₹${n} L`);
export const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;
export const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Try again.");

// Roles the frozen engine counts as bowlers (backend engine is_bowler).
export const isBowler = (p: P) => ["Fast bowler", "Spinner", "All-rounder"].includes(p.role);

export function lineupProblems(by: Map<string, P>, xi: string[], bench: string[]): string[] {
  const out: string[] = [];
  const sel = xi.map((id) => by.get(id)).filter((p): p is P => !!p);
  if (xi.length !== 11) out.push(`The XI needs 11 players. It has ${xi.length}.`);
  if (bench.length !== 5) out.push(`The impact bench needs 5 players. It has ${bench.length}.`);
  if (!sel.some((p) => p.role === "Wicketkeeper")) out.push("The XI needs a wicketkeeper.");
  const b = sel.filter(isBowler).length;
  if (b < 5) out.push(`The XI needs at least 5 bowlers or all-rounders. It has ${b}.`);
  return out;
}

// Roster, lineup and tactics from the query cache; fetched on mount, and again on retry.
export function useSquadData() {
  const r = useRoster(); const l = useLineup(); const t = useTactics();
  const ready = !!(r.data && l.data && t.data);
  return {
    roster: r.data, lineup: l.data, tactics: t.data, ready,
    loading: r.loading || l.loading || t.loading,
    error: ready ? null : r.error ?? l.error ?? t.error,
    reload: async () => { await reloadSquad(); },
  };
}

export const Status = ({ error, loading, what, onRetry }: { error: string | null; loading: boolean; what: string; onRetry: () => void }) =>
  error ? (
    <div className="card" role="alert" style={{ padding: 12, borderColor: "var(--err)", display: "grid", gap: 8 }}>
      <div style={{ fontWeight: 700, fontSize: 14 }}>Couldn&apos;t load {what}.</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{error}</div>
      {/^Sign in/i.test(error) ? <button className="btn p" onClick={() => navigate("s01")}>Sign in</button> : <button className="btn s" onClick={onRetry}>Try again</button>}
    </div>
  ) : loading ? <div style={{ color: "var(--muted)" }} role="status">Loading {what}…</div> : null;
