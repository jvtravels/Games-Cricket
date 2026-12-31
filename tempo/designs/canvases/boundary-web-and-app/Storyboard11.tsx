import { Phone } from "./kit";
import { Ico } from "./art";
import { Trophy3 } from "./art3d";
import { Crest } from "./GroupSquad";

// Mobile 5: Leagues hub. League cards only; fixtures live inside each league. No personal league cap.
export default function MobLeagues() {
  const cards = [
    ["Harbour Premier", "Round 7 of 10", "2nd", "of 6", "Next: Sat 18:00", true],
    ["Sunday Social", "Round 2 of 5", "4th", "of 4", "Next: Sun 10:00", true],
  ] as const;
  return (
    <Phone active="Leagues" title="Leagues" sub="Join as many as you like">
      <div className="row" style={{ gap: 8 }}><span className="btn p" style={{ flex: 1, minHeight: 48 }}>Find a league</span><span className="btn s" style={{ flex: 1, minHeight: 48 }}>Create</span></div>
      {cards.map(([n, s, r, of, nx], i) => (
        <div key={n} className={i === 0 ? "raise glow" : "raise"} style={{ padding: 12, display: "grid", gap: 10 }}>
          <div className="row" style={{ gap: 12 }}>
            <Trophy3 size={52} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.1 }}>{n}</div>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>{s}</div>
            </div>
            <span className="chip" style={{ flex: "none" }}>Active</span>
          </div>
          <div className="row" style={{ gap: 12, borderTop: "1.5px dashed rgba(255,176,32,.35)", paddingTop: 10 }}>
            <Crest n="Marlow XI" size={30} tone={3} />
            <div className="num" style={{ flex: 1 }}><span className="serif" style={{ fontSize: 26, fontWeight: 800 }}>{r}</span> <span style={{ fontSize: 13, color: "var(--muted)" }}>{of}</span></div>
            <span className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{nx}</span>
          </div>
        </div>
      ))}
      <div className="raise" style={{ padding: 12, display: "grid", gap: 10 }}>
        <div className="row" style={{ gap: 12 }}>
          <span style={{ width: 52, height: 52, borderRadius: 6, background: "var(--field)", color: "var(--pitch-t)", display: "grid", placeItems: "center", flex: "none" }}><Ico n="trophy" size={28} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="serif" style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.1 }}>Marlow Friends</div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Private, free entry, 5 of 8 clubs</div>
          </div>
          <span className="chip warn" style={{ flex: "none" }}>Recruiting</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="chip gate num">Code ready</span>
          <span style={{ flex: 1, fontSize: 12, color: "var(--muted)" }}>Starts when full</span>
          <span className="btn s" style={{ minHeight: 40, padding: "0 14px", fontSize: 14 }}>Invite clubs</span>
        </div>
      </div>
      <div className="card row" style={{ padding: "10px 12px", gap: 10, borderStyle: "dashed", fontSize: 12, color: "var(--muted)" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="clock" size={20} /></span>
        <span>Only one fixture can be live for your club at a time. Overlaps show the reason.</span>
      </div>
    </Phone>
  );
}
