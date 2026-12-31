import { Bp, DeskNav, Stat, Cr } from "./kit";
import { squad } from "./data";
import { PlayerRow, Portrait } from "./game";
import { Coin3, Credit3, Trophy3 } from "./art3d";
import { Ico } from "./art";

// Desktop 2: Home dashboard. The next fixture is the one glowing item.
const forms = ["up", "flat", "up", "down", "flat", "up", "flat", "down"] as const;
export default function Dashboard() {
  return (
    <Bp style={{ width: 1440, minHeight: 1000 }}>
      <DeskNav active="Home" />
      <main style={{ padding: "28px 40px", display: "grid", gridTemplateColumns: "2fr 1fr", gap: 24 }}>
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div><div className="lbl">Good evening, Harper</div><h1 className="serif" style={{ fontSize: 40, margin: 0 }}>Marlow XI</h1></div>
            <span className="btn p">Prepare match</span>
          </div>
          <section className="raise glow" style={{ padding: 28, background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)" }}>
            <div className="row" style={{ justifyContent: "space-between" }}><span className="chip" style={{ background: "rgba(255,255,255,.12)", borderColor: "transparent", color: "#fff" }}>Harbour Premier, Round 7</span><span className="num" style={{ color: "#D5DCF7" }}>Locks in 02:14:08</span></div>
            <div className="row" style={{ justifyContent: "space-between", margin: "22px 0 14px" }}>
              <div className="row" style={{ gap: 16 }}><Portrait n="Aarav Nandal" size={64} /><div className="serif" style={{ fontSize: 40, fontWeight: 800 }}>Marlow XI</div></div>
              <div className="serif" style={{ fontSize: 24, opacity: .7 }}>v</div>
              <div className="row" style={{ gap: 16 }}><div className="serif" style={{ fontSize: 40, fontWeight: 800 }}>Northgate Rovers</div><Portrait n="Kian Doyle" size={64} /></div>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{["Pace-friendly pitch", "Lineup valid", "Policy: Adaptive", "No manual play needed"].map((t) => <span key={t} className="chip" style={{ background: "rgba(255,255,255,.1)", borderColor: "transparent", color: "#fff" }}>{t}</span>)}</div>
          </section>
          <section className="card" style={{ padding: 22 }}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}><div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Squad health</div><span style={{ color: "var(--pitch-t)", fontWeight: 700 }}>Open squad</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {squad.slice(0, 8).map((p, i) => <PlayerRow key={p.n} n={p.n} role={`${p.r}, age ${p.age}`} ovr={p.ovr} form={forms[i]} h={68} />)}
            </div>
          </section>
          <section className="card" style={{ padding: 22 }}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}><div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Market watch</div><span style={{ color: "var(--pitch-t)", fontWeight: 700 }}>Open market</span></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <PlayerRow n="Sami Karlsen" role="Fast bowler, 26, ends in 1:12:44" ovr={77} h={68} right={<span className="row num" style={{ fontWeight: 800, gap: 6 }}><Credit3 size={26} />CR 58</span>} />
              <PlayerRow n="Dara Okonjo" role="Spinner, 23, system auction, 18 h" ovr={71} h={68} right={<span className="row num" style={{ fontWeight: 800, gap: 6 }}><Credit3 size={26} />CR 44</span>} />
            </div>
          </section>
        </div>
        <aside style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section className="raise" style={{ padding: 22, display: "grid", gap: 14 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Your wallet</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="card row" style={{ padding: 12, gap: 8 }}><Credit3 size={52} /><Stat l="Credits (CR)" v="400" s="In bids: 0" /></div>
              <div className="card row" style={{ padding: 12, gap: 8 }}><Coin3 size={52} /><Stat l="Club Coins" v="250" s="Cosmetics only" /></div>
            </div>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>Next CR grant in 12 days. CR and Coins never convert.</div>
          </section>
          <section className="card" style={{ padding: 22 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>Needs attention</div>
            {[["You were outbid", "Sami Karlsen, now CR 58", "Bid again", "gavel"], ["Training ready", "Aarav Nandal, power hitting", "Train", "train"], ["Lineup saved", "Round 7 policy confirmed", "View", "shield"]].map(([a, b, c, ic], i) => (
              <div key={a} className="row" style={{ gap: 12, padding: "12px 0", borderTop: i ? "1px solid var(--line)" : 0 }}>
                <span style={{ width: 36, height: 36, borderRadius: 8, background: "var(--field)", display: "grid", placeItems: "center", color: i === 0 ? "var(--ball-t)" : "var(--pitch-x)" }}><Ico n={ic} size={20} /></span>
                <div style={{ flex: 1 }}><div style={{ fontWeight: 700 }}>{a}</div><div style={{ fontSize: 13, color: "var(--muted)" }}>{b}</div></div><span style={{ color: "var(--pitch-t)", fontWeight: 700 }}>{c}</span>
              </div>
            ))}
          </section>
          <section className="card row" style={{ padding: 22, gap: 16 }}>
            <Trophy3 size={84} />
            <div><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Harbour Premier</div><div className="num" style={{ color: "var(--muted)", fontSize: 14 }}>2nd of 6, 8 points</div><div style={{ color: "var(--pitch-t)", fontWeight: 700, marginTop: 4 }}>Open table</div></div>
          </section>
          <section className="card" style={{ padding: 22 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>This week, optional</div>
            {["Train one skill", "Check lineup against the market", "Prepare Round 8 plan"].map((t, i) => <div key={t} className="row" style={{ gap: 10, padding: "6px 0" }}><span style={{ width: 18, height: 18, borderRadius: 5, border: "1.5px solid var(--pitch)", background: i === 0 ? "var(--pitch)" : "transparent" }} />{t}</div>)}
            <div className="row" style={{ fontSize: 12, color: "var(--muted)", marginTop: 8, gap: 6 }}>Skipping a week costs nothing. <Cr v="0" /></div>
          </section>
        </aside>
      </main>
    </Bp>
  );
}
