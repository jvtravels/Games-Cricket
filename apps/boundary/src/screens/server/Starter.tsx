import { Phone } from "../../ui/kit";
import { PlayerRow } from "../../ui/game";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { useServer } from "../../api/server";

export function ServerStarter() {
  const roster = useServer((s) => s.roster);
  const finish = useGame((s) => s.finish);
  const players = [...(roster?.players ?? [])].sort((a, b) => b.rating - a.rating);
  return (
    <Phone active="" noTabs>
      <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>Your starting squad</div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>{roster ? `${players.length} players, picked for you. Improve the squad through training and the market.` : "Loading your squad…"}</div>
      {players.map((p) => <PlayerRow key={p.id} n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={60} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Pot {p.potential}</span>} />)}
      <button className="btn p" disabled={!roster} onClick={() => { finish(); navigate("home"); }} style={{ minHeight: 56, fontSize: 17, opacity: roster ? 1 : 0.6 }}>Accept squad and enter club</button>
    </Phone>
  );
}
