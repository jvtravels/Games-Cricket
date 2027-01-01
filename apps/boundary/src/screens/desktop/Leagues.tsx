import { useState } from "react";
import { navigate } from "../../nav";
import { api, type Season } from "../../api/client";
import { Trophy3 } from "../../ui/art3d";
import { DONE, fixtureStatus, fxLink, nrr, seasonStatus, stageName, useMyClubId, when } from "../server/league/shared";
import { Desk, Empty, Err, Loading, Muted, Panel, Seam } from "./parts";
import { qk, useApiQuery, useCalendar, useMyLeagues } from "../../api/queries";

export function DesktopLeagues() {
  const mine = useMyLeagues();
  const cal = useCalendar();
  const club = useMyClubId();
  const [pick, setPick] = useState<string | null>(null);
  const seasons = mine.data ?? [];
  const cur: Season | null = seasons.find((s) => s.id === pick) ?? seasons.find((s) => s.status === "active" || s.status === "playoffs") ?? seasons[0] ?? null;
  const table = useApiQuery(qk.standings(cur?.id), async () => (cur ? api.standings(cur.id) : []));
  const fx = useApiQuery(qk.fixtures(cur?.id), async () => (cur ? api.fixtures(cur.id) : []));
  const upcoming = (fx.data ?? []).filter((f) => !DONE.has(f.status)).slice(0, 6);
  const next = (id: string) => cal.data?.find((c) => c.season_id === id);

  return (
    <Desk active="Leagues">
      <div style={{ display: "grid", gap: 20 }}>
        <div className="row" style={{ justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div><h1 className="serif" style={{ margin: 0, fontSize: 40 }}>Leagues</h1><Muted>{mine.data ? `${seasons.length} season${seasons.length === 1 ? "" : "s"}` : ""}</Muted></div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn s" onClick={() => navigate("s22")}>Discover leagues</button>
            <button type="button" className="btn p" onClick={() => navigate("s23")}>Create a league</button>
          </div>
        </div>
        {mine.loading && !mine.data && <Loading what="your leagues" />}
        {mine.error && <Err message={mine.error} onRetry={mine.reload} />}
        {mine.data && seasons.length === 0 && <Empty title="No leagues yet" text="Join a public league or start your own. Every season is played by real clubs." cta={{ label: "Discover leagues", to: "s22" }} />}
        {cur && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.5fr)", gap: 24, alignItems: "start" }}>
            <div style={{ display: "grid", gap: 12, alignContent: "start", minWidth: 0 }} role="list" aria-label="Your seasons">
              {seasons.map((s) => {
                const on = s.id === cur.id, n = next(s.id);
                return (
                  <div role="listitem" key={s.id}>
                    <button type="button" onClick={() => setPick(s.id)} aria-pressed={on} aria-label={`${s.league_name}, season ${s.number}, ${seasonStatus(s.status)}`} className={on ? "raise glow" : "raise"} style={{ all: "unset", cursor: "pointer", display: "grid", gap: 8, padding: 16, boxSizing: "border-box", width: "100%", borderRadius: 6, background: on ? "var(--card)" : undefined, border: "1px solid " + (on ? "var(--pitch)" : "var(--line)") }}>
                      <div className="row" style={{ gap: 12 }}>
                        <Trophy3 size={44} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{s.league_name}</div>
                          <div style={{ fontSize: 13, color: "var(--muted)" }}>Season {s.number}, {s.visibility}, run by {s.commissioner_name}</div>
                        </div>
                        <span className="chip">{seasonStatus(s.status)}</span>
                      </div>
                      <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{s.member_count} of {s.capacity} clubs{s.status === "recruiting" ? `, ${s.seats_left} seat${s.seats_left === 1 ? "" : "s"} left` : ""}</div>
                      {n && <div style={{ fontSize: 13 }}><span className="lbl">{n.status === "live" ? "Live now" : "Next fixture"}</span><div style={{ fontWeight: 700 }}>{n.home_name} v {n.away_name}</div><div className="num" style={{ color: "var(--muted)" }}>{when(n.scheduled_at)}</div></div>}
                    </button>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
              <Panel raised title={`${cur.league_name}, table`} action={{ label: "Full table", to: `s27?s=${cur.id}` }}>
                {table.loading && !table.data && <Loading what="the table" />}
                {table.error && <Err message={table.error} onRetry={table.reload} />}
                {table.data && table.data.length === 0 && <Muted>{cur.status === "recruiting" ? "The table starts when the league is full and fixtures are scheduled." : "No results yet."}</Muted>}
                {table.data && table.data.length > 0 && (
                  <table aria-label="League table">
                    <thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>L</th><th>NRR</th><th>Pts</th></tr></thead>
                    <tbody>
                      {table.data.map((r) => (
                        <tr key={r.club_id} aria-current={r.club_id === club ? "true" : undefined} style={r.club_id === club ? { background: "var(--field)" } : undefined}>
                          <td className="num">{r.rank}</td><td style={{ fontWeight: r.club_id === club ? 800 : 500 }}>{r.name}</td><td className="num">{r.played}</td><td className="num">{r.wins}</td><td className="num">{r.losses}</td><td className="num">{nrr(r.nrr)}</td><td className="num"><b>{r.points}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>
              <Panel title="Fixtures" action={{ label: "Calendar", to: `s26?s=${cur.id}` }}>
                {fx.loading && !fx.data && <Loading what="fixtures" />}
                {fx.error && <Err message={fx.error} onRetry={fx.reload} />}
                {fx.data && upcoming.length === 0 && <Muted>{cur.status === "recruiting" ? "The schedule is published once the league is full." : "No upcoming fixtures."}</Muted>}
                {upcoming.map((f, i) => (
                  <div key={f.id}>
                    {i > 0 && <Seam />}
                    <div className="row" style={{ gap: 12, padding: "8px 0", justifyContent: "space-between" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700 }}>{f.home_name} v {f.away_name}</div>
                        <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{stageName(f.stage)} round {f.round}, {when(f.scheduled_at)}</div>
                      </div>
                      {(f.home_club_id === club || f.away_club_id === club)
                        ? <button type="button" className={f.status === "live" ? "btn p" : "btn s"} style={{ minHeight: 36 }} onClick={() => navigate(`${f.status === "live" ? "live" : "s29"}?${fxLink(f.id, cur.id)}`)}>{f.status === "live" ? "Live" : "Lobby"}</button>
                        : <span className="chip">{fixtureStatus(f.status)}</span>}
                    </div>
                  </div>
                ))}
              </Panel>
            </div>
          </div>
        )}
      </div>
    </Desk>
  );
}
