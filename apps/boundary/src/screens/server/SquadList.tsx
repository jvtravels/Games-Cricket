import { Phone } from "../../ui/kit";
import { PlayerRow } from "../../ui/game";
import { useServer } from "../../api/server";

export function ServerSquad() {
  const roster = useServer((s) => s.roster);
  const status = useServer((s) => s.status);
  const players = [...(roster?.players ?? [])].sort((a, b) => b.rating - a.rating);
  return (
    <Phone active="Squad" title="Squad" sub={roster ? `${players.length} players` : ""}>
      {!roster && <div style={{ color: "var(--muted)" }}>{status === "error" ? "Couldn't load your squad." : "Loading your squad…"}</div>}
      {players.map((p) => (
        <PlayerRow key={p.id} n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={60} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Pot {p.potential}</span>} />
      ))}
    </Phone>
  );
}
