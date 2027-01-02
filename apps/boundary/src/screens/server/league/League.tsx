import { useState } from "react";
import { deviceTimeZone } from "../../../api/timezone";
import { Phone } from "../../../ui/kit";
import { Trophy3 } from "../../../ui/art3d";
import { Crest } from "../../../ui/GroupSquad";
import { ClubBadge } from "../../../ui/ClubBadge";
import { navigate } from "../../../nav";
import { api, leagueApi, type Fixture, type Season } from "../../../api/client";
import { FieldNote } from "../../../ui/field";
import { PlayNowButton } from "./PlayNow";
import { SeasonAwards } from "../profile/Career";
import { InviteFriends, InvitesCard } from "./Invites";
import { checkInvite, checkName, cleanInvite } from "../../../validate";
import { BackLink, Btn, DONE, Empty, ErrorBox, Loading, errText, fixtureStatus, fxLink, nrr, ord, seasonStatus, stageName, useLoad, useMyClubId, useSeason, when, usePageParams } from "./shared";
import { pitchName } from "./PitchReport";

const PITCH_SHORT = { balanced: "Balanced", pace: "Pace", spin: "Spin" } as const;

const Sub = ({ s }: { s: Season | null | undefined }) => (s ? s.league_name : undefined);

function SeasonCard({ s, onOpen, children }: { s: Season; onOpen?: () => void; children?: React.ReactNode }) {
  const live = s.status === "active" || s.status === "playoffs";
  return (
    <div className={live ? "raise glow" : "raise"} style={{ padding: 12, display: "grid", gap: 10 }}>
      <div className="row" style={{ gap: 12 }}>
        <Trophy3 size={44} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{s.league_name}</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Season {s.number}, {s.visibility}, run by {s.commissioner_name}</div>
        </div>
        <span className="chip" style={{ flex: "none" }}>{seasonStatus(s.status)}</span>
      </div>
      <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{s.member_count} of {s.capacity} clubs{s.status === "recruiting" ? `, ${s.seats_left} seat${s.seats_left === 1 ? "" : "s"} left` : ""}{s.starts_at ? `, starts ${when(s.starts_at)}` : ""}</div>
      {s.joined_names.length > 0 && s.status === "recruiting" && (
        <div style={{ fontSize: 13 }}>
          Already in: {s.joined_names.join(", ")}{s.member_count > s.joined_names.length ? ` and ${s.member_count - s.joined_names.length} more` : ""}
          {s.hosted && <span className="chip" style={{ height: 20, fontSize: 11, marginLeft: 8 }}>Host clubs</span>}
        </div>
      )}
      {onOpen && <Btn kind="s" label={`Open ${s.league_name}`} onClick={onOpen}>Open</Btn>}
      {children}
    </div>
  );
}

