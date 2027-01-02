import { Bp, Logo } from "./kit";
import { Ico, ICONS, BallFlat, StumpsFlat, PitchTop, IsoScene, Ball3D } from "./art";

// Visual language part 2: icons, illustration, and where 3D is allowed.
const names = Object.keys(ICONS);
const labels: Record<string, string> = { ball: "Match", stumps: "Wickets", bat: "Batting", gavel: "Auction", clock: "Timer", swap: "Transfer", coin: "Coins", credit: "Credits", shield: "Club", trophy: "League", chart: "Stats", bell: "Alerts", lock: "Locked", user: "Manager", train: "Training", scout: "Scouting" };
const rules: [string, string][] = [
  ["Where 3D appears", "Landing hero, onboarding, first-club reveal, trophy and reward moments, loading."],
  ["Where it never appears", "Live decisions, auction bidding, tables, forms, anything with a countdown. Data screens stay flat."],
  ["How it is built", "Isometric SVG computed from ground coordinates, with one gradient per solid. No images, no libraries, original shapes only."],
  ["Motion", "One slow ball drift on the landing hero. Reduced motion shows the still frame. No motion on data screens."],
  ["Accessibility", "Art is decorative: hidden from screen readers unless it carries meaning, which then needs a text label."],
  ["Licensing", "No real players, teams, leagues or logos. Fictional clubs only."],
];

export default function VisualsGuide() {
  return (
    <Bp style={{ width: 1100, padding: 48, display: "grid", gap: 40 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><Logo /><span className="chip gate">Candidate, pending approval</span></div>

      <section>
        <div className="serif" style={{ fontSize: 30, fontWeight: 800 }}>Icons</div>
        <div style={{ color: "var(--muted)", fontSize: 14, margin: "4px 0 16px" }}>24 px grid, 1.75 px stroke, round caps, outline only. Always paired with a text label.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8,1fr)", gap: 12 }}>
          {names.map((n) => (
            <div key={n} className="card" style={{ padding: "16px 8px", display: "grid", justifyItems: "center", gap: 8 }}>
              <Ico n={n} size={28} /><span style={{ fontSize: 13 }}>{labels[n] ?? n}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="serif" style={{ fontSize: 30, fontWeight: 800 }}>Flat illustration</div>
        <div style={{ color: "var(--muted)", fontSize: 14, margin: "4px 0 16px" }}>Two colours plus ink. For empty states, errors and the data screens.</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
          <div className="card" style={{ padding: 24, display: "grid", justifyItems: "center", gap: 10 }}><BallFlat /><b>No live fixture</b><span style={{ color: "var(--muted)", fontSize: 13, textAlign: "center" }}>Your next match locks in 2 hours.</span></div>
          <div className="card" style={{ padding: 24, display: "grid", justifyItems: "center", gap: 10 }}><StumpsFlat /><b>No bids yet</b><span style={{ color: "var(--muted)", fontSize: 13, textAlign: "center" }}>Open the market and find a player.</span></div>
          <div className="card" style={{ padding: 24, display: "grid", justifyItems: "center", gap: 6 }}><PitchTop w={110} /><b>Pick your lineup</b><span style={{ color: "var(--muted)", fontSize: 13, textAlign: "center" }}>Top-down pitch for squad and tactics.</span></div>
        </div>
      </section>

      <section>
        <div className="serif" style={{ fontSize: 30, fontWeight: 800 }}>3D visuals</div>
        <div style={{ color: "var(--muted)", fontSize: 14, margin: "4px 0 16px" }}>Defined as a small set with strict rules, so depth stays special.</div>
        <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 16 }}>
          <div className="card" style={{ padding: 16, display: "grid", justifyItems: "center" }}><IsoScene width={560} /><span style={{ color: "var(--muted)", fontSize: 13 }}>Isometric ground: hero and onboarding</span></div>
          <div className="card" style={{ padding: 16, display: "grid", justifyItems: "center", alignContent: "center", gap: 8 }}><Ball3D size={200} /><span style={{ color: "var(--muted)", fontSize: 13 }}>Shaded ball: rewards and loading</span></div>
        </div>
        <table style={{ marginTop: 20 }}><tbody>{rules.map(([k, v]) => <tr key={k}><td style={{ width: 220, fontWeight: 700 }}>{k}</td><td style={{ textAlign: "left" }}>{v}</td></tr>)}</tbody></table>
      </section>
    </Bp>
  );
}
