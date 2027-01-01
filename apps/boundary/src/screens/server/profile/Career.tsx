import { useState } from "react";
import { careersApi, type Career, type RetiredPage, type SeasonAward } from "../../../api/careers";
import { ErrorBox, Loading, overs, useLoad } from "../league/shared";

// Career record, transfers and honours. Everything here is public cricket fact written by the server;
// nothing private (potential, retirement age, balances) is ever in these responses.

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const avg = (runs: number, outs: number) => (outs > 0 ? (runs / outs).toFixed(1) : "-");
const rate = (runs: number, balls: number) => (balls > 0 ? ((runs * 100) / balls).toFixed(0) : "-");
const econ = (runs: number, balls: number) => (balls > 0 ? ((runs * 6) / balls).toFixed(2) : "-");

const MILESTONE: Record<string, string> = { first_fifty: "First fifty", first_hundred: "First hundred", first_potm: "First player of the match", haul_4w: "Four wicket haul", haul_5w: "Five wicket haul" };
export const milestoneName = (k: string) => {
  if (MILESTONE[k]) return MILESTONE[k];
  const m = /^(runs|wickets|matches)_(\d+)$/.exec(k);
  return m ? `${Number(m[2]).toLocaleString()} career ${m[1]}` : k.replace(/_/g, " ");
};
export const awardName = (k: string) => ({ potm: "Player of the match", season_most_runs: "Most runs of the season", season_most_wickets: "Most wickets of the season", season_player: "Player of the season" } as Record<string, string>)[k] ?? k;
const awardUnit = (k: string, v: number) => (k === "season_most_runs" ? `${v} runs` : k === "season_most_wickets" ? `${v} wickets` : k === "season_player" ? `${v} pts` : "");

const Cell = ({ l, v }: { l: string; v: string | number }) => (
  <div style={{ textAlign: "center" }}>
    <div className="serif num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>{v}</div>
    <div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div>
  </div>
);

// Career phases (career-phases-v1) label the curve the match engine already applies; the bounds match the engine.
const PHASES = [
  { k: "development", label: "Development", ages: "to 25", note: "Training earns the most skill points." },
  { k: "prime", label: "Prime", ages: "26 to 29", note: "Peak years: birthdays do not lower skills, and training still helps." },
  { k: "decline", label: "Decline", ages: "30 on", note: "Each birthday takes a little power, fielding and bowling; batting from 34." },
] as const;

