import { useMemo } from "react";
import { Phone, Cr, Coins } from "../../ui/kit";
import { Portrait, tierOf, Raise } from "../../ui/game";
import { Ico } from "../../ui/art";
import { Ball3 } from "../../ui/art3d";
import { navigate } from "../../nav";
import { useGame, lineupIssues, standings } from "../../store";
import { ISSUE_TEXT, surname } from "./common";

const ord = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4]}`;

export function HomeScreen() {
  const clubName = useGame((s) => s.clubName);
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
  const top = saved.xi.map((id) => squad.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p).sort((a, b) => b.ovr - a.ovr).slice(0, 4);
  return (
    <Phone active="Home" title={clubName} sub={`Harbour Premier, ${ord(pos)} of ${table.length}`}>
      <div className="card" style={{ padding: 16, background: "linear-gradient(160deg,#243170,#1B2557 60%,#141B45)", color: "#fff", border: 0, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", right: -6, top: 30, opacity: 0.95 }}><Ball3 size={84} /></div>
        {opp && fx ? (
          <>
            <div className="row" style={{ gap: 8 }}><span className="chip" style={{ background: "rgba(255,255,255,.15)", color: "#fff", borderColor: "transparent" }}>Round {round}, next match</span></div>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0" }}>{fx.home === "marlow" ? "vs" : "at"} {opp.name}</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>{issues.length ? "Lineup needs attention" : "Lineup valid"}</div>
            <button className="btn p" onClick={() => navigate(match ? "live" : "s29")} aria-label={match ? "Resume match" : "Prepare match"} style={{ marginTop: 14, width: "100%", boxShadow: "0 0 0 1.5px #8FB0FF inset" }}>{match ? "Resume match" : "Prepare match"}</button>
          </>
        ) : (
          <>
            <div className="chip" style={{ background: "rgba(255,255,255,.15)", color: "#fff", borderColor: "transparent" }}>Season</div>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800, margin: "10px 0 0" }}>No fixture to play</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>All scheduled rounds are complete.</div>
          </>
        )}
      </div>
      <div className="row" style={{ gap: 8 }}><Cr v={cr - reserved} big /><Coins v={coins} big /><span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 2 }}>{reserved ? `CR ${reserved} reserved` : "Separate balances"}</span></div>
      {issues.length > 0 && (
        <button onClick={() => navigate("s18")} aria-label="Fix lineup" className="card row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px", border: "1px solid var(--bail)", borderRadius: 6, background: "var(--card)" }}>
          <span style={{ color: "var(--bail)", flex: "none" }}><Ico n="lock" size={20} /></span>
          <div style={{ flex: 1 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{ISSUE_TEXT[issues[0]][0]}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Your saved lineup is not match-ready. Tap to fix.</div></div>
          <span style={{ color: "var(--pitch-t)", fontSize: 20 }}>›</span>
        </button>
      )}
      <Raise style={{ padding: "10px 10px 8px" }}>
        <div className="row" style={{ justifyContent: "space-between", margin: "0 2px 8px" }}><span style={{ fontWeight: 800, fontSize: 14 }}>Top of your XI</span><button onClick={() => navigate("squad")} style={{ all: "unset", cursor: "pointer", fontSize: 12, color: "var(--pitch-t)", fontWeight: 700 }} aria-label="See squad">See squad</button></div>
        <div className="row" style={{ gap: 8, alignItems: "flex-start" }}>
          {top.map((p) => {
            const t = tierOf(p.ovr);
            return (
              <div key={p.id} style={{ flex: 1, minWidth: 0, display: "grid", justifyItems: "center", gap: 3 }}>
                <div style={{ position: "relative" }}>
                  <Portrait n={p.name} size={72} />
                  <span className="serif num" style={{ position: "absolute", left: 0, bottom: 0, minWidth: 28, height: 24, padding: "0 5px", borderRadius: "0 6px 0 6px", background: t.c, color: t.ink, fontWeight: 800, fontSize: 16, display: "grid", placeItems: "center" }} aria-label={`Rating ${p.ovr}, ${t.name}`}>{p.ovr}</span>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{p.name[0]}. {surname(p.name)}</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}</div>
              </div>
            );
          })}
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
      <div style={{ fontSize: 13, color: "var(--muted)", padding: "0 2px" }}>Everything else is optional this week. Skipping a week costs nothing.</div>
    </Phone>
  );
}
