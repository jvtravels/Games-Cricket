import { Phone } from "./kit";
import { Ico } from "./art";
import { Trophy3, Credit3, Coin3 } from "./art3d";
import { Crest } from "./GroupSquad";

// Mobile 6: Club hub. Identity, two isolated currencies, trophy cabinet, cosmetics, records.
export default function MobClub() {
  const cos: [string, string, string][] = [["Home kit, Floodlight", "Equipped", "own"], ["Crest frame", "Coins 120", "buy"], ["Ground banner", "Coins 80", "buy"]];
  return (
    <Phone active="Club">
      <div className="row" style={{ gap: 14, paddingTop: 10 }}>
        <Crest n="Marlow XI" size={64} tone={3} />
        <div style={{ flex: 1 }}>
          <div className="serif" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>Marlow XI</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Founded 2026, manager Harper K.</div>
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <div className="raise row" style={{ flex: 1, padding: "8px 10px", gap: 8 }}>
          <Credit3 size={36} />
          <div><div className="lbl">Credits</div><div className="serif num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>400</div></div>
        </div>
        <div className="raise row" style={{ flex: 1, padding: "8px 10px", gap: 8 }}>
          <Coin3 size={36} />
          <div><div className="lbl">Club Coins</div><div className="serif num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1, color: "var(--bail)" }}>250</div></div>
        </div>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: -4 }}>Credits are competitive. Coins are cosmetic. They never convert.</div>
      <div className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="serif" style={{ fontSize: 19, fontWeight: 800 }}>Trophy cabinet</span>
          <span className="chip num">1 title</span>
        </div>
        <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
          <div style={{ flex: 1.2, borderRadius: 6, background: "linear-gradient(180deg,#27377F,#141B45)", display: "grid", justifyItems: "center", padding: "6px 4px", border: "1.5px solid var(--pitch-t)" }}>
            <Trophy3 size={64} />
            <div style={{ fontSize: 12, fontWeight: 700 }}>Harbour Premier</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Season 2, champions</div>
          </div>
          {["Runners-up, Season 1", "Next title"].map((t, i) => (
            <div key={t} style={{ flex: 1, borderRadius: 6, border: "1.5px dashed var(--line)", display: "grid", justifyItems: "center", alignContent: "center", gap: 4, padding: 6, textAlign: "center", color: "var(--muted)" }}>
              <Ico n="trophy" size={28} />
              <div style={{ fontSize: 12 }}>{t}</div>
              <div style={{ fontSize: 12 }}>{i ? "Empty shelf" : "Plaque"}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: -4 }}>
        <span className="serif" style={{ fontSize: 19, fontWeight: 800 }}>Cosmetics</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--pitch-t)" }}>Open shop</span>
      </div>
      <div className="row" style={{ gap: 8 }}>
        {cos.map(([t, p, k]) => (
          <div key={t} className="raise" style={{ flex: 1, padding: 8, display: "grid", gap: 4, justifyItems: "center", textAlign: "center" }}>
            {k === "own" ? <Crest n="Marlow XI" size={30} tone={0} /> : <span style={{ width: 33, height: 33, borderRadius: 6, background: "var(--field)", display: "grid", placeItems: "center", color: "var(--pitch-t)" }}><Ico n="shield" size={20} /></span>}
            <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>{t}</div>
            <span className="chip num" style={{ height: 22, color: k === "own" ? "var(--pitch-t)" : "var(--bail)" }}>{p}</span>
          </div>
        ))}
      </div>
      <div className="raise" style={{ padding: "0 12px" }}>
        {[["chart", "Statistics Centre"], ["trophy", "Club history"], ["user", "Settings and support"]].map(([i, x], k) => (
          <div key={x} className="row" style={{ minHeight: 42, gap: 12, borderTop: k ? "1px solid var(--line)" : "none", fontWeight: 700, fontSize: 15 }}>
            <span style={{ color: "var(--pitch-t)" }}><Ico n={i} size={20} /></span><span style={{ flex: 1 }}>{x}</span><span style={{ color: "var(--muted)" }}>›</span>
          </div>
        ))}
      </div>
    </Phone>
  );
}
