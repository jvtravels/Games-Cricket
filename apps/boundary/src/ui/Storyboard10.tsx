import { Phone } from "./kit";
import { squad } from "./data";
import { PlayerCard, PlayerRow } from "./game";

// Mobile 4: Squad. Featured cards for the top three, rows for the rest. Accessible up/down reorder, no drag-only.
const forms = ["up", "flat", "up", "down", "flat"] as const;
export default function MobSquad() {
  const top = squad.slice(0, 3);
  return (
    <Phone active="Squad" title="Squad" sub="18 players, 16 to 22 allowed">
      <div className="card" style={{ padding: 10, background: "var(--err-bg)", borderColor: "var(--err)", fontSize: 13 }}><b>Lineup needs a 5th bowler.</b> Swap Tomas Vela into the XI.</div>
      <div className="row" style={{ gap: 8, overflow: "hidden" }}>{["XI", "Bench", "All", "Bowlers"].map((f, i) => <span key={f} className="chip" style={{ height: 34, flex: "none", background: i ? "transparent" : "var(--pitch)", color: i ? "var(--ink)" : "var(--on-pitch)", borderColor: i ? "var(--line)" : "var(--pitch)" }}>{f}</span>)}</div>
      <div className="row" style={{ gap: 8, justifyContent: "space-between" }}>
        {top.map((p, i) => <PlayerCard key={p.n} n={p.n} role={p.r} ovr={p.ovr} age={p.age} form={forms[i]} icon={i === 1 ? "shield" : "bat"} w={106} tag={i === 0 ? "C" : undefined} />)}
      </div>
      {squad.slice(3, 6).map((p, i) => <PlayerRow key={p.n} n={p.n} role={`${p.r}, ${p.age}`} ovr={p.ovr} form={forms[i + 2]} h={60} right={<div style={{ display: "grid", color: "var(--muted)", fontSize: 12, lineHeight: "20px" }}><span aria-label="Move up">▲</span><span aria-label="Move down">▼</span></div>} />)}
      <span className="btn p" style={{ opacity: .45 }}>Save lineup</span>
    </Phone>
  );
}
