import { Phone, Cr, Coins } from "./kit";
import { Portrait, tierOf, Raise } from "./game";
import { Ico } from "./art";
import { Ball3 } from "./art3d";

// Mobile 1: Home. "My club": next fixture with countdown, lineup, what needs attention. Skipping a week costs nothing.
const lineup = [
  { n: "Aarav Nandal", s: "A. Nandal", ovr: 78, f: "In form" },
  { n: "Sami Karlsen", s: "S. Karlsen", ovr: 77, f: "In form" },
  { n: "Kofi Mensah", s: "K. Mensah", ovr: 75, f: "Steady" },
  { n: "Mateo Salgado", s: "M. Salgado", ovr: 74, f: "Steady" },
];
export default function MobHome() {
  return (
    <Phone active="Home" title="Marlow XI" sub="Harbour Premier, 2nd of 6">
      <div className="card" style={{ padding: 16, background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)", color: "#fff", border: 0, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -6, top: 30, opacity: 0.95 }}><Ball3 size={84} /></div>
        <div className="row" style={{ gap: 8 }}><span className="chip" style={{ background: "rgba(255,255,255,.15)", color: "#fff", borderColor: "transparent" }}>Round 7, next match</span></div>
        <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0" }}>vs Northgate Rovers</div>
        <div style={{ fontSize: 13, opacity: 0.85 }}>Pace pitch, lineup valid, Adaptive policy</div>
        <div className="lbl" style={{ color: "#C9D6FF", marginTop: 10 }}>Lineup locks in</div>
        <div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>02:14:08</div>
        <span className="btn p" style={{ marginTop: 12, width: "100%", boxShadow: "0 0 0 1.5px #8FB0FF inset" }}>Prepare match</span>
      </div>
      <div className="row" style={{ gap: 8 }}><Cr v="400" big /><Coins v="250" big /><span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 2 }}>Separate balances</span></div>
      <Raise style={{ padding: "10px 10px 8px" }}>
        <div className="row" style={{ justifyContent: "space-between", margin: "0 2px 8px" }}><span style={{ fontWeight: 800, fontSize: 14 }}>Top of your XI</span><span style={{ fontSize: 12, color: "var(--pitch-t)", fontWeight: 700 }}>See squad</span></div>
        <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
          {lineup.map((p) => {
            const t = tierOf(p.ovr);
            return (
              <div key={p.n} style={{ flex: 1, minWidth: 0, display: "grid", justifyItems: "center", gap: 3 }}>
                <div style={{ position: "relative" }}>
                  <Portrait n={p.n} size={72} />
                  <span className="serif num" style={{ position: "absolute", left: 0, bottom: 0, minWidth: 28, height: 24, padding: "0 5px", borderRadius: "0 6px 0 6px", background: t.c, color: t.ink, fontWeight: 800, fontSize: 16, display: "grid", placeItems: "center" }} aria-label={`Rating ${p.ovr}, ${t.name}`}>{p.ovr}</span>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{p.s}</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.f}</div>
              </div>
            );
          })}
        </div>
      </Raise>
      <Raise style={{ padding: "6px 14px" }}>
        <div className="lbl" style={{ margin: "4px 0" }}>Needs attention</div>
        {[["You were outbid", "Sami Karlsen, now CR 58", "gavel"], ["Training ready", "Aarav Nandal, pick a skill", "train"]].map(([a, b, ic], i) => (
          <div key={a} className="row" style={{ gap: 12, padding: "6px 0", borderTop: i ? "1px solid var(--line)" : "none", minHeight: 48 }}>
            <span style={{ color: "var(--pitch-t)" }}><Ico n={ic} size={22} /></span>
            <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 15 }}>{a}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{b}</div></div>
            <span style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>
          </div>
        ))}
      </Raise>
      <div style={{ fontSize: 13, color: "var(--muted)", padding: "0 2px" }}>Everything else is optional this week. Skipping a week costs nothing.</div>
    </Phone>
  );
}
