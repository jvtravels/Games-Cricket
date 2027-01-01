import { useState, type ReactNode } from "react";
import { navigate } from "../../nav";
import { api, leagueApi, type Fixture, type Season } from "../../api/client";
import { Trophy3 } from "../../ui/art3d";
import { DONE, errText, fixtureStatus, fxLink, seasonStatus, stageName, useMyClubId, useSeason, when } from "../server/league/shared";
import { Desk, Empty, Err, Loading, Muted, Panel } from "./parts";
import { qk, useApiQuery } from "../../api/queries";

const Back = () => (
  <button type="button" onClick={() => navigate("leagues")} aria-label="Back to leagues" style={{ all: "unset", cursor: "pointer", color: "var(--pitch-t)", fontWeight: 700, fontSize: 14 }}>Leagues</button>
);

const Head = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) => (
  <div style={{ display: "grid", gap: 6 }}>
    <Back />
    <div className="row" style={{ justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
      <div><h1 className="serif" style={{ margin: 0, fontSize: 40 }}>{title}</h1>{sub && <Muted>{sub}</Muted>}</div>
      {right}
    </div>
  </div>
);

const field = { minHeight: 44, padding: "0 12px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15, width: "100%", boxSizing: "border-box" } as const;

function SeasonRow({ s, children }: { s: Season; children?: ReactNode }) {
  return (
    <div className="raise" style={{ padding: 16, display: "grid", gap: 10, alignContent: "start" }}>
      <div className="row" style={{ gap: 12 }}>
        <Trophy3 size={44} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{s.league_name}</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Season {s.number}, {s.visibility}, run by {s.commissioner_name}</div>
        </div>
        <span className="chip" style={{ flex: "none" }}>{seasonStatus(s.status)}</span>
      </div>
      <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{s.member_count} of {s.capacity} clubs{s.status === "recruiting" ? `, ${s.seats_left} seat${s.seats_left === 1 ? "" : "s"} left` : ""}{s.starts_at ? `, starts ${when(s.starts_at)}` : ""}</div>
      {children}
    </div>
  );
}

export function DesktopDiscover() {
  const list = useApiQuery(qk.discover, api.discoverLeagues);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const join = async (run: () => Promise<Season>, key: string) => {
    setBusy(key); setMsg(null);
    try { await run(); navigate("leagues"); } catch (e) { setMsg(errText(e)); await list.reload(); } finally { setBusy(null); }
  };
  return (
    <Desk active="Leagues">
      <div style={{ display: "grid", gap: 20 }}>
        <Head title="Discover leagues" sub="Public seasons open for clubs" />
        {msg && <Err message={msg} />}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.6fr) minmax(0,1fr)", gap: 24, alignItems: "start" }}>
          <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
            {list.loading && !list.data && <Loading what="open leagues" />}
            {list.error && <Err message={list.error} onRetry={list.reload} />}
            {list.data && list.data.length === 0 && <Empty title="No open leagues" text="No public league is recruiting right now. Create one and invite others." cta={{ label: "Create a league", to: "s23" }} />}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
              {list.data?.map((s) => (
                <SeasonRow key={s.id} s={s}>
                  <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Recruiting until {when(s.recruiting_deadline)}</div>
                  {s.i_am_member
                    ? <span className="chip" style={{ justifySelf: "start" }}>You are in this league</span>
                    : <button type="button" className="btn p" aria-label={`Join ${s.league_name}`} disabled={busy === s.id || s.seats_left === 0} style={{ opacity: busy === s.id || s.seats_left === 0 ? 0.5 : 1, justifySelf: "start" }} onClick={() => join(() => api.joinSeason(s.id), s.id)}>{s.seats_left === 0 ? "Full" : "Join league"}</button>}
                </SeasonRow>
              ))}
            </div>
          </div>
          <Panel raised title="Invite code">
            <Muted>Private leagues are joined with the code the commissioner shares.</Muted>
            <label className="lbl" htmlFor="d-invite-code">Invite code</label>
            <input id="d-invite-code" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Paste the code" style={field} />
            <button type="button" className="btn p" aria-label="Join with code" disabled={!code.trim() || busy === "code"} style={{ opacity: !code.trim() || busy === "code" ? 0.5 : 1, justifySelf: "start" }} onClick={() => join(() => leagueApi.joinInvite(code), "code")}>Join with code</button>
          </Panel>
        </div>
      </div>
    </Desk>
  );
}

const CAPS = [4, 6, 8, 10]; const FREQS = [1, 2, 3, 7];
const SLOTS = Array.from({ length: 48 }, (_, i) => i * 30);
const slotText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`;

function Seg<T extends string | number>({ label, items, value, set, fmt }: { label: string; items: readonly T[]; value: T; set: (v: T) => void; fmt: (v: T) => string }) {
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div className="lbl">{label}</div>
      <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4, padding: 4, background: "var(--field)", borderRadius: 6 }}>
        {items.map((v) => { const on = v === value; return (
          <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={() => set(v)} style={{ all: "unset", cursor: "pointer", flex: 1, minHeight: 40, display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 700, fontSize: 14, background: on ? "var(--pitch)" : "transparent", color: on ? "var(--on-pitch)" : "var(--ink)" }}>{fmt(v)}</button>
        ); })}
      </div>
    </div>
  );
}

export function DesktopCreateLeague() {
  const [name, setName] = useState("");
  const [visibility, setVis] = useState<"public" | "private">("public");
  const [capacity, setCap] = useState(8);
  const [frequency, setFreq] = useState(3);
  const [start, setStart] = useState(1200);
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } })();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const ok = name.trim().length >= 2;
  const submit = async () => {
    setBusy(true); setMsg(null);
    try { await leagueApi.createLeague({ name: name.trim(), visibility, capacity, frequency, timezone: tz, start_minute: start }); navigate("leagues"); }
    catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };
  const games = (capacity * (capacity - 1)) / 2;
  return (
    <Desk active="Leagues">
      <div style={{ display: "grid", gap: 20 }}>
        <Head title="Create a league" sub="You become the commissioner" />
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.6fr) minmax(0,1fr)", gap: 24, alignItems: "start" }}>
          <Panel raised title="League settings">
            <div style={{ display: "grid", gap: 6 }}>
              <label className="lbl" htmlFor="d-league-name">League name</label>
              <input id="d-league-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} style={field} />
            </div>
            <Seg label="Visibility" items={["public", "private"] as const} value={visibility} set={setVis} fmt={(v) => (v === "public" ? "Public" : "Invite only")} />
            <Seg label="Clubs" items={CAPS} value={capacity} set={setCap} fmt={String} />
            <Seg label="Matchdays per week" items={FREQS} value={frequency} set={setFreq} fmt={String} />
            <div style={{ display: "grid", gap: 6 }}>
              <label className="lbl" htmlFor="d-league-start">Match start time ({tz})</label>
              <select id="d-league-start" value={start} onChange={(e) => setStart(Number(e.target.value))} style={field}>{SLOTS.map((m) => <option key={m} value={m}>{slotText(m)}</option>)}</select>
            </div>
            {msg && <Err message={msg} />}
            <button type="button" className="btn p" aria-label="Create league" disabled={busy || !ok} style={{ opacity: busy || !ok ? 0.5 : 1, justifySelf: "start" }} onClick={submit}>{busy ? "Creating…" : "Create league"}</button>
          </Panel>
          <Panel title="Summary">
            <div style={{ fontSize: 15, fontWeight: 700 }}>{name.trim() || "Unnamed league"}</div>
            <div className="num" style={{ fontSize: 14, color: "var(--muted)" }}>{visibility === "public" ? "Public" : "Invite only"}, {capacity} clubs, {frequency} matchday{frequency === 1 ? "" : "s"} a week, first ball at {slotText(start)} {tz}</div>
            <Muted>Every club plays every other club once: {games} league matches. The season starts once every seat is filled, and fixtures are scheduled by the server.</Muted>
          </Panel>
        </div>
      </div>
    </Desk>
  );
}

const Score = ({ f }: { f: Fixture }) => <span className="num" style={{ color: f.home_score ? "var(--ink)" : "var(--muted)" }}>{f.home_score ? `${f.home_score} v ${f.away_score}` : fixtureStatus(f.status)}</span>;

export function DesktopCalendar() {
  const season = useSeason();
  const me = useMyClubId();
  const fx = useApiQuery(qk.fixtures(season.data?.id), async () => (season.data ? api.fixtures(season.data.id) : []));
  const s = season.data;
  const rounds = [...new Set((fx.data ?? []).map((f) => `${f.stage}:${f.round}`))];
  const nextId = fx.data?.find((f) => f.status === "live")?.id ?? fx.data?.find((f) => f.status === "scheduled")?.id;
  return (
    <Desk active="Leagues">
      <div style={{ display: "grid", gap: 20 }}>
        <Head title="Calendar" sub={s?.league_name} right={s && <button type="button" className="btn s" onClick={() => navigate(`s27?s=${s.id}`)}>League table</button>} />
        {(season.loading || fx.loading) && !fx.data && <Loading what="the calendar" />}
        {(season.error || fx.error) && <Err message={(season.error ?? fx.error)!} onRetry={() => { season.reload(); fx.reload(); }} />}
        {!season.loading && !s && !season.error && <Empty title="No league selected" text="Join or create a league to see its fixtures." cta={{ label: "Discover leagues", to: "s22" }} />}
        {s && fx.data && fx.data.length === 0 && <Empty title="No fixtures yet" text={s.status === "recruiting" ? "The schedule is published once the league is full." : "Fixtures will appear here."} />}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 16, alignItems: "start" }}>
          {rounds.map((k) => {
            const [stage, r] = k.split(":"); const list = fx.data!.filter((f) => f.stage === stage && String(f.round) === r);
            const hasNext = list.some((f) => f.id === nextId);
            return (
              <section key={k} className={hasNext ? "raise glow" : "raise"} style={{ padding: 16, display: "grid", gap: 8 }} aria-label={stage === "league" ? `Round ${r}` : stageName(stage)}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <h2 className="serif" style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{stage === "league" ? `Round ${r}` : stageName(stage)}</h2>
                  <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{when(list[0].scheduled_at)}</span>
                </div>
                {list.map((f) => {
                  const mine = f.home_club_id === me || f.away_club_id === me;
                  const open = f.status === "live" ? "live" : DONE.has(f.status) ? "s37" : mine ? "s29" : null;
                  return (
                    <button key={f.id} type="button" disabled={!open} onClick={() => open && navigate(`${open}?${fxLink(f.id, f.season_id)}`)} aria-label={`${f.home_name} versus ${f.away_name}, ${f.home_score ? `${f.home_score} to ${f.away_score}` : fixtureStatus(f.status)}`}
                      style={{ all: "unset", cursor: open ? "pointer" : "default", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", minHeight: 44, borderRadius: 6, background: mine ? "var(--pitch-d)" : "transparent", border: mine ? "1px solid var(--pitch)" : "1px solid transparent", fontSize: 14, justifyContent: "space-between" }}>
                      <span style={{ fontWeight: mine ? 800 : 500 }}>{f.home_name} v {f.away_name}</span>
                      <span className="row" style={{ gap: 6 }}>{f.status === "live" && <span className="chip live">Live</span>}<Score f={f} /></span>
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
      </div>
    </Desk>
  );
}

const STAGE_ORDER = ["qualifier", "eliminator", "semi", "final"];

export function DesktopBracket() {
  const season = useSeason();
  const b = useApiQuery(qk.bracket(season.data?.id), async () => (season.data ? leagueApi.bracket(season.data.id) : []));
  const sid = season.data?.id;
  const stages = [...new Set((b.data ?? []).map((m) => m.stage))].sort((a, c) => (STAGE_ORDER.indexOf(a) + 1 || 99) - (STAGE_ORDER.indexOf(c) + 1 || 99));
  return (
    <Desk active="Leagues">
      <div style={{ display: "grid", gap: 20 }}>
        <Head title="Bracket" sub={season.data?.league_name} />
        {(season.loading || b.loading) && !b.data && <Loading what="the bracket" />}
        {(season.error || b.error) && <Err message={(season.error ?? b.error)!} onRetry={() => { season.reload(); b.reload(); }} />}
        {!season.loading && !season.data && !season.error && <Empty title="No league selected" text="Join or create a league to see its playoffs." cta={{ label: "Discover leagues", to: "s22" }} />}
        {b.data && b.data.length === 0 && <Empty title="No playoffs yet" text="The bracket is set once the league stage ends." />}
        {stages.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${stages.length}, minmax(0,1fr))`, gap: 20, alignItems: "center" }}>
            {stages.map((st) => (
              <div key={st} style={{ display: "grid", gap: 12 }}>
                <div className="lbl">{stageName(st)}</div>
                {b.data!.filter((m) => m.stage === st).map((m) => (
                  <div key={m.id} className={m.status === "live" ? "raise glow" : "raise"} style={{ padding: 16, display: "grid", gap: 6 }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{when(m.scheduled_at)}</span>
                      {m.status === "live" ? <span className="chip live">Live</span> : <span className="chip">{fixtureStatus(m.status)}</span>}
                    </div>
                    <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{m.home_name}</div>
                    <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{m.away_name}</div>
                    {m.outcome && <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{m.outcome}</div>}
                    {sid && (m.status === "live" || DONE.has(m.status)) && <button type="button" className={m.status === "live" ? "btn p" : "btn s"} aria-label="Open match" style={{ justifySelf: "start", minHeight: 36 }} onClick={() => navigate(`${m.status === "live" ? "live" : "s37"}?${fxLink(m.id, sid)}`)}>{m.status === "live" ? "Watch live" : "Result"}</button>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </Desk>
  );
}
