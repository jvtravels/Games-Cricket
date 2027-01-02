import { navigate } from "../../nav";
import { IsoScene } from "../../ui/art";
import { Ball3, Trophy3 } from "../../ui/art3d";
import { Bp, Logo } from "../../ui/kit";

// Public landing for signed-out visitors on wide screens. One call to action: sign in or create a club.
const PILLARS: [string, string][] = [
  ["Win at the auction", "Bid your private maximum. The winner pays one step above the runner-up, never more than their maximum."],
  ["Set the plan, not the ball", "Choose tactics between overs or save a policy. The server plays every delivery."],
  ["One club, kept for good", "One franchise per manager with permanent history. No rerolls."],
  ["Nothing to buy", "Nothing you can buy makes your team stronger."],
];
const FACTS = "Management only: you pick the squad, the tactics and the bids, and never bowl or bat a ball. Free to play, with no paid advantage and no real-money entry. Ads never appear during live decisions.";
const rule = "1.5px dashed var(--seam-soft)";

export function DesktopLanding() {
  const go = () => navigate("s01");
  return (
    <Bp style={{ width: "100%", minHeight: "100dvh", overflowY: "auto" }}>
      <div style={{ maxWidth: 1312, margin: "0 auto" }}>
        <header className="row" style={{ height: 76, padding: "0 32px", justifyContent: "space-between" }}>
          <Logo />
          <button type="button" className="btn s" style={{ minHeight: 44 }} onClick={go}>Sign in</button>
        </header>
        <section style={{ margin: "0 32px", borderRadius: 6, background: "var(--hero)", padding: "56px 56px 48px", display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,520px)", gap: 32, overflow: "hidden" }}>
          <div style={{ alignSelf: "center" }}>
            <span className="chip" style={{ background: "var(--hi-soft)", borderColor: "transparent", color: "var(--on-pitch)" }}>T20 franchise manager, free to play</span>
            <h1 className="serif" style={{ fontSize: 68, lineHeight: 1, margin: "22px 0 18px", fontWeight: 800 }}>Run a T20 club.<br />Call every over.</h1>
            <p style={{ fontSize: 19, maxWidth: 520, color: "var(--hero-t)", margin: 0 }}>A persistent cricket franchise you manage in short, meaningful moments: auctions, lineups and one decision at a time between overs.</p>
            <div className="row" style={{ gap: 20, marginTop: 32, flexWrap: "wrap" }}>
              <button type="button" className="btn p" style={{ minHeight: 60, fontSize: 18, padding: "0 36px" }} onClick={go}>Create your club</button>
              <span style={{ color: "var(--pitch-x)", fontWeight: 700 }}>No card needed.</span>
            </div>
          </div>
          <div aria-hidden style={{ position: "relative", height: 400 }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 30 }}><IsoScene width={520} /></div>
            <div style={{ position: "absolute", left: 0, top: 0 }}><Trophy3 size={120} /></div>
            <div style={{ position: "absolute", right: 10, top: 6 }}><Ball3 size={90} /></div>
          </div>
        </section>
        <section style={{ padding: "40px 32px 24px", display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: 64 }}>
          <div>
            <h2 className="serif" style={{ fontSize: 36, fontWeight: 800, lineHeight: 1.1, maxWidth: "14ch", margin: 0 }}>You manage. The server plays.</h2>
            <p style={{ color: "var(--muted)", fontSize: 16, marginTop: 14, maxWidth: "40ch" }}>{FACTS}</p>
          </div>
          <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {PILLARS.map(([t, d], i) => (
              <li key={t} className="row" style={{ gap: 20, alignItems: "baseline", padding: "16px 0", borderTop: i ? rule : 0 }}>
                <span className="serif num" style={{ fontSize: 28, fontWeight: 800, color: "var(--pitch-t)", width: 36 }}>{i + 1}</span>
                <div><div style={{ fontSize: 18, fontWeight: 700 }}>{t}</div><div style={{ color: "var(--muted)", fontSize: 15, marginTop: 2, maxWidth: "58ch" }}>{d}</div></div>
              </li>
            ))}
          </ol>
        </section>
        <section className="row" style={{ margin: "0 32px", padding: "20px 0 40px", borderTop: rule }}>
          <div><div style={{ fontSize: 18, fontWeight: 700 }}>Works in your browser</div><div style={{ color: "var(--muted)", fontSize: 15 }}>Install it from your browser to open it like an app. No store download needed.</div></div>
        </section>
        <nav aria-label="Legal" className="row" style={{ margin: "0 32px", padding: "0 0 32px", gap: 20, fontSize: 14 }}>
          <a href="/privacy" style={{ color: "var(--pitch-t)" }}>Privacy Notice</a>
          <a href="/terms" style={{ color: "var(--pitch-t)" }}>Terms of Play</a>
          <a href="/cookies" style={{ color: "var(--pitch-t)" }}>Cookies and ads</a>
        </nav>
      </div>
    </Bp>
  );
}
