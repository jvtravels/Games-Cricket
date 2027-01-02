import { useCallback, useEffect, useRef, useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api, type FeedBall, type LiveAlert, type MatchFeed, type MatchWatch } from "../../../api/client";
import { pitchName } from "./PitchReport";
import { BackLink, Btn, Empty, ErrorBox, Loading, errText, fxLink, overs, useFixture } from "./shared";

// Scoped styles for the live feed. Ball chips slide in; reduced motion turns it off.
const CSS = `
.lf-ball{min-width:28px;height:28px;display:inline-grid;place-items:center;border-radius:14px;font-weight:800;font-size:14px;background:var(--field);color:var(--on-pitch)}
.lf-ball.w{background:var(--ink);color:var(--paper)}
.lf-ball.b{background:var(--pitch);color:var(--on-pitch)}
.lf-ball.x{background:transparent;border:1px dashed var(--seam-soft);color:var(--ink)}
.lf-new{animation:lf-in .35s ease-out both}
@keyframes lf-in{from{opacity:0;transform:translateY(6px) scale(.85)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.lf-new{animation:none}}
.lf-seam{border-top:1px dashed var(--seam-soft)}
.lf-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:6px;background:var(--field)}
.lf-tab{all:unset;box-sizing:border-box;min-height:44px;display:grid;place-items:center;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer;color:var(--muted)}
.lf-tab[aria-selected=true]{background:var(--pitch);color:var(--on-pitch)}
.lf-tab:focus-visible{outline:2px solid var(--pitch-t);outline-offset:2px}
`;
export const LiveFeedStyles = () => <style>{CSS}</style>;

const chipClass = (o: string) => (o === "W" ? "w" : o === "4" || o === "6" ? "b" : /^[0-9]$/.test(o) ? "" : "x");
const SPOKEN: Record<string, string> = { W: "wicket", Wd: "wide", Nb: "no ball", b: "byes", lb: "leg byes", "0": "dot" };
const spoken = (o: string) => SPOKEN[o] ?? `${o} run${o === "1" ? "" : "s"}`;

export function Ball({ o, fresh }: { o: string; fresh?: boolean }) {
  return <span className={`lf-ball num serif ${chipClass(o)}${fresh ? " lf-new" : ""}`} aria-hidden>{o}</span>;
}

/** Polls a live endpoint, asks only for balls after the last one it holds, and merges them. On a failure it
 * backs off (1, 2, 4, 8, then 15 s), says it is reconnecting and keeps showing the last good state read-only;
 * once back it resyncs the whole feed from the server (since=0) so nothing is missed. */
export function useLiveStream<T extends { status: string; feed?: MatchFeed | null }>(
  key: string | null, fetcher: (since: number) => Promise<T>,
) {
  const [data, setData] = useState<T | null>(null);
  const [balls, setBalls] = useState<FeedBall[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastOk, setLastOk] = useState<number | null>(null);
  const [fails, setFails] = useState(0);
  const lastSeq = useRef(0);
  const resync = useRef(true);
  const fetchRef = useRef(fetcher);
  useEffect(() => { fetchRef.current = fetcher; });
  const tickRef = useRef<() => void>(() => undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const failsRef = useRef(0);

  const tick = useCallback(async () => {
    if (!key) return;
    if (timer.current) clearTimeout(timer.current);
    let next = 1000;
    try {
      const since = resync.current ? 0 : lastSeq.current;
      const d = await fetchRef.current(since);
      if (!alive.current) return;
      const f = d.feed ?? null;
      if (f) {
        if (since === 0 || f.last_seq < lastSeq.current) setBalls(f.commentary);
        else if (f.commentary.length) setBalls((b) => [...b.filter((x) => x.seq < f.commentary[0].seq), ...f.commentary]);
        lastSeq.current = f.last_seq;
      }
      resync.current = false;
      failsRef.current = 0;
      setFails(0); setError(null); setData(d); setLastOk(Date.now());
      if (d.status !== "live") return; // a finished match stops polling
    } catch (e) {
      if (!alive.current) return;
      failsRef.current += 1;
      setFails(failsRef.current);
      setError(errText(e));
      resync.current = true;
      next = Math.min(15000, 1000 * 2 ** Math.min(4, failsRef.current - 1));
    }
    timer.current = setTimeout(() => tickRef.current(), next);
  }, [key]);
  useEffect(() => { tickRef.current = () => void tick(); }, [tick]);

  useEffect(() => {
    alive.current = true;
    lastSeq.current = 0; resync.current = true;
    void tick();
    const online = () => void tick();
    const vis = () => { if (typeof document !== "undefined" && document.visibilityState === "visible") { resync.current = true; void tick(); } };
    if (typeof window !== "undefined") window.addEventListener("online", online);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", vis);
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      if (typeof window !== "undefined") window.removeEventListener("online", online);
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", vis);
    };
  }, [tick]);

  const feed: MatchFeed | null = data?.feed ? { ...data.feed, commentary: balls } : null;
  return { data, feed, error, fails, lastOk, reload: tick };
}

