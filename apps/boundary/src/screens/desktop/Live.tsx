import { useEffect, useRef, useState } from "react";
import { Phone } from "../../ui/kit";
import { navigate } from "../../nav";
import { api, type Fixture, type Live } from "../../api/client";
import { pitchName } from "../server/league/PitchReport";
import { Btn, ErrorBox, fxLink, overs, useFixture, useLoad, useMyClubId, usePageParams, useServerCountdown } from "../server/league/shared";
import { BreakCard, Decision, Toss, ackedBreaks, outcomeSym } from "../server/league/Match";
import { Empty, Loading, Muted, Panel } from "./parts";

type Seen = { key: string; label: string; score: string; items: string[] };

const Wrap = ({ children }: { children: React.ReactNode }) => <Phone active="" wideMax={1360}>{children}</Phone>;

const ballColor = (x: string) => (x === "W" ? "var(--ink)" : x === "4" || x === "6" ? "var(--pitch)" : "var(--field)");

function Scoreboard({ lv, fx, myName }: { lv: Live; fx: Fixture; myName: string }) {
  const s = lv.score;
  const bat = lv.my_side === "bat" ? myName : fx.home_name === myName ? fx.away_name : fx.home_name;
  const need = s.target !== null ? Math.max(0, s.target - s.runs) : null;
  const left = 120 - s.balls;
  const rate = s.balls > 0 ? ((s.runs / s.balls) * 6).toFixed(2) : "-";
  const req = need !== null && left > 0 ? ((need / left) * 6).toFixed(2) : "-";
  return (
    <section className="card" aria-label="Scoreboard" style={{ padding: "20px 28px", background: "var(--hero)", color: "var(--on-pitch)", border: 0 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
        <span className={lv.status === "live" ? "chip live" : "chip"}>{lv.status === "live" ? `Live, innings ${lv.innings}, over ${overs(s.balls)}` : "Match complete"}</span>
        <span style={{ fontSize: 14, opacity: 0.85 }}>{s.target !== null ? `${bat} chasing ${s.target}` : `${bat} batting first`}</span>
      </div>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", marginTop: 8, gap: 16 }}>
        <div>
          <div style={{ opacity: 0.8, fontSize: 14 }}>{fx.home_name} v {fx.away_name}, {pitchName(lv.toss.pitch).toLowerCase()}</div>
          <div className="serif num" style={{ fontSize: 88, fontWeight: 800, lineHeight: 1 }} aria-label={`Score ${s.runs} for ${s.wickets}, ${overs(s.balls)} overs`}>{s.runs}/{s.wickets}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          {need !== null && <div className="serif num" style={{ fontSize: 34, fontWeight: 800 }}>Need {need} off {left}</div>}
          <div className="num" style={{ fontSize: 15, opacity: 0.85, marginTop: 4 }}>
            {s.target !== null ? `Target ${s.target}, ` : ""}current rate {rate}{need !== null ? `, required rate ${req}` : ""}
          </div>
        </div>
      </div>
    </section>
  );
}

function Timeline({ rows }: { rows: Seen[] }) {
  return (
    <Panel title="Over by over">
      {rows.length === 0 && <Muted>No overs bowled yet. Each completed over appears here.</Muted>}
      {rows.map((r) => (
        <div key={r.key} className="row" style={{ gap: 12, flexWrap: "wrap", padding: "8px 0", borderTop: "1px dashed var(--line)" }} aria-label={`${r.label}, ${r.score}: ${r.items.join(", ")}`}>
          <span className="lbl" style={{ minWidth: 70 }}>{r.label}</span>
          <div className="row" style={{ gap: 6, flex: 1, flexWrap: "wrap" }}>
            {r.items.map((x, i) => <span key={i} className="num serif" style={{ minWidth: 34, height: 34, display: "grid", placeItems: "center", borderRadius: 17, fontWeight: 800, fontSize: 15, background: ballColor(x), color: x === "W" ? "var(--paper)" : "var(--on-pitch)" }}>{x}</span>)}
          </div>
          <span className="serif num" style={{ fontWeight: 800, fontSize: 18 }}>{r.score}</span>
        </div>
      ))}
    </Panel>
  );
}

export function DesktopLive() {
  const { s } = usePageParams();
  const fx = useFixture();
  const me = useMyClubId();
  const fid = fx.data?.fixture.id ?? null;
  const lvq = useLoad(async () => (fid ? api.live(fid) : null), [fid], 1000);
  const lv = lvq.data; const f = fx.data?.fixture;
  const secs = useServerCountdown(lv?.server_time, lv?.window_ends_at);
  const done = !!lv && lv.status !== "live";
  const gone = useRef(false);
  useEffect(() => { if (done && fid && !gone.current) { gone.current = true; navigate(`s37?${fxLink(fid, f?.season_id ?? s ?? "")}`); } }, [done, fid, f?.season_id, s]);
  const [, bump] = useState(0);
  const [seen, setSeen] = useState<Seen[]>([]);
  const lo = lv?.last_over ?? null;
  // Each new completed over is appended once, during render (no effect needed; the guard stops it repeating).
  const loKey = lo ? `${lo.innings}-${lo.over_no}` : null;
  if (lo && loKey && !seen.some((x) => x.key === loKey)) {
    setSeen([...seen, { key: loKey, label: `Over ${(lo.over_no % 20) + 1}`, score: lo.score, items: lo.outcomes.map(outcomeSym) }]);
  }

  if (fx.loading && !f) return <Wrap><Loading what="the match" /></Wrap>;
  if (fx.error) return <Wrap><ErrorBox message={fx.error} onRetry={fx.reload} /></Wrap>;
  if (!f) return <Wrap><Empty title="No match in progress" text="You have no live or upcoming fixture." cta={{ label: "Leagues", to: "leagues" }} /></Wrap>;
  if (!lv) {
    return (
      <Wrap>
        {lvq.error ? <ErrorBox message={lvq.error} onRetry={lvq.reload} /> : lvq.loading ? <Loading what="the match" /> : (
          <Empty title="This match is not live" text={`${f.home_name} v ${f.away_name} has not started or has finished.`} cta={{ label: "Fixture lobby", to: `s29?${fxLink(f.id, f.season_id)}` }} />
        )}
      </Wrap>
    );
  }
  if (done) return <Wrap><Loading what="the result" /></Wrap>;

  const myName = me === f.home_club_id ? f.home_name : f.away_name;
  const winnerName = lv.toss.winner_club_id === f.home_club_id ? f.home_name : f.away_name;
  const preToss = lv.over_no === 0 && lv.innings === 1 && lv.score.balls === 0;
  const tossPending = preToss && lv.toss.choice === null && lv.toss.winner_club_id === me;
  const isBreak = lv.innings === 2 && lv.score.balls === 0 && !ackedBreaks.has(f.id);
  const rows = seen.filter((r) => r.key.startsWith(`${lv.innings}-`)).reverse();
  const earlier = seen.filter((r) => !r.key.startsWith(`${lv.innings}-`)).reverse();

  return (
    <Wrap>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 440px", gap: 24, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 16, alignContent: "start", minWidth: 0 }}>
          <Scoreboard lv={lv} fx={f} myName={myName} />
          {lvq.error && <ErrorBox message={`Connection problem: ${lvq.error}`} />}
          <Timeline rows={rows} />
          {earlier.length > 0 && <Panel title="First innings"><div style={{ display: "grid", gap: 4 }}>{earlier.map((r) => <div key={r.key} className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span style={{ color: "var(--muted)" }}>{r.label}</span><span>{r.items.join(" ")}</span><b>{r.score}</b></div>)}</div></Panel>}
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="g" label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn>
            <Btn kind="g" label="Table" onClick={() => navigate(`s27?s=${f.season_id}`)}>Table</Btn>
          </div>
        </div>
        <aside aria-label="Decision panel" style={{ display: "grid", gap: 16, alignContent: "start", position: "sticky", top: 0 }}>
          {preToss && <Toss lv={lv} fid={f.id} winnerName={winnerName} reload={lvq.reload} />}
          {isBreak && <BreakCard lv={lv} fx={f} onContinue={() => { ackedBreaks.add(f.id); bump((x) => x + 1); }} />}
          {!isBreak && !tossPending && <Decision key={lv.over_no} lv={lv} fid={f.id} secs={secs} reload={lvq.reload} />}
          <div className="row" style={{ gap: 10, fontSize: 13, color: "var(--muted)" }}>Decisions are only open between overs. Your latest valid plan before the lock counts; if you miss it, your saved plan runs.</div>
        </aside>
      </div>
    </Wrap>
  );
}
