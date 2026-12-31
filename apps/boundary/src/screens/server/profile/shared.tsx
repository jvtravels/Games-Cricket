import { useEffect } from "react";
import { api, type Roster } from "../../../api/client";
import { Portrait } from "../../../ui/game";
import { useFocus } from "../../../prefs";
import { useLoad } from "../league/shared";

type Player = Roster["players"][number];

export const skillName = (s: string) => ({ pace_handling: "Playing pace", spin_handling: "Playing spin" } as Record<string, string>)[s] ?? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Real roster and lineup from the server; the chosen player is the shared focus id, else the highest rated. */
export function useRosterPlayer() {
  const roster = useLoad(() => api.roster(), []);
  const lineup = useLoad(() => api.lineup(), []);
  const f = useFocus();
  const players = roster.data?.players ?? [];
  const p: Player | null = players.find((x) => x.id === f.id) ?? [...players].sort((a, b) => b.rating - a.rating)[0] ?? null;
  useEffect(() => { /* keep focus valid after a roster change */ if (p && f.id !== p.id && f.id && !players.some((x) => x.id === f.id)) f.set(null); }, [p, f, players]);
  return { p, players, roster, lineup, pick: f.set, error: roster.error ?? lineup.error, loading: roster.loading || lineup.loading, reload: () => { void roster.reload(); void lineup.reload(); } };
}

export function PlayerPicker({ players, current, onPick }: { players: Player[]; current: string; onPick: (id: string) => void }) {
  return (
    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }} role="listbox" aria-label="Choose player">
      {players.map((x) => (
        <button key={x.id} type="button" role="option" aria-selected={x.id === current} aria-label={`${x.name}, rating ${x.rating}`} onClick={() => onPick(x.id)}
          style={{ all: "unset", cursor: "pointer", flex: "none", borderRadius: 8, padding: 3, minWidth: 48, minHeight: 48, boxSizing: "border-box", outline: x.id === current ? "2px solid var(--pitch-t)" : "2px solid transparent" }}>
          <Portrait n={x.name} size={48} />
        </button>
      ))}
    </div>
  );
}