export function ReconnectBanner({ fails, lastOk, error, onRetry }: { fails: number; lastOk: number | null; error: string | null; onRetry: () => void }) {
  if (!fails) return null;
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const at = lastOk ? new Date(lastOk).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null;
  return (
    <div className="card" role="status" aria-live="polite" style={{ padding: "10px 12px", display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", border: "1px solid var(--pitch-t)" }}>
      <div style={{ fontSize: 13 }}>
        <div style={{ fontWeight: 700 }}>{offline ? "You are offline" : "Reconnecting…"}</div>
        <div style={{ color: "var(--muted)", fontSize: 12 }}>{at ? `Showing the match as of ${at}. ` : ""}The match carries on at the server{offline ? "" : `. ${error ?? ""}`}</div>
      </div>
      <Btn kind="s" label="Retry now" onClick={onRetry}>Retry</Btn>
    </div>
  );
}

type Names = Record<string, string>;

/** Sticky scoreboard: both innings, target, current and required rate. */
export function Scoreboard({ feed, names, status, pitch, title }: { feed: MatchFeed; names: Names; status: string; pitch?: string; title: string }) {
  const sb = feed.scoreboard; const live = status === "live";
  const cur = sb.innings[sb.innings.length - 1];
  return (
    <div className="card" style={{ position: "sticky", top: 0, zIndex: 5, padding: "12px 14px", background: "linear-gradient(160deg,var(--hero-hi),var(--hero) 60%,var(--hero-lo))", color: "var(--on-pitch)", border: 0, display: "grid", gap: 6 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className={live ? "chip live" : "chip"}>{live ? `Live, innings ${sb.innings.length}` : "Match complete"}</span>
        <span role="heading" aria-level={1} style={{ fontSize: 12, opacity: 0.85, textAlign: "right" }}>{title}{pitch ? `, ${pitchName(pitch).toLowerCase()}` : ""}</span>
      </div>
      {sb.innings.map((i, k) => {
        const now = k === sb.innings.length - 1;
        return (
          <div key={k} className="row" style={{ justifyContent: "space-between", alignItems: "baseline", opacity: now ? 1 : 0.75 }}
            aria-label={`${names[i.batting_club_id] ?? "Team"}: ${i.runs} for ${i.wickets}, ${overs(i.balls)} overs`}>
            <span style={{ fontSize: now ? 15 : 13, fontWeight: 700 }}>{names[i.batting_club_id] ?? "Team"}</span>
            <span className="serif num" style={{ fontSize: now ? 40 : 18, fontWeight: 800, lineHeight: 1.05 }}>{i.runs}/{i.wickets}<span style={{ fontSize: now ? 15 : 12, opacity: 0.8 }}> ({overs(i.balls)})</span></span>
          </div>
        );
      })}
      {!cur && <div style={{ fontSize: 14 }}>No ball bowled yet.</div>}
      <div className="row num" style={{ gap: 14, fontSize: 12, opacity: 0.9, flexWrap: "wrap" }}>
        {sb.run_rate !== null && <span>Run rate {sb.run_rate.toFixed(2)}</span>}
        {sb.target !== null && <span>Target {sb.target}</span>}
        {sb.required_rate !== null && live && <span>Required {sb.required_rate.toFixed(2)}</span>}
      </div>
      {sb.runs_needed !== null && live && sb.balls_left !== null && sb.runs_needed > 0 && (
        <div className="serif num" style={{ fontSize: 18, fontWeight: 800 }}>Need {sb.runs_needed} from {sb.balls_left} ball{sb.balls_left === 1 ? "" : "s"}</div>
      )}
    </div>
  );
}

/** One decision prompt at a time; the rest stay one tap away. Never an ad here. */
export function AlertBanner({ alerts }: { alerts: LiveAlert[] }) {
  const [all, setAll] = useState(false);
  if (!alerts.length) return null;
  const shown = all ? alerts : alerts.slice(0, 1);
  return (
    <div role="status" aria-live="polite" className="card" style={{ padding: "10px 12px", display: "grid", gap: 6, border: `1px solid ${alerts[0].level === "high" ? "var(--pitch)" : "var(--line)"}` }}>
      {shown.map((a, i) => (
        <div key={i} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
          <span className="lbl" style={{ color: a.level === "high" ? "var(--pitch-t)" : "var(--muted)", minWidth: 52 }}>{a.level === "high" ? "Decide" : "Note"}</span>
          <span style={{ fontSize: 14 }}>{a.text}</span>
        </div>
      ))}
      {alerts.length > 1 && (
        <button type="button" onClick={() => setAll((x) => !x)} style={{ all: "unset", cursor: "pointer", fontSize: 12, color: "var(--pitch-t)", minHeight: 32 }}>
          {all ? "Show less" : `${alerts.length - 1} more`}
        </button>
      )}
    </div>
  );
}

/** The batters at the crease, the partnership and the bowler of the last over. */
export function Crease({ feed }: { feed: MatchFeed }) {
  if (!feed.crease.length && !feed.bowler) return null;
  return (
    <div className="card" style={{ padding: "10px 12px", display: "grid", gap: 6 }}>
      {feed.crease.length > 0 && <div className="lbl">At the crease</div>}
      {feed.crease.map((b) => (
        <div key={b.id} className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}
          aria-label={`${b.name}${b.on_strike ? ", on strike" : ""}, ${b.runs} off ${b.balls} balls, ${b.fours} fours, ${b.sixes} sixes`}>
          <span style={{ fontWeight: b.on_strike ? 800 : 500 }}>{b.name}{b.on_strike ? " *" : ""}</span>
          <span><span className="serif" style={{ fontWeight: 800, fontSize: 16 }}>{b.runs}</span> ({b.balls}) <span style={{ color: "var(--muted)", fontSize: 12 }}>4s {b.fours} 6s {b.sixes}</span></span>
        </div>
      ))}
      {feed.partnership && feed.crease.length > 0 && <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Partnership {feed.partnership.runs} off {feed.partnership.balls}</div>}
      {feed.bowler && (
        <>
          <div className="lf-seam" />
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}
            aria-label={`Bowler ${feed.bowler.name}, ${feed.bowler.overs} overs, ${feed.bowler.wickets} for ${feed.bowler.runs}${feed.bowler.economy !== null ? `, economy ${feed.bowler.economy}` : ""}`}>
            <span><span className="lbl" style={{ marginRight: 6 }}>Bowler</span>{feed.bowler.name}</span>
            <span><span className="serif" style={{ fontWeight: 800, fontSize: 16 }}>{feed.bowler.wickets}/{feed.bowler.runs}</span> ({feed.bowler.overs}){feed.bowler.economy !== null ? <span style={{ color: "var(--muted)", fontSize: 12 }}> econ {feed.bowler.economy.toFixed(1)}</span> : null}</span>
          </div>
        </>
      )}
    </div>
  );
}

export function RecentOvers({ feed }: { feed: MatchFeed }) {
  const list = [...feed.recent_overs].reverse();
  if (!list.length) return null;
  return (
    <div className="card" style={{ padding: "10px 12px", display: "grid", gap: 8 }}>
      <div className="lbl">Recent overs</div>
      {list.map((o, k) => (
        <div key={`${o.innings}-${o.over}`} className="row" style={{ gap: 6, flexWrap: "wrap", alignItems: "center" }}
          aria-label={`Innings ${o.innings}, over ${o.over}, ${o.bowler}: ${o.outcomes.map(spoken).join(", ")}. Score ${o.score}`}>
          <span className="num" style={{ fontSize: 12, color: "var(--muted)", minWidth: 44 }}>Ov {o.over}</span>
          {o.outcomes.map((x, i) => <Ball key={i} o={x} fresh={k === 0} />)}
          <span className="num" style={{ marginLeft: "auto", fontSize: 12, color: "var(--muted)" }}>{o.score}</span>
        </div>
      ))}
    </div>
  );
}

const PAGE = 36;

export function Commentary({ balls }: { balls: FeedBall[] }) {
  const [n, setN] = useState(PAGE);
  if (!balls.length) return <div style={{ fontSize: 13, color: "var(--muted)" }}>Commentary starts with the first ball.</div>;
  const list = balls.slice(-n).reverse();
  return (
    <div style={{ display: "grid", gap: 0 }}>
      <ol aria-label="Ball by ball commentary, newest first" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {list.map((b, i) => (
          <li key={b.seq} className={i ? "lf-seam" : "lf-new"} style={{ display: "grid", gridTemplateColumns: "44px 32px 1fr", gap: 8, padding: "8px 0", alignItems: "start" }}>
            <span className="num" style={{ fontSize: 12, color: "var(--muted)", paddingTop: 6 }}>{b.over}</span>
            <Ball o={b.outcome} />
            <span style={{ fontSize: 14, lineHeight: 1.4, fontWeight: b.kind === "wicket" ? 700 : 400 }}>{b.text}</span>
          </li>
        ))}
      </ol>
      {balls.length > n && <Btn kind="g" label="Show earlier balls" onClick={() => setN((x) => x + PAGE * 2)}>Earlier balls</Btn>}
    </div>
  );
}

const KIND: Record<string, string> = { wicket: "Wicket", four: "Four", six: "Six", milestone: "Milestone", impact: "Impact sub", innings_break: "Break", decision: "Your call" };

export type TimelineItem = { key: string; innings: number; over: string; kind: string; text: string; order: number };

export function Timeline({ feed, names, extra = [] }: { feed: MatchFeed; names: Names; extra?: TimelineItem[] }) {
  const items: TimelineItem[] = [
    ...feed.timeline.map((e, i) => ({ key: `t${e.seq}-${i}`, innings: e.innings, over: e.over, kind: e.kind, order: e.seq + (e.kind === "innings_break" ? -0.5 : i * 1e-6),
      text: e.kind === "innings_break" || e.kind === "impact" ? `${names[e.club_id] ? `${names[e.club_id]}: ` : ""}${e.text}` : e.text })),
    ...extra,
  ].sort((a, b) => b.order - a.order);
  if (!items.length) return <div style={{ fontSize: 13, color: "var(--muted)" }}>Wickets, boundaries, milestones and decisions appear here.</div>;
  return (
    <ol aria-label="Match timeline, newest first" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((x, i) => (
        <li key={x.key} className={i ? "lf-seam" : ""} style={{ display: "grid", gridTemplateColumns: "76px 1fr", gap: 8, padding: "8px 0" }}>
          <span style={{ display: "grid", gap: 2 }}>
            <span className="lbl" style={{ color: x.kind === "wicket" || x.kind === "decision" ? "var(--pitch-t)" : "var(--muted)" }}>{KIND[x.kind] ?? x.kind}</span>
            <span className="num" style={{ fontSize: 11, color: "var(--muted)" }}>Inn {x.innings}, {x.over}</span>
          </span>
          <span style={{ fontSize: 14, lineHeight: 1.4 }}>{x.text}</span>
        </li>
      ))}
    </ol>
  );
}

export type FeedTab = "live" | "commentary" | "timeline";

export function FeedTabs({ tab, onTab }: { tab: FeedTab; onTab: (t: FeedTab) => void }) {
  const tabs: [FeedTab, string][] = [["live", "Live"], ["commentary", "Commentary"], ["timeline", "Timeline"]];
  return (
    <div className="lf-tabs" role="tablist" aria-label="Match view">
      {tabs.map(([k, l]) => (
        <button key={k} type="button" role="tab" id={`lf-tab-${k}`} aria-controls={`lf-panel-${k}`} aria-selected={tab === k} className="lf-tab" onClick={() => onTab(k)}>{l}</button>
      ))}
    </div>
  );
}

export function FeedPanel({ tab, feed, names, extra }: { tab: FeedTab; feed: MatchFeed; names: Names; extra?: TimelineItem[] }) {
  return (
    <div role="tabpanel" id={`lf-panel-${tab}`} aria-labelledby={`lf-tab-${tab}`} style={{ display: "grid", gap: 10 }}>
      {tab === "live" && <><Crease feed={feed} /><RecentOvers feed={feed} />{feed.commentary.length > 0 && <Commentary balls={feed.commentary.slice(-6)} />}</>}
      {tab === "commentary" && <Commentary balls={feed.commentary} />}
      {tab === "timeline" && <Timeline feed={feed} names={names} extra={extra} />}
    </div>
  );
}

/** Spectator mode (route `watch?f=&s=`): anyone who can see the league watches the public feed. No tactical control. */
export function ServerWatch() {
  const fx = useFixture();
  const f = fx.data?.fixture;
  // Capture the id first: `f!.id` inside the fetcher let the React compiler memoise on `f.id`, which threw on the
  // first render while the fixture was still loading (live check 2027-01-02).
  const fid = f?.id ?? null;
  const st = useLiveStream<MatchWatch>(fid, (since) => api.watchMatch(fid ?? "", since));
  const [tab, setTab] = useState<FeedTab>("live");
  const w = st.data;

  if (fx.loading && !f) return <Phone active="" noTabs><Loading what="the match" /></Phone>;
  if (fx.error) return <Phone active="" noTabs><ErrorBox message={fx.error} onRetry={fx.reload} /></Phone>;
  if (!f) return <Phone active="" noTabs><BackLink label="Leagues" onClick={() => navigate("leagues")} /><Empty title="Match not found" text="This match is not in a league you can see." /></Phone>;
  const names: Names = { [f.home_club_id]: f.home_name, [f.away_club_id]: f.away_name };
  const title = `${f.home_name} v ${f.away_name}`;
  return (
    <Phone active="" noTabs>
      <LiveFeedStyles />
      <BackLink label="League" onClick={() => navigate(`s27?s=${f.season_id}`)} />
      {!w && st.error && <ErrorBox message={st.error} onRetry={() => void st.reload()} />}
      {!w && !st.error && <Loading what="the match" />}
      {w && st.feed && (
        <>
          <Scoreboard feed={st.feed} names={names} status={w.status} pitch={w.toss.pitch} title={title} />
          <ReconnectBanner fails={st.fails} lastOk={st.lastOk} error={st.error} onRetry={() => void st.reload()} />
          <div className="card" style={{ padding: "8px 12px", fontSize: 13, color: "var(--muted)" }}>
            {names[w.toss.winner_club_id]} won the toss{w.toss.choice ? ` and chose to ${w.toss.choice === "bat" ? "bat" : "field"}` : ""}. You are watching: only the two managers make decisions.
          </div>
          {w.status !== "live" && (
            <div className="raise" style={{ padding: 14, display: "grid", gap: 6 }}>
              <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{w.winner_club_id ? `${names[w.winner_club_id]} won` : "No result"}</div>
              {w.reason && <div style={{ fontSize: 13, color: "var(--muted)" }}>{w.reason}{w.super_overs ? `, after ${w.super_overs} Super Over${w.super_overs === 1 ? "" : "s"}` : ""}</div>}
            </div>
          )}
          <FeedTabs tab={tab} onTab={setTab} />
          <FeedPanel tab={tab} feed={st.feed} names={names} />
          <Btn kind="g" label="League table" onClick={() => navigate(`s27?s=${f.season_id}`)}>Table</Btn>
        </>
      )}
    </Phone>
  );
}

export const watchLink = (id: string, season: string) => `watch?${fxLink(id, season)}`;