function Phase({ c }: { c: Career }) {
  if (c.phase === "retired") return null;
  const cur = PHASES.find((x) => x.k === c.phase);
  return (
    <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontSize: 14 }}>Career phase <b style={{ color: "#8FB0FF" }}>{cur?.label}</b></span>
        <span className="num" style={{ fontSize: 13, color: "var(--muted)" }}>Age <b style={{ color: "var(--text)" }}>{c.age}</b></span>
      </div>
      <ol aria-label={`Career phase: ${cur?.label}, age ${c.age}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4 }}>
        {PHASES.map((x) => {
          const on = x.k === c.phase;
          return (
            <li key={x.k} aria-current={on ? "step" : undefined} style={{ display: "grid", gap: 4 }}>
              <span aria-hidden style={{ height: 6, borderRadius: 6, background: on ? "#3D63F5" : "var(--line)" }} />
              <span style={{ fontSize: 12, fontWeight: on ? 800 : 400, color: on ? "var(--text)" : "var(--muted)" }}>{x.label}<br /><span className="num">{x.ages}</span></span>
            </li>
          );
        })}
      </ol>
      <div style={{ fontSize: 13, color: "var(--muted)", borderTop: "1px dashed var(--line)", paddingTop: 8 }}>
        {cur?.note}{c.next_ageing_at ? <> Every player in the game ages together; next on <span className="num" style={{ color: "var(--text)" }}>{day(c.next_ageing_at)}</span>.</> : null}
      </div>
    </div>
  );
}

function Record({ c }: { c: Career }) {
  const t = c.totals;
  const outs = t.innings - t.not_outs;
  const hs = t.high_score === null ? "-" : `${t.high_score}${t.high_score_not_out ? "*" : ""}`;
  const bb = t.best_wickets === null ? "-" : `${t.best_wickets}/${t.best_runs ?? 0}`;
  return (
    <div className="raise" style={{ padding: 14, display: "grid", gap: 12 }} aria-label={`Career: ${t.matches} matches, ${t.runs} runs, ${t.wickets} wickets`}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
        <Cell l="Matches" v={t.matches} /><Cell l="Runs" v={t.runs} /><Cell l="Wickets" v={t.wickets} /><Cell l="Titles" v={t.titles} />
      </div>
      <div style={{ borderTop: "1px dashed var(--line)" }} />
      <div className="lbl">Batting</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
        <Cell l="Best" v={hs} /><Cell l="Average" v={avg(t.runs, outs)} /><Cell l="Strike rate" v={rate(t.runs, t.balls)} /><Cell l="50s / 100s" v={`${t.fifties}/${t.hundreds}`} />
      </div>
      <div className="lbl">Bowling</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
        <Cell l="Best" v={bb} /><Cell l="Overs" v={overs(t.bowl_balls)} /><Cell l="Economy" v={econ(t.bowl_runs, t.bowl_balls)} /><Cell l="Player of match" v={t.potm} />
      </div>
    </div>
  );
}

function Franchises({ c }: { c: Career }) {
  if (!c.franchises.length) return null;
  return (
    <>
      <div className="lbl">Franchises</div>
      <div className="card" style={{ padding: "4px 14px" }}>
        {c.franchises.map((f, i) => (
          <div key={`${f.club_id}-${f.since}`} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
              <b>{f.club ?? "Former club"}</b>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{day(f.since)} to {f.until ? day(f.until) : "now"}</span>
            </span>
            <span className="num" style={{ fontSize: 13, textAlign: "right" }}>{f.matches} m, {f.runs} r, {f.wickets} w</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Honours({ c }: { c: Career }) {
  const season = c.awards.filter((a) => a.kind !== "potm");
  if (!c.titles.length && !season.length && !c.milestones.length) return null;
  return (
    <>
      <div className="lbl">Honours</div>
      <div className="card" style={{ padding: "4px 14px" }}>
        {c.titles.map((t, i) => (
          <div key={t.season_id} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <b>Champion, {t.league} season {t.season_number}</b><span style={{ fontSize: 12, color: "var(--muted)" }}>{t.club}</span>
          </div>
        ))}
        {season.map((a, i) => (
          <div key={`${a.season_id}-${a.kind}`} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i || c.titles.length ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <b>{awardName(a.kind)}</b><span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{awardUnit(a.kind, a.value)}</span>
          </div>
        ))}
        {c.milestones.map((m, i) => (
          <div key={m.kind} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i || c.titles.length || season.length ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <span>{milestoneName(m.kind)}</span><span style={{ fontSize: 12, color: "var(--muted)" }}>{day(m.reached_at)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Recent({ c }: { c: Career }) {
  if (!c.recent.length) return null;
  return (
    <>
      <div className="lbl">Recent matches</div>
      <div className="card" style={{ padding: "4px 14px" }}>
        {c.recent.map((m, i) => (
          <div key={m.fixture_id} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
              <span className="num">{m.batted ? `${m.runs}${m.out ? "" : "*"} (${m.balls})` : "Did not bat"}{m.bowl_balls ? `, ${m.wickets}/${m.bowl_runs} in ${overs(m.bowl_balls)}` : ""}</span>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{day(m.played_at)}, {m.club}, {m.won ? "won" : "did not win"}</span>
            </span>
            {m.potm && <span className="chip" aria-label="Player of the match">POTM</span>}
          </div>
        ))}
      </div>
    </>
  );
}

/** A player's whole career (transfers are shown by the profile's Transfer history section), readable by any signed-in manager. Careers count from the release that added them. */
export function CareerPanel({ playerId }: { playerId: string }) {
  const c = useLoad(() => careersApi.career(playerId), [playerId]);
  if (c.loading && !c.data) return <Loading what="the career record" />;
  if (c.error) return <ErrorBox message={c.error} onRetry={c.reload} />;
  if (!c.data) return null;
  return (
    <section aria-label="Career" style={{ display: "grid", gap: 10 }}>
      <div className="lbl">Career</div>
      <Phase c={c.data} />
      {c.data.totals.matches === 0
        ? <div className="card" style={{ padding: 14, fontSize: 13, color: "var(--muted)", borderStyle: "dashed" }}>No competitive matches yet. League and playoff matches count towards the career record.</div>
        : <Record c={c.data} />}
      <Honours c={c.data} />
      <Franchises c={c.data} />
      <Recent c={c.data} />
    </section>
  );
}

/** The season's individual awards, shown once the season is complete. */
export function SeasonAwards({ seasonId }: { seasonId: string }) {
  const a = useLoad(() => careersApi.seasonAwards(seasonId), [seasonId]);
  if (a.loading && !a.data) return <Loading what="the awards" />;
  if (a.error) return <ErrorBox message={a.error} onRetry={a.reload} />;
  const list: SeasonAward[] = a.data ?? [];
  const top = list.filter((x) => x.kind !== "potm");
  const potm = new Map<string, { name: string; club: string | null; n: number }>();
  for (const x of list) if (x.kind === "potm") { const e = potm.get(x.player_id) ?? { name: x.player, club: x.club, n: 0 }; e.n++; potm.set(x.player_id, e); }
  const most = [...potm.values()].sort((p, q) => q.n - p.n)[0];
  if (!top.length && !most) return null;
  return (
    <section aria-label="Season awards" style={{ display: "grid", gap: 8 }}>
      <div className="lbl">Awards</div>
      <div className="card" style={{ padding: "4px 14px" }}>
        {top.map((x, i) => (
          <div key={x.kind} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <span style={{ display: "grid", gap: 2, minWidth: 0 }}><span style={{ fontSize: 12, color: "var(--muted)" }}>{awardName(x.kind)}</span><b>{x.player}{x.club ? `, ${x.club}` : ""}</b></span>
            <span className="num" style={{ fontWeight: 800 }}>{awardUnit(x.kind, x.value)}</span>
          </div>
        ))}
        {most && (
          <div className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: top.length ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
            <span style={{ display: "grid", gap: 2, minWidth: 0 }}><span style={{ fontSize: 12, color: "var(--muted)" }}>Most player of the match awards</span><b>{most.name}{most.club ? `, ${most.club}` : ""}</b></span>
            <span className="num" style={{ fontWeight: 800 }}>{most.n}</span>
          </div>
        )}
      </div>
    </section>
  );
}

/** Every retired player in the game, newest first, with a name search. */
export function RetiredArchive() {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [more, setMore] = useState<RetiredPage["items"]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const page = useLoad(async () => { const p = await careersApi.retired(term); setMore([]); setNext(p.next_before); return p; }, [term]);
  const items = [...(page.data?.items ?? []), ...more];
  const loadMore = async () => {
    if (!next) return;
    setBusy(true);
    try { const p = await careersApi.retired(term, next); setMore((m) => [...m, ...p.items]); setNext(p.next_before); } finally { setBusy(false); }
  };
  return (
    <section aria-label="Retired players" style={{ display: "grid", gap: 8 }}>
      <div className="lbl">Retired players</div>
      <form role="search" onSubmit={(e) => { e.preventDefault(); setTerm(q.trim().length >= 2 ? q.trim() : ""); }} className="row" style={{ gap: 8 }}>
        <label htmlFor="retired-q" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Search retired players by name</label>
        <input id="retired-q" value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" autoComplete="off" style={{ flex: 1, minWidth: 0, minHeight: 48, padding: "0 12px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 15 }} />
        <button type="submit" className="btn s" style={{ minHeight: 48 }}>Search</button>
      </form>
      {page.loading && !page.data && <Loading what="retired players" />}
      {page.error && <ErrorBox message={page.error} onRetry={page.reload} />}
      {page.data && items.length === 0 && <div className="card" style={{ padding: 14, fontSize: 13, color: "var(--muted)", borderStyle: "dashed" }}>{term ? "No retired player matches that name." : "No player has retired yet. Players retire between ages 35 and 41."}</div>}
      {items.length > 0 && (
        <div className="card" style={{ padding: "4px 14px" }}>
          {items.map((p, i) => (
            <div key={p.id} className="row" style={{ justifyContent: "space-between", gap: 10, padding: "9px 0", borderTop: i ? "1px dashed var(--line)" : undefined, fontSize: 14 }}>
              <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
                <b>{p.name}</b>
                <span style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}, retired {day(p.retired_at)} at {p.age}{p.last_club ? `, last with ${p.last_club}` : ""}</span>
              </span>
              <span className="num" style={{ fontSize: 13, textAlign: "right" }}>{p.matches} m, {p.runs} r, {p.wickets} w{p.titles ? `, ${p.titles} title${p.titles === 1 ? "" : "s"}` : ""}</span>
            </div>
          ))}
        </div>
      )}
      {next && <button type="button" className="btn s" disabled={busy} onClick={() => void loadMore()} style={{ minHeight: 48 }}>{busy ? "Loading" : "Show more"}</button>}
    </section>
  );
}
