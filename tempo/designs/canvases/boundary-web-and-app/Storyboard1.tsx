import { IsoScene, Ico } from "./art";
import { Ball3, Trophy3, Coin3, Credit3 } from "./art3d";
import { PlayerCard } from "./game";
import { Bp, Logo } from "./kit";

// Desktop 1: public landing page. Management only, free, no paid advantage. One CTA.
export default function Landing() {
  const pillars = [
    ["gavel", "Win at the auction", "Bid your private maximum. The winner pays one step of 5 above the runner-up."],
    ["bat", "Set the plan, not the ball", "Choose tactics each over or save a policy. The server plays every delivery."],
    ["trophy", "Own it for good", "One franchise per manager with permanent history. No rerolls."],
    ["shield", "Free, fairly", "Nothing you can buy makes your team stronger. Ever."],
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
      <section style={{ margin: "0 64px", borderRadius: 12, background: "linear-gradient(160deg,#243170,#1B2557 55%,#141B45)", padding: "64px 64px 56px", display: "grid", gridTemplateColumns: "1fr 600px", gap: 32, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "relative", alignSelf: "center" }}>
          <span className="chip" style={{ background: "rgba(255,255,255,.12)", borderColor: "transparent", color: "#fff" }}>T20 franchise manager, free to play</span>
          <h1 className="serif" style={{ fontSize: 88, lineHeight: 1, margin: "22px 0 18px", fontWeight: 800 }}>Build the club.<br />Win the over.</h1>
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
      <section style={{ padding: "28px 64px 0", display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20 }}>
        {facts.map(([t, d]) => (
          <div key={t} className="card" style={{ padding: "18px 22px", borderLeft: "3px solid var(--pitch)" }}>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{t}</div>
            <div style={{ color: "var(--muted)", fontSize: 14, marginTop: 4 }}>{d}</div>
          </div>
        ))}
      </section>
      <section style={{ padding: "28px 64px", display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 20 }}>
        {pillars.map(([ic, t, d]) => (
          <div key={t} className="raise" style={{ padding: 24 }}>
            <div style={{ width: 48, height: 48, borderRadius: 8, background: "var(--field)", color: "var(--pitch-x)", display: "grid", placeItems: "center" }}><Ico n={ic} size={28} /></div>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "12px 0 6px" }}>{t}</div>
            <div style={{ color: "var(--muted)", fontSize: 15 }}>{d}</div>
          </div>
        ))}
      </section>
      <section style={{ margin: "0 64px 48px", padding: "20px 28px", borderRadius: 8, background: "var(--card)", border: "1px solid var(--line)" }} className="row">
        <Ico n="shield" size={34} />
        <div style={{ flex: 1, marginLeft: 16 }}><div className="serif" style={{ fontSize: 26, fontWeight: 800 }}>Install it like an app</div><div style={{ color: "var(--muted)" }}>Works in your browser today. The Android store release comes after device testing.</div></div>
        <span className="btn s">Add to home screen</span>
      </section>
    </Bp>
  );
}
