import { Bp, DeskNav, Cr, Coins } from "./kit";
import { table } from "./data";
import { PlayerRow, Portrait } from "./game";
import { Trophy3, Coin3, Credit3 } from "./art3d";

// Desktop 5: League hub. Standings, the live fixture (the one glowing item) and the gated league-fee join panel.
const crest = ["#3D63F5", "#2C47B8", "#5B7BFF", "#233A9E", "#8FB0FF", "#1B2557"];
export default function LeagueDesk() {
  const rewards = [["1st", "375"], ["2nd", "185"], ["3rd", "110"], ["4th", "75"], ["5th and 6th", "50"]];
  return (
    <Bp style={{ width: 1440, minHeight: 960 }}>
      <DeskNav active="Leagues" />
      <main style={{ padding: "24px 40px", display: "grid", gridTemplateColumns: "1fr 400px", gap: 24 }}>
        <section style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="row" style={{ gap: 20 }}>
            <Trophy3 size={110} />
            <div>
              <div className="row" style={{ gap: 8 }}><span className="chip">Public</span><span className="chip">6 teams, 15 fixtures</span><span className="chip live">Round 7 of 10</span></div>
              <h1 className="serif" style={{ fontSize: 48, margin: "8px 0 0", lineHeight: 1 }}>Harbour Premier</h1>
            </div>
          </div>
          <div className="raise glow row" style={{ padding: "16px 22px", gap: 18, background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)" }}>
            <span className="chip live">Live, over 14.3</span>
            <div className="row" style={{ gap: 12, flex: 1, justifyContent: "center" }}>
              <Portrait n="Aarav Nandal" size={44} /><span className="serif" style={{ fontSize: 26, fontWeight: 800 }}>Marlow XI</span>
              <span className="serif num" style={{ fontSize: 34, fontWeight: 800, padding: "0 12px" }}>112/4</span>
              <span className="serif" style={{ fontSize: 26, fontWeight: 800 }}>Northgate Rovers</span><Portrait n="Kian Doyle" size={44} />
            </div>
            <span className="btn p" style={{ minHeight: 44 }}>Open match centre</span>
          </div>
          <div className="row" style={{ gap: 28, borderBottom: "1px solid var(--line)" }}>{["Standings", "Fixtures", "Participants and rules", "Bracket"].map((t, i) => <div key={t} style={{ padding: "10px 2px", fontWeight: 700, color: i ? "var(--muted)" : "var(--pitch-t)", borderBottom: i ? "3px solid transparent" : "3px solid var(--pitch)" }}>{t}</div>)}</div>
          <div className="card" style={{ padding: 8 }}>
            <table>
              <thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>L</th><th>T</th><th>NRR</th><th>Pts</th></tr></thead>
              <tbody>
                {table.map((r, k) => {
                  const me = String(r[1]).startsWith("Your");
                  const name = me ? "Marlow XI" : String(r[1]);
                  return <tr key={r[0]} style={{ background: me ? "var(--field)" : undefined, fontWeight: me ? 700 : 400 }}>
                    <td className="num">{r[0]}</td>
                    <td><div className="row" style={{ gap: 10 }}><span style={{ width: 24, height: 24, borderRadius: 6, background: crest[k], display: "grid", placeItems: "center", color: "#fff", fontSize: 12, fontWeight: 800 }} aria-hidden>{name[0]}</span>{name}{me && <span className="chip" style={{ height: 20, fontSize: 11 }}>You</span>}</div></td>
                    {r.slice(2).map((c, i) => <td key={i} className="num">{c}</td>)}</tr>;
                })}
              </tbody>
            </table>
            <div style={{ fontSize: 12, color: "var(--muted)", padding: "8px 12px" }}>Ranked by points, then net run rate to 3 decimals. Win 2, tie 1, loss 0.</div>
          </div>
          <div className="card" style={{ padding: 18, display: "grid", gap: 10 }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>League leaders</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <PlayerRow n="Aarav Nandal" role="Most runs, Marlow XI" ovr={78} h={64} right={<span className="serif num" style={{ fontSize: 22, fontWeight: 800 }}>284</span>} />
              <PlayerRow n="Sami Karlsen" role="Most wickets, Marlow XI" ovr={77} h={64} right={<span className="serif num" style={{ fontSize: 22, fontWeight: 800 }}>13</span>} />
            </div>
          </div>
        </section>
        <aside style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="raise" style={{ padding: 24, display: "grid", gap: 14 }}>
            <div className="row" style={{ justifyContent: "space-between" }}><div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Join a league</div><span className="chip gate">Off by default</span></div>
            <div style={{ fontSize: 14, color: "var(--muted)" }}>Virtual in-game fees only, behind a flag. Never purchasable, never convertible, never withdrawable. There is no prize pool.</div>
            <div className="row" style={{ gap: 8 }}>{[5, 10, 15].map((f) => <span key={f} className="btn num" style={{ flex: 1, minHeight: 46, background: f === 10 ? "var(--pitch)" : "transparent", color: f === 10 ? "var(--on-pitch)" : "var(--ink)", borderColor: f === 10 ? "var(--pitch)" : "var(--line)" }}>CR {f}</span>)}</div>
            <div className="div" />
            <div className="row num" style={{ justifyContent: "space-between" }}><span>Entry fee</span><span className="row" style={{ gap: 6 }}><Credit3 size={26} /><b>CR 10</b></span></div>
            <div className="row num" style={{ justifyContent: "space-between" }}><span>Balance after</span><Cr v="390" /></div>
            <div className="row num" style={{ justifyContent: "space-between" }}><span>Next CR grant</span><span>+75 in 12 days</span></div>
            <span className="btn p">Confirm and join</span>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Join as many leagues as you like. One fixture can be active per club at a time.</div>
          </div>
          <div className="card" style={{ padding: 24 }}>
            <div className="row" style={{ gap: 12 }}><Coin3 size={56} /><div><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Rewards at the end</div><div style={{ fontSize: 14, color: "var(--muted)" }}>Coins for table position. Cosmetics only.</div></div></div>
            <div style={{ marginTop: 10 }}>{rewards.map(([a, b]) => <div key={a} className="row num" style={{ justifyContent: "space-between", padding: "8px 0", borderTop: "1px solid var(--line)", fontSize: 14 }}><span>{a}</span><Coins v={b} /></div>)}</div>
          </div>
        </aside>
      </main>
    </Bp>
  );
}