export function ServerLeaguesHub() {
  const mine = useLoad(() => api.myLeagues(), []);
  const cal = useLoad(() => api.calendar(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const leave = async (s: Season) => {
    setBusy(s.id); setMsg(null);
    try { await api.leaveSeason(s.id); await mine.reload(); } catch (e) { setMsg(errText(e)); } finally { setBusy(null); }
  };
  const next = (id: string) => cal.data?.find((c) => c.season_id === id);
  const myId = useMyClubId();
  return (
    <Phone active="Leagues" title="Leagues" sub={mine.data ? `${mine.data.length} season${mine.data.length === 1 ? "" : "s"}` : undefined}>
      {mine.loading && !mine.data && <Loading what="your leagues" />}
      {mine.error && <ErrorBox message={mine.error} onRetry={mine.reload} />}
      {msg && <ErrorBox message={msg} />}
      <InvitesCard onJoined={mine.reload} />
      {mine.data && mine.data.length > 0 && <Btn kind="s" label="Match history and analysis" onClick={() => navigate("mh")}>Match history</Btn>}
      {mine.data && mine.data.length === 0 && <Empty title="No leagues yet" text="Join a public league or start your own. Every season is played by real clubs." />}
      {mine.data?.map((s) => {
        const n = next(s.id);
        return (
          <SeasonCard key={s.id} s={s}>
            {n && (
              <div className="row" style={{ gap: 10, borderTop: "1.5px dashed var(--seam-soft)", paddingTop: 10 }}>
                {(() => { const b = n.home_club_id === myId ? n.away_badge : n.home_badge; return b
                  ? <ClubBadge name={b.name} crest={b.crest} primary={b.kit_primary} secondary={b.kit_secondary} pattern={b.kit_pattern} size={30} />
                  : <Crest n={n.home_club_id === myId ? n.away_name : n.home_name} size={30} tone={1} />; })()}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="lbl">{n.status === "live" ? "Live now" : "Next fixture"}, {stageName(n.stage)} round {n.round}</div>
                  <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>{n.home_name} v {n.away_name}</div>
                  <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{when(n.scheduled_at)}{n.pitch ? `, ${pitchName(n.pitch).toLowerCase()}` : ""}</div>
                </div>
              </div>
            )}
            {n && <Btn label={n.status === "live" ? "Open live match" : "Open fixture lobby"} onClick={() => navigate(`${n.status === "live" ? "live" : "s29"}?${fxLink(n.id, s.id)}`)}>{n.status === "live" ? "Open live match" : "Fixture lobby"}</Btn>}
            <div className="row" style={{ gap: 8 }}>
              <Btn kind="s" grow label="League table" onClick={() => navigate(`s27?s=${s.id}`)}>Table</Btn>
              <Btn kind="s" grow label="Fixture calendar" onClick={() => navigate(`s26?s=${s.id}`)}>Calendar</Btn>
            </div>
            {(s.status === "playoffs" || s.status === "completed") && (
              <div className="row" style={{ gap: 8 }}>
                <Btn kind="s" grow label="Bracket" onClick={() => navigate(`s28?s=${s.id}`)}>Bracket</Btn>
                {s.status === "completed" && <Btn kind="s" grow label="Season result" onClick={() => navigate(`s38?s=${s.id}`)}>Season result</Btn>}
              </div>
            )}
            {s.status === "recruiting" && (
              <>
                {s.i_am_commissioner && s.invite_token && <div className="card num" style={{ padding: "8px 12px", fontSize: 13 }}>Invite code <b style={{ userSelect: "all" }}>{s.invite_token}</b>{s.invite_expires_at ? `, valid until ${when(s.invite_expires_at)}` : ""}</div>}
                {s.seats_left > 0 && <InviteFriends seasonId={s.id} joined={s.joined_names} />}
                <Btn kind="g" label={`Leave this league: ${s.league_name}`} disabled={busy === s.id} onClick={() => leave(s)}>Leave this league</Btn>
              </>
            )}
          </SeasonCard>
        );
      })}
      <div className="row" style={{ gap: 8 }}>
        <Btn kind="s" grow label="Discover leagues" onClick={() => navigate("s22")}>Discover</Btn>
        <Btn kind="s" grow label="Create a league" onClick={() => navigate("s23")}>Create</Btn>
      </div>
      <div className="card" style={{ padding: "10px 12px", borderStyle: "dashed", fontSize: 12, color: "var(--muted)" }}>Only one fixture can be live for your club at a time. The server starts every match on schedule.</div>
    </Phone>
  );
}

export function ServerDiscover() {
  const list = useLoad(() => api.discoverLeagues(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const join = async (run: () => Promise<Season>, key: string) => {
    setBusy(key); setMsg(null);
    try { await run(); navigate("leagues"); } catch (e) { setMsg(errText(e)); await list.reload(); } finally { setBusy(null); }
  };
  return (
    <Phone active="Leagues" title="Discover leagues" sub="Public seasons open for clubs">
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {msg && <ErrorBox message={msg} />}
      <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
        <label className="lbl" htmlFor="invite-code">Have an invite code?</label>
        <div className="row" style={{ gap: 8 }}>
          <input id="invite-code" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="Paste the code" style={{ flex: 1, minWidth: 0, minHeight: 44, padding: "0 12px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15 }} />
          <Btn label="Join with code" disabled={!cleanInvite(code) || !!checkInvite(code) || busy === "code"} onClick={() => join(() => leagueApi.joinInvite(cleanInvite(code)), "code")}>Join</Btn>
        </div>
        <FieldNote id="invite-note" problem={checkInvite(code)} hint="Paste the code or link your commissioner sent you." />
      </div>
      <div className="card" style={{ padding: 12 }}><PlayNowButton /></div>
      {list.loading && !list.data && <Loading what="open leagues" />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.data && list.data.length === 0 && <Empty title="No open leagues" text="No public league is recruiting right now. Create one and invite others." />}
      {list.data?.map((s) => (
        <SeasonCard key={s.id} s={s}>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Recruiting until {when(s.recruiting_deadline)}</div>
          {s.i_am_member
            ? <span className="chip" style={{ justifySelf: "start" }}>You are in this league</span>
            : <Btn label={`Join ${s.league_name}`} disabled={busy === s.id || s.seats_left === 0} onClick={() => join(() => api.joinSeason(s.id), s.id)}>{s.seats_left === 0 ? "Full" : "Join league"}</Btn>}
          <button type="button" className="btn s" aria-label={`Report ${s.league_name} to the Boundary team`} onClick={() => navigate(`s48?cat=offensive_name&league=${encodeURIComponent(s.league_id)}&about=${encodeURIComponent(s.league_name)}`)} style={{ justifySelf: "start" }}>Report league</button>
        </SeasonCard>
      ))}
    </Phone>
  );
}

const CAPS = [4, 6, 8, 10]; const FREQS = [1, 2, 3, 7];
const SLOTS = Array.from({ length: 48 }, (_, i) => i * 30);
const slotText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`;
const fieldStyle = { minHeight: 44, padding: "0 12px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15, width: "100%" } as const;

const Segmented = <T extends string | number>({ label, items, value, set, fmt }: { label: string; items: T[]; value: T; set: (v: T) => void; fmt: (v: T) => string }) => (
  <div style={{ display: "grid", gap: 6 }}>
    <div className="lbl">{label}</div>
    <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4, padding: 4, background: "var(--field)", borderRadius: 6 }}>
      {items.map((v) => { const on = v === value; return (
        <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={() => set(v)} style={{ all: "unset", cursor: "pointer", flex: 1, minHeight: 40, display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 700, fontSize: 14, background: on ? "var(--pitch)" : "transparent", color: on ? "var(--on-pitch)" : "var(--ink)" }}>{fmt(v)}</button>
      ); })}
    </div>
  </div>
);

export function ServerCreateLeague() {
  const [name, setName] = useState("");
  const [visibility, setVis] = useState<"public" | "private">("public");
  const [capacity, setCap] = useState(8);
  const [frequency, setFreq] = useState(3);
  const [start, setStart] = useState(1200);
  const [impact, setImpact] = useState<"on" | "off">("on");
  // Playing without the Impact Player needs match engine v8; the server reports it through the tactics flags.
  const v8 = useLoad(() => api.tactics(), []).data?.super_over_active ?? false;
  const tz = deviceTimeZone();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setMsg(null);
    try { await leagueApi.createLeague({ name: name.trim(), visibility, capacity, frequency, timezone: tz, start_minute: start, ...(v8 ? { impact_player: impact === "on" } : {}) }); navigate("leagues"); }
    catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Phone active="Leagues" title="Create a league" sub="You become the commissioner">
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      <div className="card" style={{ padding: 14, display: "grid", gap: 14 }}>
        <div style={{ display: "grid", gap: 6 }}>
          <label className="lbl" htmlFor="league-name">League name</label>
          <input id="league-name" value={name} maxLength={40} autoComplete="off" aria-invalid={!!checkName(name, 2, 40)} aria-describedby="league-name-note" placeholder="Harbour Cup" onChange={(e) => setName(e.target.value)} style={fieldStyle} />
          <FieldNote id="league-name-note" problem={checkName(name, 2, 40)} hint="2 to 40 characters. Players see this name." />
        </div>
        <Segmented label="Visibility" items={["public", "private"] as const} value={visibility} set={setVis} fmt={(v) => (v === "public" ? "Public" : "Invite only")} />
        <Segmented label="Clubs" items={CAPS} value={capacity} set={setCap} fmt={String} />
        <Segmented label="Matchdays per week" items={FREQS} value={frequency} set={setFreq} fmt={String} />
        <div style={{ display: "grid", gap: 6 }}>
          <label className="lbl" htmlFor="league-start">Match start time ({tz})</label>
          <select id="league-start" value={start} onChange={(e) => setStart(Number(e.target.value))} style={fieldStyle}>{SLOTS.map((m) => <option key={m} value={m}>{slotText(m)}</option>)}</select>
        </div>
        {v8 && (
          <div style={{ display: "grid", gap: 6 }}>
            <Segmented label="Impact Player" items={["on", "off"] as const} value={impact} set={setImpact} fmt={(v) => (v === "on" ? "On" : "Off")} />
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{impact === "on" ? "Each club may swap one player in each match." : "No substitutions: the starting XI plays the whole match."}</div>
          </div>
        )}
      </div>
      {msg && <ErrorBox message={msg} />}
      <Btn label="Create league" disabled={busy || name.trim().length < 2 || !!checkName(name, 2, 40)} onClick={submit}>{busy ? "Creating…" : "Create league"}</Btn>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>The season starts once every seat is filled. Fixtures are scheduled by the server.</div>
    </Phone>
  );
}

const Result = ({ f }: { f: Fixture }) => <span className="num" style={{ color: f.home_score ? "var(--ink)" : "var(--muted)" }}>{f.home_score ? `${f.home_score} v ${f.away_score}` : fixtureStatus(f.status)}</span>;

export function ServerCalendar() {
  const season = useSeason();
  const me = useMyClubId();
  const fx = useLoad(async () => (season.data ? api.fixtures(season.data.id) : []), [season.data?.id]);
  const s = season.data;
  const rounds = [...new Set((fx.data ?? []).map((f) => `${f.stage}:${f.round}`))];
  const nextId = fx.data?.find((f) => f.status === "live")?.id ?? fx.data?.find((f) => f.status === "scheduled")?.id;
  return (
    <Phone active="Leagues" title="Calendar" sub={Sub({ s })}>
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {(season.loading || fx.loading) && !fx.data && <Loading what="the calendar" />}
      {(season.error || fx.error) && <ErrorBox message={(season.error ?? fx.error)!} onRetry={() => { season.reload(); fx.reload(); }} />}
      {!season.loading && !s && !season.error && <Empty title="No league selected" text="Join or create a league to see its fixtures." />}
      {s && fx.data && fx.data.length === 0 && <Empty title="No fixtures yet" text={s.status === "recruiting" ? "The schedule is published once the league is full." : "Fixtures will appear here."} />}
      {rounds.map((k) => {
        const [stage, r] = k.split(":"); const list = fx.data!.filter((f) => f.stage === stage && String(f.round) === r);
        const hasNext = list.some((f) => f.id === nextId);
        return (
          <div key={k} className={hasNext ? "raise glow" : "raise"} style={{ padding: 12, display: "grid", gap: 8 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{stage === "league" ? `Round ${r}` : stageName(stage)}</div>
              <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{when(list[0].scheduled_at)}</span>
            </div>
            {list.map((f) => {
              const mine = f.home_club_id === me || f.away_club_id === me;
              const open = f.status === "live" ? (mine ? "live" : "watch") : DONE.has(f.status) ? "s37" : mine ? "s29" : null;
              return (
                <button key={f.id} type="button" disabled={!open} onClick={() => open && navigate(`${open}?${fxLink(f.id, f.season_id)}`)} aria-label={`${f.home_name} versus ${f.away_name}, ${f.home_score ? `${f.home_score} to ${f.away_score}` : fixtureStatus(f.status)}${f.status === "scheduled" && f.pitch ? `, ${pitchName(f.pitch).toLowerCase()}` : ""}`}
                  className="row" style={{ all: "unset", cursor: open ? "pointer" : "default", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", minHeight: 44, borderRadius: 6, background: mine ? "var(--pitch-d)" : "transparent", border: mine ? "1px solid var(--pitch)" : "1px solid transparent", fontSize: 13, justifyContent: "space-between" }}>
                  <span style={{ fontWeight: mine ? 800 : 500 }}>{f.home_name} v {f.away_name}</span>
                  <span className="row" style={{ gap: 6 }}>{f.status === "scheduled" && f.pitch && <span className="chip" style={{ height: 24, fontSize: 11 }}>{PITCH_SHORT[f.pitch]}</span>}{f.status === "live" && <span className="chip live">Live</span>}<Result f={f} /></span>
                </button>
              );
            })}
          </div>
        );
      })}
    </Phone>
  );
}

export function ServerTable() {
  const season = useSeason();
  const me = useMyClubId();
  const t = useLoad(async () => (season.data ? api.standings(season.data.id) : []), [season.data?.id]);
  const s = season.data;
  return (
    <Phone active="Leagues" title="Table" sub={Sub({ s })}>
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {(season.loading || t.loading) && !t.data && <Loading what="the table" />}
      {(season.error || t.error) && <ErrorBox message={(season.error ?? t.error)!} onRetry={() => { season.reload(); t.reload(); }} />}
      {!season.loading && !s && !season.error && <Empty title="No league selected" text="Join or create a league to see its table." />}
      {t.data && t.data.length === 0 && <Empty title="No table yet" text="Standings appear once the first match is played." />}
      {t.data && t.data.length > 0 && (
        <div className="card" style={{ overflowX: "auto" }}>
          <table aria-label="League table">
            <thead><tr><th>#</th><th style={{ textAlign: "left" }}>Club</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr></thead>
            <tbody>
              {t.data.map((r) => { const mine = r.club_id === me; return (
                <tr key={r.club_id} style={{ background: mine ? "var(--pitch-d)" : undefined, fontWeight: mine ? 800 : 400 }} aria-current={mine ? "true" : undefined}>
                  <td className="num">{r.rank}</td><td style={{ textAlign: "left" }}><button type="button" onClick={() => navigate(`s39?c=${r.club_id}`)} aria-label={`${r.name}, open club profile`} style={{ all: "unset", cursor: "pointer", minHeight: 44, display: "inline-flex", alignItems: "center", textDecoration: "underline", textDecorationStyle: "dotted", textUnderlineOffset: 3 }}>{r.name}</button></td>
                  <td className="num">{r.played}</td><td className="num">{r.wins}</td><td className="num">{r.losses}</td><td className="num">{r.ties}</td>
                  <td className="num">{r.points}</td><td className="num">{nrr(r.nrr)}</td>
                </tr>
              ); })}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Ties on points are split by net run rate.</div>
      {s && <Btn kind="s" label="Open calendar" onClick={() => navigate(`s26?s=${s.id}`)}>Calendar</Btn>}
    </Phone>
  );
}

export function ServerBracket() {
  const season = useSeason();
  const me = useMyClubId();
  const b = useLoad(async () => (season.data ? leagueApi.bracket(season.data.id) : []), [season.data?.id]);
  return (
    <Phone active="Leagues" title="Bracket" sub={Sub({ s: season.data })}>
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {(season.loading || b.loading) && !b.data && <Loading what="the bracket" />}
      {(season.error || b.error) && <ErrorBox message={(season.error ?? b.error)!} onRetry={() => { season.reload(); b.reload(); }} />}
      {b.data && b.data.length === 0 && <Empty title="No playoffs yet" text="The bracket is set once the league stage ends." />}
      {b.data?.map((m) => (
        <div key={m.id} className="raise" style={{ padding: 12, display: "grid", gap: 6 }}>
          <div className="row" style={{ justifyContent: "space-between" }}><span className="lbl">{stageName(m.stage)}</span><span className="chip">{fixtureStatus(m.status)}</span></div>
          <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>{m.home_name} v {m.away_name}</div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{m.outcome ?? when(m.scheduled_at)}</div>
          {(m.status === "live" || DONE.has(m.status)) && <Btn kind="s" label="Open match" onClick={() => navigate(`${m.status !== "live" ? "s37" : m.home_club_id === me || m.away_club_id === me ? "live" : "watch"}?${fxLink(m.id, season.data!.id)}`)}>{m.status === "live" ? "Watch live" : "Result"}</Btn>}
        </div>
      ))}
    </Phone>
  );
}

export function ServerSeasonResult() {
  const season = useSeason();
  const me = useMyClubId();
  const id = season.data?.id;
  const t = useLoad(async () => (id ? api.standings(id) : []), [id]);
  const b = useLoad(async () => (id ? leagueApi.bracket(id) : []), [id]);
  const s = season.data; const row = t.data?.find((r) => r.club_id === me);
  const final = b.data?.find((m) => m.stage === "final");
  return (
    <Phone active="Leagues" title="Season result" sub={Sub({ s })}>
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {(season.loading || t.loading) && !t.data && <Loading what="the season" />}
      {(season.error || t.error) && <ErrorBox message={(season.error ?? t.error)!} onRetry={() => { season.reload(); t.reload(); }} />}
      {s && s.status !== "completed" && (
        <Empty title={s.status === "cancelled" ? "Season cancelled" : "Season in progress"} text={s.status === "cancelled" ? (s.cancel_reason ?? "This season did not go ahead.") : "The final result appears when the last match is played."}>
          <Btn label="Back to leagues" onClick={() => navigate("leagues")}>Leagues</Btn>
        </Empty>
      )}
      {s?.status === "completed" && t.data && (
        <>
          <div className="raise glow" style={{ padding: 16, display: "grid", gap: 6, textAlign: "center", justifyItems: "center" }}>
            <Trophy3 size={90} />
            {final?.outcome && <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{final.outcome}</div>}
            {row && <><div className="serif num" style={{ fontSize: 48, fontWeight: 800, lineHeight: 1 }}>{ord(row.rank)}</div>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>of {t.data.length} clubs after the league stage</div>
              <div className="num" style={{ fontSize: 14 }}>{row.wins} W, {row.losses} L, {row.ties} T, {row.points} pts, NRR {nrr(row.nrr)}</div></>}
          </div>
          <div className="card" style={{ padding: 4 }}>
            {t.data.map((r) => (
              <div key={r.club_id} className="row" style={{ gap: 10, padding: "9px 10px", background: r.club_id === me ? "var(--pitch-d)" : "transparent", borderRadius: 6, fontWeight: r.club_id === me ? 800 : 500, fontSize: 14 }}>
                <span className="num" style={{ width: 22 }}>{r.rank}</span><span style={{ flex: 1 }}>{r.name}</span><span className="num">{r.points} pts</span>
              </div>
            ))}
          </div>
          <SeasonAwards seasonId={s.id} />
          <Btn kind="s" label="Full table" onClick={() => navigate(`s27?s=${s.id}`)}>Full table</Btn>
        </>
      )}
    </Phone>
  );
}

