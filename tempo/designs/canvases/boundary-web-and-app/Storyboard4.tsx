import { Bp, DeskNav } from "./kit";
import { squad } from "./data";
import { PlayerCard, PlayerRow, Portrait } from "./game";
import { Ico } from "./art";

// Desktop 4: Squad and lineup. Roster 16 to 22, XI with keeper and 5 bowlers, 5 Impact nominees.
const more = [
  { n: "Jonas Reiter", r: "Fast bowler", age: 27, ovr: 69 },
  { n: "Nico Alvarez", r: "Batter", age: 23, ovr: 68 },
  { n: "Emil Voss", r: "Fast bowler", age: 24, ovr: 67 },
  { n: "Kian Doyle", r: "Spinner", age: 30, ovr: 66 },
];
const forms = ["up", "flat", "down", "up", "flat", "flat", "up", "down"] as const;
export default function SquadDesk() {
  const checks = [["11 distinct players", true], ["Wicketkeeper in XI", true], ["At least 5 usable bowlers", false], ["Impact nominees outside XI (5)", true]] as const;
  const rest = [...squad.slice(3).map((p) => ({ n: p.n, r: p.r, age: p.age, ovr: p.ovr })), ...more];
  const icons = ["bat", "shield", "bat"];
  return (
    <Bp style={{ width: 1440, minHeight: 960 }}>
      <DeskNav active="Squad" />
      <main style={{ padding: "24px 40px", display: "grid", gridTemplateColumns: "1fr 420px", gap: 24 }}>
        <section style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div><h1 className="serif" style={{ margin: 0, fontSize: 40 }}>Squad</h1><div style={{ color: "var(--muted)", fontSize: 14 }}>18 players, roster must stay between 16 and 22</div></div>
            <div className="row" style={{ gap: 8 }}>{["All", "Batters", "Bowlers", "All-rounders", "Keepers"].map((f, i) => <span key={f} className="chip" style={{ height: 34, background: i ? "transparent" : "var(--pitch)", color: i ? "var(--ink)" : "var(--on-pitch)", borderColor: i ? "var(--line)" : "var(--pitch)" }}>{f}</span>)}</div>
          </div>
          <div className="row" style={{ gap: 16 }}>
            {squad.slice(0, 3).map((p, i) => <PlayerCard key={p.n} n={p.n} role={p.r} ovr={p.ovr} age={p.age} form={forms[i]} icon={icons[i]} w={200} tag={i === 0 ? "C" : undefined} />)}
            <div className="card" style={{ flex: 1, alignSelf: "stretch", padding: 20, display: "grid", alignContent: "center", gap: 8 }}>
              <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Strongest XI core</div>
              <div style={{ color: "var(--muted)", fontSize: 14 }}>Your top three by rating. Tap a card to move a player in or out of the XI.</div>
              <div className="row num" style={{ gap: 18, marginTop: 6 }}><div><div className="serif" style={{ fontSize: 32, fontWeight: 800 }}>11</div><div className="lbl">In XI</div></div><div><div className="serif" style={{ fontSize: 32, fontWeight: 800 }}>7</div><div className="lbl">Bench</div></div><div><div className="serif" style={{ fontSize: 32, fontWeight: 800 }}>5</div><div className="lbl">Impact</div></div></div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {rest.map((p, i) => <PlayerRow key={p.n} n={p.n} role={`${p.r}, ${p.age}, ${i < 4 ? "In XI" : "Bench"}`} ovr={p.ovr} form={forms[i % 8]} h={68} right={<div style={{ display: "grid", color: "var(--muted)", fontSize: 12, lineHeight: "20px" }}><span aria-label="Move up">▲</span><span aria-label="Move down">▼</span></div>} />)}
          </div>
          <div className="row" style={{ justifyContent: "center", color: "var(--pitch-t)", fontWeight: 700 }}>Show 6 more players</div>
        </section>
        <aside style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="raise" style={{ padding: 22 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Lineup check</div>
            {checks.map(([t, ok]) => <div key={t} className="row" style={{ gap: 10, padding: "8px 0", alignItems: "flex-start" }}><span style={{ width: 22, height: 22, borderRadius: 22, display: "grid", placeItems: "center", background: ok ? "var(--pitch)" : "var(--ball)", color: "#fff", fontSize: 13, fontWeight: 800, flex: "none" }} aria-hidden>{ok ? "✓" : "!"}</span><span style={{ fontWeight: ok ? 500 : 700 }}>{t}{ok ? "" : ", you have 4. Swap Tomas Vela (spinner, bench) into the XI."}</span></div>)}
            <span className="btn p" style={{ marginTop: 12, width: "100%", opacity: .45 }} aria-disabled>Save lineup</span>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>Unsaved changes are kept if the page reloads.</div>
          </div>
          <div className="card" style={{ padding: 22 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>Batting order</div>
            {squad.slice(0, 5).map((p, i) => <div key={p.n} className="row" style={{ gap: 12, padding: "8px 0", borderTop: "1px solid var(--line)" }}><b className="num" style={{ width: 20 }}>{i + 1}</b><Portrait n={p.n} size={32} /><span style={{ flex: 1, fontWeight: 600 }}>{p.n}</span><span style={{ color: "var(--muted)" }} aria-label="Move up">▲</span><span style={{ color: "var(--muted)" }} aria-label="Move down">▼</span></div>)}
          </div>
          <div className="card" style={{ padding: 22 }}>
            <div className="row" style={{ gap: 8, marginBottom: 8 }}><Ico n="chart" size={22} /><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Tactics policy</div></div>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{["Balanced", "Adaptive", "Aggressive", "Conservative"].map((x, i) => <span key={x} className="chip" style={{ height: 34, background: i === 1 ? "var(--pitch)" : "transparent", color: i === 1 ? "var(--on-pitch)" : "var(--ink)", borderColor: i === 1 ? "var(--pitch)" : "var(--line)" }}>{x}</span>)}</div>
            <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>You set intent. You never control a delivery.</div>
          </div>
        </aside>
      </main>
    </Bp>
  );
}
