import { Bp, Logo } from "./kit";
import { OBJECTS, Trophy3, Coin3, Credit3, Ball3 } from "./art3d";
import { Burst } from "./game";

// 3D object set and where each one is used.
export default function Objects3D() {
  const use: Record<string, string> = { Ball: "Live match, loading, wicket moment", Bat: "Batting plan, training", Stumps: "Bowling plan, dismissals", Trophy: "Season result, league wins", Coin: "Club Coins, win rewards, wallet", Credit: "CR balance, auction wins", Helmet: "Impact player, lineup" };
  return (
    <Bp style={{ width: 1000, padding: 40, display: "grid", gap: 28 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><Logo /><span className="chip gate">Candidate, pending approval</span></div>
      <div className="serif" style={{ fontSize: 34, fontWeight: 800 }}>Seven lit objects, one light source</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
        {OBJECTS.map(([n, C]) => (
          <div key={n} className="raise" style={{ padding: 16, display: "grid", justifyItems: "center", gap: 6 }}>
            <C size={130} /><div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}>{use[n]}</div>
          </div>
        ))}
        <div className="raise glow" style={{ padding: 16, display: "grid", justifyItems: "center", alignContent: "center" }}>
          <Burst size={200}><Trophy3 size={110} /></Burst><div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Reward moment</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Burst plus object, plays once</div>
        </div>
      </div>
      <div className="row" style={{ gap: 18 }}><Coin3 size={56} /><Credit3 size={56} /><Ball3 size={56} /><div style={{ fontSize: 13, color: "var(--muted)", maxWidth: 520 }}>Small sizes keep their shape. Light from the top left, soft floor shadow, no real-athlete or league artwork. The real app swaps these for pre-rendered images if SVG gets heavy.</div></div>
    </Bp>
  );
}
