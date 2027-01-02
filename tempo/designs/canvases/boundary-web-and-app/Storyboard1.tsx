import { IsoScene, Ico } from "./art";
import { Ball3, Trophy3, Coin3, Credit3 } from "./art3d";
import { PlayerCard } from "./game";
import { Bp, Logo } from "./kit";

// Desktop 1: public landing page. Management only, free, no paid advantage. One CTA.
export default function Landing() {
  const pillars = [
    ["gavel", "Win at the auction", "Bid your private maximum. The winner pays one step of 5 above the runner-up."],
    ["bat", "Set the plan, not the ball", "Choose tactics each over or save a policy. The server plays every delivery."],
    ["trophy", "One club, kept for good", "One franchise per manager with permanent history. No rerolls."],
    ["coin", "Nothing to buy", "Nothing you can buy makes your team stronger."],
  ];
  const facts = [
    ["Management only", "You pick the squad, the tactics and the bids. You never bowl or bat a ball."],
    ["Free to play", "Start with 400 CR and 250 Coins. CR and Coins stay separate and never convert."],
    ["No paid advantage", "No paid credits, no paid training, no real-money entry. Ads never appear during live decisions."],
  ];
  return (
    <Bp style={{ width: 1440, minHeight: 1180 }}>
      <header className="row" style={{ height: 76, padding: "0 64px", justifyContent: "space-between" }}>
        <Logo />
        <nav className="row" style={{ gap: 32, fontWeight: 600, fontSize: 15, color: "var(--muted)" }}>
          <span>How it works</span><span>Leagues</span><span>Fair play</span><span>Install app</span>
          <span className="btn s" style={{ minHeight: 44 }}>Sign in</span>
        </nav>
      </header>
      <section style={{ margin: "0 64px", borderRadius: 6, background: "#1B2557", padding: "64px 64px 56px", display: "grid", gridTemplateColumns: "1fr 600px", gap: 32, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "relative", alignSelf: "center" }}>
          <span className="chip" style={{ background: "rgba(255,255,255,.12)", borderColor: "transparent", color: "#fff" }}>T20 franchise manager, free to play</span>
          <h1 className="serif" style={{ fontSize: 72, lineHeight: 1, margin: "22px 0 18px", whiteSpace: "nowrap", fontWeight: 800 }}>Run a T20 club.<br />Call every over.</h1>
          <p style={{ fontSize: 19, maxWidth: 520, color: "#D5DCF7", margin: 0 }}>A persistent cricket franchise you manage in short, meaningful moments: auctions, lineups and one decision at a time between overs.</p>
          <div className="row" style={{ gap: 20, marginTop: 32 }}>
            <span className="btn p" style={{ minHeight: 60, fontSize: 18, padding: "0 36px" }}>Create your club</span>
            <span style={{ color: "var(--pitch-x)", fontWeight: 700 }}>It takes two minutes. No card needed.</span>
          </div>
          <div className="row num" style={{ gap: 22, marginTop: 34, fontSize: 14, color: "#D5DCF7" }}>
            <span className="row" style={{ gap: 8 }}><Credit3 size={34} />400 CR to start</span>
            <span className="row" style={{ gap: 8 }}><Coin3 size={34} />250 Coins to start</span>
          </div>
        </div>
        <div style={{ position: "relative", height: 470 }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 30 }}><IsoScene width={600} /></div>
          <div style={{ position: "absolute", left: 0, top: 0 }}><Trophy3 size={130} /></div>
          <div style={{ position: "absolute", right: 10, top: 6 }}><Ball3 size={96} /></div>
          <div className="raise" style={{ position: "absolute", left: 0, bottom: 0, width: 300, padding: "14px 18px" }}>
            <div className="row" style={{ justifyContent: "space-between" }}><span className="chip live">Live, over 14.3</span><span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Decision in 0:14</span></div>
            <div className="serif num" style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.1 }}>112/4</div>
            <div style={{ color: "var(--muted)", fontSize: 13 }}>Need 56 off 33, required rate 10.18</div>
          </div>
          <div style={{ position: "absolute", right: 0, bottom: 0, display: "flex", gap: 10 }}>
            <PlayerCard n="Aarav Nandal" role="Opener" ovr={78} age={24} form="up" w={118} />
            <PlayerCard n="Sami Karlsen" role="Fast bowler" ovr={77} age={26} form="up" icon="ball" w={118} />
          </div>
        </div>
      </section>
      <section style={{ padding: "40px 64px 24px", display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 64 }}>
        <div>
          <div className="serif" style={{ fontSize: 36, fontWeight: 800, lineHeight: 1.1, maxWidth: "14ch" }}>You manage. The server plays.</div>
          <p style={{ color: "var(--muted)", fontSize: 16, marginTop: 14, maxWidth: "36ch" }}>{facts.map(([, d]) => d).join(" ")}</p>
        </div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {pillars.map(([, t, d], i) => (
            <li key={t} className="row" style={{ gap: 20, alignItems: "baseline", padding: "16px 0", borderTop: i ? "1.5px dashed rgba(255,176,32,.35)" : 0 }}>
              <span className="serif num" style={{ fontSize: 28, fontWeight: 800, color: "var(--bail)", width: 36 }}>{i + 1}</span>
              <div><div style={{ fontSize: 18, fontWeight: 700 }}>{t}</div><div style={{ color: "var(--muted)", fontSize: 15, marginTop: 2, maxWidth: "58ch" }}>{d}</div></div>
            </li>
          ))}
        </ol>
      </section>
      <section style={{ margin: "0 64px", padding: "20px 0 40px", borderTop: "1.5px dashed rgba(255,176,32,.35)" }} className="row">
        <div style={{ flex: 1 }}><div style={{ fontSize: 18, fontWeight: 700 }}>Install it like an app</div><div style={{ color: "var(--muted)", fontSize: 15 }}>Works in your browser today. The Android store release comes after device testing.</div></div>
        <span className="btn s">Add to home screen</span>
      </section>
    </Bp>
  );
}
