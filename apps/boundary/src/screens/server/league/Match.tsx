import { useEffect, useRef, useState } from "react";
import { resultLine } from "../../../api/result";
import { ErrText, Phone } from "../../../ui/kit";
import { Crest } from "../../../ui/GroupSquad";
import { navigate } from "../../../nav";
import { api, leagueApi, type FeedBall, type Fixture, type Live } from "../../../api/client";
import { AlertBanner, FeedPanel, FeedTabs, LiveFeedStyles, ReconnectBanner, Scoreboard, useLiveStream, watchLink, type FeedTab, type TimelineItem } from "./LiveFeed";
import { bestSpec } from "../Specialisations";
import { PitchReport, pitchName } from "./PitchReport";
import { playbookApi, response, situation } from "../../../api/playbooks";
import { BackLink, Btn, DONE, Empty, ErrorBox, Loading, errText, fixtureStatus, fxLink, overs, stageName, useFixture, useLoad, useMyClubId, usePageParams, useServerCountdown, when } from "./shared";

const BAT_INTENTS = ["safe", "balanced", "attack", "adaptive"] as const;
const BOWL_INTENTS = ["adaptive", "balanced", "attack", "defend", "safe"] as const;
const INTENT_HELP: Record<string, string> = { safe: "Protect wickets", balanced: "Mix of both", attack: "Push hard", adaptive: "Reads the situation", defend: "Restrict runs" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const outcomeSym = (o: unknown): string => {
  if (typeof o === "number") return String(o);
  if (typeof o === "string") return o === "W" || o.length <= 2 ? o : o === "wide" ? "Wd" : o.startsWith("no") ? "Nb" : o.slice(0, 2);
  if (o && typeof o === "object") {
    const r = o as Record<string, unknown>;
    if (r.wicket || r.w || r.out) return "W";
    for (const k of ["runs", "r", "symbol", "label", "text"]) if (r[k] !== undefined && r[k] !== null) return String(r[k]);
  }
  return "·";
};

export function OverStrip({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="card row" style={{ padding: "8px 12px", gap: 8, flexWrap: "wrap" }} aria-label={`${label}: ${items.join(", ")}`}>
      <span className="lbl">{label}</span>
      {items.map((x, i) => <span key={i} className="num serif" style={{ minWidth: 28, height: 28, display: "grid", placeItems: "center", borderRadius: 14, fontWeight: 800, fontSize: 14, background: x === "W" ? "var(--ink)" : x === "4" || x === "6" ? "var(--pitch)" : "var(--field)", color: x === "W" ? "var(--paper)" : "var(--on-pitch)" }}>{x}</span>)}
    </div>
  );
}

export function Header({ lv, fx, myName }: { lv: Live; fx: Fixture; myName: string }) {
  const s = lv.score; const bat = lv.my_side === "bat" ? myName : (fx.home_name === myName ? fx.away_name : fx.home_name);
  const need = s.target !== null ? s.target - s.runs : null; const left = 120 - s.balls;
  return (
    <div className="card" style={{ padding: "12px 16px", background: "linear-gradient(160deg,var(--hero-hi),var(--hero) 60%,var(--hero-lo))", color: "var(--on-pitch)", border: 0, marginTop: 4 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className={lv.status === "live" ? "chip live" : "chip"}>{lv.status === "live" ? `Live, innings ${lv.innings}, over ${overs(s.balls)}` : "Match complete"}</span>
        <span style={{ fontSize: 12, opacity: 0.85, textAlign: "right" }}>{s.target !== null ? `${bat} chasing ${s.target}` : lv.toss.choice === null && lv.over_no === 0 && s.balls === 0 ? "Toss pending" : `${bat} batting first`}</span>
      </div>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <div className="serif num" style={{ fontSize: 52, fontWeight: 800, lineHeight: 1.05 }} aria-label={`Score ${s.runs} for ${s.wickets}, ${overs(s.balls)} overs`}>{s.runs}/{s.wickets}<span style={{ fontSize: 16, opacity: 0.8 }}> ({overs(s.balls)})</span></div>
        {need !== null && <div style={{ textAlign: "right", paddingBottom: 6 }}><div className="serif num" style={{ fontSize: 20, fontWeight: 800 }}>Need {Math.max(0, need)} off {left}</div><div className="num" style={{ fontSize: 12, opacity: 0.85 }}>Required rate {left > 0 ? ((Math.max(0, need) / left) * 6).toFixed(2) : "-"}</div></div>}
      </div>
      <div role="heading" aria-level={1} style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{fx.home_name} v {fx.away_name}, {pitchName(lv.toss.pitch).toLowerCase()}</div>
    </div>
  );
}

export const ackedBreaks = new Set<string>();

export function BreakCard({ lv, fx, onContinue }: { lv: Live; fx: Fixture; onContinue?: () => void }) {
  const first = lv.last_over && lv.last_over.innings === 1 ? lv.last_over.score : null;
  const tgt = lv.score.target;
  return (
    <div className="raise glow" style={{ padding: 14, display: "grid", gap: 8 }}>
      <div className="lbl">{fx.home_name} v {fx.away_name}</div>
      <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Innings break</div>
      {first && <div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>First innings {first}</div>}
      {tgt !== null && <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Target {tgt}</div>}
      {tgt !== null && <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>Required rate {((tgt / 120) * 6).toFixed(2)} an over</div>}
      {onContinue && <Btn label="Plan the second innings" onClick={onContinue}>Plan the second innings</Btn>}
    </div>
  );
}

export function Toss({ lv, fid, winnerName, reload }: { lv: Live; fid: string; winnerName: string; reload: () => void }) {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const pick = async (c: "bat" | "field") => { setBusy(true); setMsg(null); try { await api.toss(fid, c); reload(); } catch (e) { setMsg(errText(e)); reload(); } finally { setBusy(false); } };
  const t = lv.toss;
  // One cobalt glow per screen: the toss only glows while it is the viewer's decision; otherwise the over decision below is the active item.
  return (
    <div className={t.can_choose ? "raise glow" : "raise"} style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>The toss</div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>{winnerName} won the toss. {pitchName(t.pitch)}.</div>
      {t.can_choose ? (
        <>
          <div style={{ fontSize: 14 }}>Choose to bat or field first.</div>
          <div className="row" style={{ gap: 8 }}>
            <Btn grow label="Bat first" disabled={busy} onClick={() => pick("bat")}>Bat first</Btn>
            <Btn grow kind="s" label="Field first" disabled={busy} onClick={() => pick("field")}>Field first</Btn>
          </div>
        </>
      ) : t.choice ? <div style={{ fontSize: 14 }}>{winnerName} chose to {t.choice === "bat" ? "bat" : "field"} first.</div>
        : <div style={{ fontSize: 14 }}>{winnerName} decides whether to bat or field. The choice is shown once play starts.</div>}
      {msg && <ErrorBox message={msg} />}
    </div>
  );
}

function Select({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <label className="lbl" htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} style={{ minHeight: 44, padding: "0 10px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15 }}>{children}</select>
    </div>
  );
}

export function Decision({ lv, fid, secs, reload }: { lv: Live; fid: string; secs: number | null; reload: () => void }) {
  const batting = lv.my_side === "bat"; const mc = lv.my_command ?? {};
  const [intent, setIntent] = useState<string>(mc.intent ?? "");
  const [bowler, setBowler] = useState<string>(mc.bowler ?? "");
  const [nextB, setNextB] = useState<string>(mc.next_batter ?? "");
  const [inc, setInc] = useState<string>(mc.impact?.incoming ?? "");
  const [out, setOut] = useState<string>(mc.impact?.outgoing ?? "");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const closed = secs !== null && secs <= 0;
  const impactBad = (!!inc) !== (!!out);
  const intents = batting ? BAT_INTENTS : BOWL_INTENTS;
  const send = async () => {
    setBusy(true); setMsg(null); setOk(null);
    try {
      const r = await leagueApi.impactCommand(fid, { over_no: lv.over_no, intent: intent || null, bowler: !batting && bowler ? bowler : null, next_batter: batting && nextB ? nextB : null, impact: inc && out ? { incoming: inc, outgoing: out } : null });
      setOk(`Plan locked for this over (version ${r.revision}). You can change it until the timer ends.`); reload();
    } catch (e) { setMsg(errText(e)); reload(); } finally { setBusy(false); }
  };
  return (
    <div className="raise glow" style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Plan over {Math.floor(lv.score.balls / 6) + 1}</div>
        <span className="chip">{batting ? "You are batting" : "You are bowling"}</span>
      </div>
      <div className="row num" style={{ justifyContent: "space-between", fontSize: 13 }} role="timer" aria-live="off">
        <span style={{ color: "var(--muted)" }}>{closed ? "Over in play" : "Decision window closes in"}</span>
        <span className="serif" style={{ fontSize: 22, fontWeight: 800, color: secs !== null && secs <= 5 && !closed ? "var(--ball-t)" : "var(--ink)" }}>{secs === null ? "-" : `${secs}s`}</span>
      </div>
      <div className="lbl">{batting ? "Batting approach" : "Field approach"}</div>
      <div role="radiogroup" aria-label="Approach" style={{ display: "grid", gap: 6 }}>
        {intents.map((k) => { const sel = intent === k; return (
          <button key={k} type="button" role="radio" aria-checked={sel} disabled={closed} onClick={() => setIntent(k)} aria-label={`${cap(k)}, ${INTENT_HELP[k]}`}
            style={{ all: "unset", cursor: closed ? "default" : "pointer", boxSizing: "border-box", display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 44, padding: "0 12px", borderRadius: 6, border: `1.5px solid ${sel ? "var(--pitch)" : "var(--line)"}`, background: sel ? "var(--pitch-d)" : "transparent", fontSize: 14 }}>
            <span style={{ fontWeight: 700 }}>{cap(k)}</span><span style={{ color: "var(--muted)", fontSize: 12 }}>{INTENT_HELP[k]}</span>
          </button>
        ); })}
      </div>
      {!batting && lv.bowlers.length > 0 && (
        <Select id="bowler" label="Bowler for this over" value={bowler} onChange={setBowler}>
          <option value="">Saved plan chooses</option>
          {lv.bowlers.map((b) => <option key={b.id} value={b.id}>{b.name}{bestSpec(b.specialisations, true)}{b.part_time ? ", part-time" : ""}{b.overs_left != null ? `, ${b.overs_left} over${b.overs_left === 1 ? "" : "s"} left` : ""}</option>)}
        </Select>
      )}
      {batting && lv.batters.length > 0 && (
        <Select id="nextb" label="Next batter if a wicket falls" value={nextB} onChange={setNextB}>
          <option value="">Saved batting order</option>
          {lv.batters.map((b) => <option key={b.id} value={b.id}>{b.name}{bestSpec(b.specialisations, false)}</option>)}
        </Select>
      )}
      {lv.impact && lv.impact.bench.length > 0 && (
        <div style={{ display: "grid", gap: 8 }}>
          <div className="lbl">Impact substitution (once per match)</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Not the two batters at the crease. Your XI must keep a wicketkeeper and 5 bowling options. The player taken out can{"'"}t return.</div>
          <Select id="imp-in" label="Bring in" value={inc} onChange={setInc}><option value="">No substitution</option>{lv.impact.bench.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          <Select id="imp-out" label="Take out" value={out} onChange={setOut}><option value="">No substitution</option>{lv.impact.xi.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          {impactBad && <ErrText size={12}>Choose both players, or neither.</ErrText>}
        </div>
      )}
      <Btn label="Lock in plan" disabled={busy || closed || impactBad || (!intent && !bowler && !nextB && !inc)} onClick={send}>{busy ? "Saving…" : lv.my_command ? "Update plan" : "Lock in plan"}</Btn>
      {ok && <div style={{ fontSize: 13, color: "var(--pitch-t)" }} role="status">{ok}</div>}
      {msg && <ErrorBox message={msg} />}
      <Btn kind="s" label="Edit saved plan" onClick={() => navigate("s20")}>Saved plan</Btn>
      <div style={{ fontSize: 11, color: "var(--muted)", textAlign: "center" }}>If you do nothing, your saved plan runs this over. You never control single deliveries.</div>
    </div>
  );
}

/** Own playbook actions as "your call" rows in the timeline, placed before the over they changed. */
function decisionItems(lv: Live, balls: FeedBall[]): TimelineItem[] {
  const acts = lv.my_playbook?.actions ?? [];
  return acts.flatMap((a, i) => {
    const first = balls.find((b) => b.innings === a.innings && parseInt(b.over, 10) === a.over - 1);
    if (!first) return [];
    return [{ key: `d${i}`, innings: a.innings, over: `${a.over - 1}.0`, kind: "decision", order: first.seq - 0.25, text: `${lv.my_playbook!.name}: ${situation(a.when, null)}, ${response(a.do)}.` }];
  });
}

export function ServerLive() {
  const { s } = usePageParams();
  const fx = useFixture();
  const me = useMyClubId();
  const fid = fx.data?.fixture.id ?? null;
  const st = useLiveStream<Live>(fid, (since) => api.live(fid!, since));
  const lv = st.data; const f = fx.data?.fixture;
  const secs = useServerCountdown(lv?.server_time, lv?.window_ends_at);
  const done = !!lv && lv.status !== "live";
  const gone = useRef(false);
  useEffect(() => { if (done && fid && !gone.current) { gone.current = true; navigate(`s37?${fxLink(fid, f?.season_id ?? s ?? "")}`); } }, [done, fid, f?.season_id, s]);
  const [, bump] = useState(0);
  const [tab, setTab] = useState<FeedTab>("live");
  const [watchOnly, setWatchOnly] = useState(false);

  if (fx.loading && !f) return <Phone active="" noTabs><Loading what="the match" /></Phone>;
  if (fx.error) return <Phone active="" noTabs><ErrorBox message={fx.error} onRetry={fx.reload} /></Phone>;
  if (!f) return <Phone active="" noTabs><Empty title="No match in progress" text="You have no live or upcoming fixture."><Btn label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn></Empty></Phone>;
  if (!lv) {
    return (
      <Phone active="" noTabs>
        <BackLink label="Leagues" onClick={() => navigate("leagues")} />
        {st.error && !st.lastOk ? <ErrorBox message={st.error} onRetry={() => void st.reload()} /> : <Loading what="the match" />}
        {st.error && !st.lastOk && <Empty title="This match is not live" text={`${f.home_name} v ${f.away_name}, ${fixtureStatus(f.status).toLowerCase()}, ${when(f.scheduled_at)}.`}><Btn label="Fixture lobby" onClick={() => navigate(`s29?${fxLink(f.id, f.season_id)}`)}>Fixture lobby</Btn></Empty>}
      </Phone>
    );
  }
  if (done) return <Phone active="" noTabs><Loading what="the result" /></Phone>;

  const myName = me === f.home_club_id ? f.home_name : f.away_name;
  const names = { [f.home_club_id]: f.home_name, [f.away_club_id]: f.away_name };
  const winnerName = lv.toss.winner_club_id === f.home_club_id ? f.home_name : f.away_name;
  const preToss = lv.over_no === 0 && lv.innings === 1 && lv.score.balls === 0;
  const tossPending = preToss && lv.toss.choice === null && lv.toss.winner_club_id === me;
  const isBreak = lv.innings === 2 && lv.score.balls === 0 && !ackedBreaks.has(f.id);
  const lo = lv.last_over;
  const feed = st.feed;
  const stale = st.fails > 0;
  return (
    <Phone active="" noTabs>
      <LiveFeedStyles />
      {feed ? <Scoreboard feed={feed} names={names} status={lv.status} pitch={lv.toss.pitch} title={`${f.home_name} v ${f.away_name}`} /> : <Header lv={lv} fx={f} myName={myName} />}
      <ReconnectBanner fails={st.fails} lastOk={st.lastOk} error={st.error} onRetry={() => void st.reload()} />
      {preToss && <Toss lv={lv} fid={f.id} winnerName={winnerName} reload={() => void st.reload()} />}
      {isBreak && <BreakCard lv={lv} fx={f} onContinue={() => { ackedBreaks.add(f.id); bump((x) => x + 1); }} />}
      {!watchOnly && !stale && <AlertBanner alerts={lv.alerts} />}
      {feed ? (
        <>
          <FeedTabs tab={tab} onTab={setTab} />
          <FeedPanel tab={tab} feed={feed} names={names} extra={decisionItems(lv, feed.commentary)} />
        </>
      ) : (
        <>
          {lo && <OverStrip label={`Over ${(lo.over_no % 20) + 1}, ${lo.score}`} items={lo.outcomes.map(outcomeSym)} />}
          {!lo && !preToss && <div style={{ fontSize: 13, color: "var(--muted)" }}>No overs bowled yet.</div>}
        </>
      )}
      {lv.my_playbook && !watchOnly && <LivePlaybook pb={lv.my_playbook} />}
      <div style={{ flex: 1 }} />
      <label className="row" style={{ gap: 10, minHeight: 44, fontSize: 14, cursor: "pointer" }}>
        <input type="checkbox" checked={watchOnly} onChange={(e) => setWatchOnly(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--pitch)" }} />
        <span>Just watch <span style={{ color: "var(--muted)", fontSize: 12 }}>(your saved plan keeps playing)</span></span>
      </label>
      {/* Keyed by over so a poll never discards choices the manager has not locked in yet. Read-only while reconnecting. */}
      {!watchOnly && !isBreak && !tossPending && (stale
        ? <div className="card" style={{ padding: 12, fontSize: 13, color: "var(--muted)" }}>Decisions pause while reconnecting. If the window closes, your saved plan plays the over.</div>
        : <Decision key={lv.over_no} lv={lv} fid={f.id} secs={secs} reload={() => void st.reload()} />)}
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="g" grow label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn>
        <Btn kind="g" grow label="Table" onClick={() => navigate(`s27?s=${f.season_id}`)}>Table</Btn>
      </div>
    </Phone>
  );
}

export function ServerBreak() {
  const fx = useFixture();
  const fid = fx.data?.fixture.id ?? null;
  const lvq = useLoad(async () => (fid ? api.live(fid) : null), [fid]);
  const f = fx.data?.fixture; const lv = lvq.data;
  const ready = lv && f && lv.innings === 2 && lv.score.balls === 0 && lv.status === "live";
  return (
    <Phone active="" noTabs>
      {(fx.loading || lvq.loading) && !lv && <Loading what="the innings break" />}
      {(fx.error || lvq.error) && <ErrorBox message={(fx.error ?? lvq.error)!} onRetry={() => { fx.reload(); lvq.reload(); }} />}
      {ready && <BreakCard lv={lv} fx={f} onContinue={() => { ackedBreaks.add(f.id); navigate(`live?${fxLink(f.id, f.season_id)}`); }} />}
      {lv && f && !ready && <Empty title="No innings break" text="The break is only shown between the two innings of a live match."><Btn label="Back to the match" onClick={() => navigate(`live?${fxLink(f.id, f.season_id)}`)}>Match</Btn></Empty>}
    </Phone>
  );
}

export function ServerLobby() {
  const fx = useFixture();
  const me = useMyClubId();
  const f = fx.data?.fixture;
  const q = useLoad(async () => (f ? api.fixtures(f.season_id).then((l) => l.find((x) => x.id === f.id) ?? f) : null), [f?.id], 5000);
  const cur = q.data ?? f;
  const home = cur?.home_club_id === me;
  return (
    <Phone active="Leagues" title="Fixture lobby" sub={fx.data && cur ? `${fx.data.leagueName}, ${cur.stage === "league" ? `round ${cur.round}` : stageName(cur.stage)}` : undefined}>
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {fx.loading && !f && <Loading what="the fixture" />}
      {fx.error && <ErrorBox message={fx.error} onRetry={fx.reload} />}
      {!fx.loading && !fx.error && !f && <Empty title="No upcoming fixture" text="Join a league to get fixtures. The next one appears here."><Btn label="Discover leagues" onClick={() => navigate("s22")}>Discover leagues</Btn></Empty>}
      {cur && (
        <>
          <div className="raise glow" style={{ padding: 16, display: "grid", gap: 12 }}>
            <div className="row" style={{ justifyContent: "space-around" }}>
              <div style={{ display: "grid", justifyItems: "center", gap: 6 }}><Crest n={cur.home_name} size={52} tone={3} /><div className="serif" style={{ fontWeight: 800, fontSize: 17 }}>{cur.home_name}</div></div>
              <div className="serif" style={{ fontSize: 22, fontWeight: 800, color: "var(--muted)" }}>v</div>
              <div style={{ display: "grid", justifyItems: "center", gap: 6 }}><Crest n={cur.away_name} size={52} tone={1} /><div className="serif" style={{ fontWeight: 800, fontSize: 17 }}>{cur.away_name}</div></div>
            </div>
            <div className="div" />
            <div className="num" style={{ fontSize: 13, color: "var(--muted)", textAlign: "center" }}>T20, 20 overs a side. {home ? "Home" : "Away"} fixture. {cur.status === "scheduled" ? `Starts ${when(cur.scheduled_at)}.` : `${fixtureStatus(cur.status)}.`} Your decisions come at over boundaries.</div>
          </div>
          <PitchReport pitch={cur.pitch ?? null} status={cur.status} />
          {cur.status === "live" && (cur.home_club_id === me || cur.away_club_id === me
            ? <Btn label="Open live match" onClick={() => navigate(`live?${fxLink(cur.id, cur.season_id)}`)}>Open live match</Btn>
            : <Btn label="Watch live" onClick={() => navigate(watchLink(cur.id, cur.season_id))}>Watch live</Btn>)}
          {cur.status === "scheduled" && <div className="card" style={{ padding: 12, fontSize: 13, color: "var(--muted)" }}>The server starts this match on schedule. Set your lineup and plan before then; they lock when it starts.</div>}
          {DONE.has(cur.status) && <Btn label="Open result" onClick={() => navigate(`s37?${fxLink(cur.id, cur.season_id)}`)}>Result</Btn>}
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" grow label="Edit lineup" onClick={() => navigate("s18")}>Lineup</Btn>
            <Btn kind="s" grow label="Match plan" onClick={() => navigate("s20")}>Match plan</Btn>
            <Btn kind="s" grow label="League table" onClick={() => navigate(`s27?s=${cur.season_id}`)}>Table</Btn>
          </div>
          <Btn kind="s" label={`Opposition report on ${home ? cur.away_name : cur.home_name}`} onClick={() => navigate(`opp?c=${home ? cur.away_club_id : cur.home_club_id}`)}>Opposition report</Btn>
        </>
      )}
    </Phone>
  );
}

function LivePlaybook({ pb }: { pb: NonNullable<Live["my_playbook"]> }) {
  const last = pb.actions.slice(-3).reverse();
  return (
    <div className="card" style={{ padding: 12, display: "grid", gap: 6 }} aria-label={`Your playbook, ${pb.name}`}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className="lbl">Your playbook</span><span style={{ fontSize: 13, color: "var(--pitch-t)", fontWeight: 700 }}>{pb.name}</span>
      </div>
      {last.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No rule has fired yet. Your own choice each over always comes first.</div>}
      {last.map((a, k) => (
        <div key={k} className="num" style={{ fontSize: 13 }}><span style={{ color: "var(--muted)" }}>Over {a.over}: </span>{response(a.do)}</div>
      ))}
    </div>
  );
}

function PlaybookHistoryPanel({ fid }: { fid: string }) {
  const q = useLoad(() => playbookApi.history(fid), [fid]);
  if (q.loading && !q.data) return null;
  if (q.error || !q.data || q.data.actions.length === 0) return null;
  const h = q.data;
  return (
    <div className="raise" style={{ padding: 14, display: "grid", gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className="lbl">Playbook actions</span><span style={{ fontSize: 13, color: "var(--muted)" }}>{h.playbook}</span>
      </div>
      <div className="div" />
      {h.actions.map((a, k) => (
        <div key={k} style={{ display: "grid", gap: 2 }}>
          <div className="row num" style={{ justifyContent: "space-between", gap: 8, fontSize: 14 }}>
            <span style={{ fontWeight: 700 }}>{response(a.do, a.at)}</span><span style={{ color: "var(--muted)", fontSize: 12 }}>Inns {a.innings}, over {a.over}</span>
          </div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>
            Rule {a.rule}: {situation(a.when, a.at)}{a.bowler ? `. Bowler: ${a.bowler}` : ""}{a.incoming ? `. ${a.incoming} on for ${a.outgoing}` : ""}
          </div>
        </div>
      ))}
    </div>
  );
}

function useDone() {
  const fx = useFixture();
  const f = fx.data?.fixture;
  const fresh = useLoad(async () => (f ? api.fixtures(f.season_id).then((l) => l.find((x) => x.id === f.id) ?? f) : null), [f?.id]);
  const lv = useLoad(async () => (f ? api.live(f.id).catch(() => null) : null), [f?.id]);
  return { f: fresh.data ?? f, leagueName: fx.data?.leagueName, lv: lv.data, loading: fx.loading || fresh.loading, error: fx.error ?? fresh.error, reload: () => { fx.reload(); fresh.reload(); } };
}

export function ServerResult() {
  const { f, leagueName, lv, loading, error, reload } = useDone();
  const me = useMyClubId();
  const finished = !!f && DONE.has(f.status);
  const won = f?.winner_club_id ? f.winner_club_id === me : null;
  return (
    <Phone active="Leagues" title={!finished ? "Result" : f!.status === "no_contest" ? "No contest" : won === null ? "Match tied" : won ? "Victory" : "Defeat"} sub={leagueName && f ? `${leagueName}, ${f.stage === "league" ? `round ${f.round}` : stageName(f.stage)}` : undefined}>
      {loading && !f && <Loading what="the result" />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!loading && !error && !f && <Empty title="No result yet" text="Open a fixture from the calendar to see its result."><Btn label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn></Empty>}
      {f && !finished && <Empty title="Match in progress" text="The result appears when the match ends."><Btn label="Open live match" onClick={() => navigate(`live?${fxLink(f.id, f.season_id)}`)}>Open live match</Btn></Empty>}
      {f && finished && (
        <>
          <div className="raise glow" style={{ padding: 16, display: "grid", gap: 10, justifyItems: "center", textAlign: "center" }}>
            <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{resultLine(f.result_text, (f.winner_club_id === f.home_club_id ? f.home_name : f.winner_club_id === f.away_club_id ? f.away_name : null)) ?? fixtureStatus(f.status)}</div>
            {f.home_score && <div style={{ width: "100%", display: "grid", gap: 6 }}>
              <div className="row num" style={{ justifyContent: "space-between", fontSize: 16 }}><span>{f.home_name}</span><span className="serif" style={{ fontWeight: 800, fontSize: 20 }}>{f.home_score}</span></div>
              <div className="row num" style={{ justifyContent: "space-between", fontSize: 16 }}><span>{f.away_name}</span><span className="serif" style={{ fontWeight: 800, fontSize: 20 }}>{f.away_score}</span></div>
            </div>}
            {lv?.reason && <div style={{ fontSize: 13, color: "var(--muted)" }}>{lv.reason}{lv.super_overs ? `, after ${lv.super_overs} super over${lv.super_overs === 1 ? "" : "s"}` : ""}</div>}
          </div>
          <PlaybookHistoryPanel fid={f.id} />
          {f.status !== "no_contest" && <Btn label="Match analysis" onClick={() => navigate(`mx?${fxLink(f.id, f.season_id)}`)}>Match analysis</Btn>}
          <Btn kind={f.status === "no_contest" ? "p" : "s"} label="Scorecard" onClick={() => navigate(`s36?${fxLink(f.id, f.season_id)}`)}>Scorecard</Btn>
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" grow label="League table" onClick={() => navigate(`s27?s=${f.season_id}`)}>Table</Btn>
            <Btn kind="s" grow label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn>
          </div>
        </>
      )}
    </Phone>
  );
}

const ovs = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

function Figures({ fid, home, homeName, awayName }: { fid: string; home: string; homeName: string; awayName: string }) {
  const sc = useLoad(() => leagueApi.scorecard(fid), [fid]);
  if (sc.loading && !sc.data) return <Loading what="batter and bowler figures" />;
  if (sc.error) return <div className="card" style={{ padding: 12, borderStyle: "dashed", fontSize: 13, color: "var(--muted)" }}>Batter and bowler figures for this match are in the match analysis below.</div>;
  return (
    <>
      {sc.data?.innings.map((i, k) => (
        <div key={k} className="raise" style={{ padding: 14, display: "grid", gap: 10 }}>
          <div className="row num" style={{ justifyContent: "space-between" }}>
            <span className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{i.batting_club_id === home ? homeName : awayName}</span>
            <span className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{i.runs}/{i.wickets} <span style={{ fontSize: 13, color: "var(--muted)" }}>({ovs(i.balls)} ov)</span></span>
          </div>
          <div style={{ display: "grid", gap: 4 }}>
            {i.batters.map((b) => (
              <div key={b.id} className="row num" style={{ justifyContent: "space-between", fontSize: 14, gap: 8 }}>
                <span style={{ flex: 1 }}>{b.name}<span style={{ color: "var(--muted)", fontSize: 12 }}> {b.out ? (b.dismissal ?? "out") : "not out"}</span></span>
                <span>{b.runs} ({b.balls})</span><span style={{ color: "var(--muted)", fontSize: 12, minWidth: 64, textAlign: "right", whiteSpace: "nowrap" }} aria-label={`${b.fours} fours, ${b.sixes} sixes`}>{b.fours}x4 {b.sixes}x6</span>
              </div>
            ))}
            <div className="row num" style={{ justifyContent: "space-between", fontSize: 13, color: "var(--muted)" }}><span>Extras</span><span>{i.extras}</span></div>
          </div>
          <div className="lbl">Bowling</div>
          <div style={{ display: "grid", gap: 4 }}>
            {i.bowlers.map((b) => (
              <div key={b.id} className="row num" style={{ justifyContent: "space-between", fontSize: 14, gap: 8 }}>
                <span style={{ flex: 1 }}>{b.name}</span><span>{ovs(b.balls)}-{b.runs}-{b.wickets}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      {(sc.data?.super_overs.length ?? 0) > 0 && (
        <section className="raise" aria-label="Super Over" style={{ padding: 14, display: "grid", gap: 10 }}>
          <h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Super Over</h2>
          {sc.data!.super_overs.map((o, k) => (
            <div key={k} style={{ display: "grid", gap: 6, borderTop: k ? "1px dashed var(--line)" : undefined, paddingTop: k ? 10 : 0 }}>
              <div className="row num" style={{ justifyContent: "space-between" }}>
                <span style={{ fontWeight: 700 }}>{o.batting_club_id === home ? homeName : awayName}{sc.data!.super_overs.some((x) => x.round > 1) ? <span style={{ color: "var(--muted)", fontWeight: 400 }}> round {o.round}</span> : null}</span>
                <span className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{o.runs}/{o.wickets} <span style={{ fontSize: 13, color: "var(--muted)" }}>({ovs(o.balls)} ov)</span></span>
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>Batters: {o.batters.join(", ")}{o.bowler ? `. Bowler: ${o.bowler}` : ""}</div>
              <OverStrip label={`${o.batting_club_id === home ? homeName : awayName}, Super Over balls`} items={o.outcomes.map(outcomeSym)} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export function ServerScorecard() {
  const { f, leagueName, lv, loading, error, reload } = useDone();
  const finished = !!f && DONE.has(f.status);
  return (
    <Phone active="Leagues" title="Scorecard" sub={leagueName}>
      <BackLink label="Result" onClick={() => (f ? navigate(`s37?${fxLink(f.id, f.season_id)}`) : navigate("leagues"))} />
      {loading && !f && <Loading what="the scorecard" />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {f && !finished && <Empty title="Match not finished" text="The scorecard is published when the match ends." />}
      {f && finished && (
        <>
          <div className="raise" style={{ padding: 14, display: "grid", gap: 8 }}>
            <div className="lbl">{stageName(f.stage)}, {when(f.scheduled_at)}</div>
            <div className="row num" style={{ justifyContent: "space-between" }}><span className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{f.home_name}</span><span className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{f.home_score ?? "-"}</span></div>
            <div className="row num" style={{ justifyContent: "space-between" }}><span className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{f.away_name}</span><span className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{f.away_score ?? "-"}</span></div>
            {f.result_text && <div style={{ fontSize: 14 }}>{resultLine(f.result_text, (f.winner_club_id === f.home_club_id ? f.home_name : f.winner_club_id === f.away_club_id ? f.away_name : null))}</div>}
          </div>
          {lv?.last_over && <OverStrip label={`Final over, ${lv.last_over.score}`} items={lv.last_over.outcomes.map(outcomeSym)} />}
          <Figures fid={f.id} home={f.home_club_id} homeName={f.home_name} awayName={f.away_name} />
          {f.status !== "no_contest" && <Btn kind="s" label="Match analysis" onClick={() => navigate(`mx?${fxLink(f.id, f.season_id)}`)}>Match analysis</Btn>}
        </>
      )}
    </Phone>
  );
}
