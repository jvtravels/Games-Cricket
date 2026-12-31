import { Phone } from "./kit";
import { Portrait, Field, Comm, OverStrip, Raise } from "./game";

// Mobile 7: Live match with the over-boundary decision panel. No ads, no delivery control.
export default function MobMatch() {
  return (
    <Phone active="" noTabs>
      <div className="card" style={{ padding: "12px 16px", background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)", color: "#fff", border: 0, marginTop: 4 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span className="chip live">Live, over 14.3</span><span style={{ fontSize: 12, opacity: .85 }}>Marlow XI chasing 168</span></div>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
          <div className="serif num" style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.05 }}>112/4</div>
          <div style={{ textAlign: "right", paddingBottom: 6 }}><div className="serif num" style={{ fontSize: 22, fontWeight: 800 }}>Need 56 off 33</div><div className="num" style={{ fontSize: 12, opacity: .85 }}>Required rate 10.18</div></div>
        </div>
      </div>
      <OverStrip balls={["1", "0", "4", "W", "2", "6"]} label="Over 14" />
      <Raise style={{ padding: 6 }}><Field w={340} h={196} shot="cover" /></Raise>
      <div className="row" style={{ gap: 10 }}>
        <Raise style={{ flex: 1, padding: 8, gap: 8 }}>
          <div className="row" style={{ gap: 8 }}><Portrait n="Mateo Salgado" size={40} /><div style={{ minWidth: 0 }}><div className="serif" style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.1 }}>M. Salgado</div><div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>31 off 19, SR 163</div></div></div>
        </Raise>
        <Raise style={{ flex: 1, padding: 8 }}>
          <div className="row" style={{ gap: 8 }}><Portrait n="R. Okafor" size={40} /><div style={{ minWidth: 0 }}><div className="serif" style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.1 }}>R. Okafor</div><div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>2-0-19-1, eco 9.5</div></div></div>
        </Raise>
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        <Comm ov="14.3" r="W" text="Okafor beats the drive and takes the off stump. Marlow XI are 4 down." />
        <Comm ov="14.2" r="4" text="Salgado leans into a cover drive, no chance for the sweeper." />
      </div>
      <div style={{ flex: 1 }} />
      <Raise glow style={{ padding: 14, display: "grid", gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Plan over 15</div><span className="chip warn num">Locks 0:14</span></div>
        <div className="row" style={{ gap: 8 }}>{["Defend", "Balanced", "Attack"].map((x, i) => <span key={x} className="btn" style={{ flex: 1, minHeight: 48, background: i === 2 ? "var(--pitch)" : "transparent", color: i === 2 ? "var(--on-pitch)" : "var(--ink)", border: "1.5px solid var(--line)", borderColor: i === 2 ? "var(--pitch)" : "var(--line)" }}>{x}</span>)}</div>
        <span className="btn p">Confirm plan</span>
        <div style={{ fontSize: 11, color: "var(--muted)", textAlign: "center" }}>Missed it? Your saved policy plays.</div>
      </Raise>
    </Phone>
  );
}
