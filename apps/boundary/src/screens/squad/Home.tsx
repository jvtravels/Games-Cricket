import { useMemo } from "react";
import { Phone, Cr, Coins } from "../../ui/kit";
import { PlayerCard, Raise } from "../../ui/game";
import { Ico } from "../../ui/art";
import { Crest, CREST_PAL } from "../../ui/GroupSquad";
import { navigate } from "../../nav";
import { AppHeader, formatCredits } from "../../ui/AppHeader";
import { useGame, lineupIssues, standings } from "../../store";
import { ISSUE_TEXT, surname } from "./common";

const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4]}`;

export function HomeScreen() {
  const clubName = useGame((s) => s.clubName);
  const crestIx = useGame((s) => s.crest);
  const kit = CREST_PAL[crestIx % CREST_PAL.length][0];
  const cr = useGame((s) => s.cr);
  const coins = useGame((s) => s.coins);
  const listings = useGame((s) => s.listings);
  const squad = useGame((s) => s.squad);
  const saved = useGame((s) => s.savedLineup);
  const clubs = useGame((s) => s.clubs);
  const fixtures = useGame((s) => s.fixtures);
  const round = useGame((s) => s.round);
  const match = useGame((s) => s.match);
  const table = useMemo(() => standings(clubs, fixtures), [clubs, fixtures]);
  const issues = lineupIssues(squad, saved);
  const reserved = listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0);
  const liveCount = listings.filter((l) => l.status === "live").length;
  const fx = fixtures.find((f) => f.round === round && (f.home === "marlow" || f.away === "marlow") && !f.result);
  const opp = fx ? clubs.find((c) => c.id === (fx.home === "marlow" ? fx.away : fx.home)) : undefined;
  const pos = table.findIndex((t) => t.user) + 1;
  const top = saved.xi.map((id) => squad.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p).sort((a, b) => b.ovr - a.ovr).slice(0, 6);
  return (
    <Phone active="Home" title={clubName} sub={`Harbour Premier, ${ord(pos)} of ${table.length}`}
      header={<AppHeader clubName={clubName} purse={formatCredits(cr - reserved)} coins={coins} unread={issues.length > 0 || liveCount > 0} crest={<Crest n={clubName} size={36} tone={crestIx} />} onWallet={() => navigate("s41")} onActivity={() => navigate("notifications")} />}>
      <div className="card" style={{ padding: 16, background: "linear-gradient(160deg,var(--hero-hi),var(--hero) 60%,var(--hero-lo))", color: "var(--on-pitch)", border: 0, position: "relative", overflow: "hidden" }}>
        <svg aria-hidden width="100%" height="100%" viewBox="0 0 320 200" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <polygon points="40,0 80,0 150,200 -30,200" fill="var(--pitch-t)" opacity=".07" /><polygon points="240,0 280,0 350,200 170,200" fill="var(--pitch-t)" opacity=".07" />
        </svg>
        {opp && fx ? (
          <>
            <div className="row" style={{ gap: 8, position: "relative" }}><span className="chip" style={{ background: "var(--hi)", color: "var(--on-pitch)", borderColor: "transparent" }}>Round {round}, next match</span></div>
            <div className="row" style={{ justifyContent: "space-between", margin: "14px 4px 0", position: "relative" }} aria-hidden>
              <Crest n={clubName} size={52} tone={crestIx} />
              <span className="serif" style={{ fontSize: 30, fontWeight: 800, color: "var(--pitch-t)", letterSpacing: 2 }}>VS</span>
              <Crest n={opp.name} size={52} tone={Array.from(opp.id).reduce((a, c) => a + c.charCodeAt(0), 0)} />
            </div>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0", position: "relative" }}>{fx.home === "marlow" ? "vs" : "at"} {opp.name}</div>
            <div style={{ fontSize: 13, opacity: 0.85, position: "relative" }}>{issues.length ? "Lineup needs attention" : "Lineup valid"}</div>
            <button className="btn p" onClick={() => navigate(match ? "live" : "s29")} aria-label={match ? "Resume match" : "Prepare match"} style={{ marginTop: 14, width: "100%", position: "relative", boxShadow: "0 0 0 1.5px var(--pitch-t) inset" }}>{match ? "Resume match" : "Prepare match"}</button>
          </>
        ) : (
          <>
            <div className="chip" style={{ background: "var(--hi)", color: "var(--on-pitch)", borderColor: "transparent" }}>Season</div>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0" }}>No fixture to play</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>All scheduled rounds are complete.</div>
          </>
        )}
      </div>
      <div className="row" style={{ gap: 8 }}><Cr v={cr - reserved} big /><Coins v={coins} big /><span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 2 }}>{reserved ? `CR ${reserved} reserved` : ""}</span></div>
      {issues.length > 0 && (
        <button onClick={() => navigate("s18")} aria-label="Fix lineup" className="card row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", border: "1.5px solid var(--pitch)", borderRadius: 6, background: "var(--card)" }}>
          <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="lock" size={20} /></span>
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{ISSUE_TEXT[issues[0]][0]}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Your saved lineup is not match-ready. Tap to fix.</div></div>
          <span style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>
        </button>
      )}
      <Raise style={{ padding: "10px 10px 8px" }}>
        <div className="row" style={{ justifyContent: "space-between", margin: "0 2px 8px" }}><span style={{ fontWeight: 800, fontSize: 14 }}>Top of your XI</span><button onClick={() => navigate("squad")} style={{ all: "unset", cursor: "pointer", fontSize: 13, color: "var(--pitch-t)", fontWeight: 700, minHeight: 44, minWidth: 44, display: "flex", alignItems: "center", justifyContent: "flex-end" }} aria-label="See squad">See squad</button></div>
        <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "2px 2px 6px", scrollSnapType: "x proximity" }}>
          {top.map((p) => (
            <div key={p.id} style={{ scrollSnapAlign: "start", flex: "none" }}><PlayerCard n={p.name} role={p.role} ovr={p.ovr} w={116} kit={kit} /></div>
          ))}
        </div>
      </Raise>
      <Raise style={{ padding: "6px 14px" }}>
        <div className="lbl" style={{ margin: "4px 0" }}>Needs attention</div>
        <button onClick={() => navigate("market")} aria-label="Open market" className="row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "6px 0", minHeight: 48 }}>
          <span style={{ color: "var(--pitch-t)" }}><Ico n="gavel" size={22} /></span>
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 15 }}>{liveCount} live auction{liveCount === 1 ? "" : "s"}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Browse the market</div></div>
          <span style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>
        </button>
      </Raise>
    </Phone>
  );
}
