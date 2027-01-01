import { Phone } from "../../ui/kit";
import { PlayerRow } from "../../ui/game";
import { useServer } from "../../api/server";
import { useFocus } from "../../prefs";
import { navigate } from "../../nav";

export function ServerSquad() {
  const roster = useServer((s) => s.roster);
  const status = useServer((s) => s.status);
  const players = [...(roster?.players ?? [])].sort((a, b) => b.rating - a.rating);
  return (
    <Phone active="Squad" title="Squad" sub={roster ? `${players.length} players` : ""}>
      {!roster && <div style={{ color: "var(--muted)" }}>{status === "error" ? "Couldn't load your squad." : "Loading your squad…"}</div>}
      {players.map((p) => (
        <button key={p.id} type="button" onClick={() => { useFocus.getState().set(p.id); navigate("s16"); }}
          style={{ all: "unset", cursor: "pointer", position: "relative", display: "block", width: "100%", boxSizing: "border-box" }}>
          <PlayerRow n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={60} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Potential {p.potential}</span>} />
          {/* The row's own text is its accessible name (WCAG 2.5.3 label in name); this only adds the action. */}
          <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>, open profile</span>
        </button>
      ))}
    </Phone>
  );
}
