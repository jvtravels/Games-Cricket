import type { ReactNode } from "react";
import { useLocalSearchParams } from "expo-router";
import { Phone } from "../../../ui/kit";
import { ClubBadge } from "../../../ui/ClubBadge";
import { navigate } from "../../../nav";
import { clubsApi, type OppPlayer, type OppSplit, type OppositionReport } from "../../../api/clubs";
import { BackLink, Btn, Empty, ErrorBox, Loading, useLoad } from "./shared";

// Opposition report (spec section 12): `opp?c=<club id>`. Built only from public player details and finished
// matches. The opponent's XI, bench, batting order, captain, keeper and plans are never sent to this screen,
// so nothing here can show or hint at them; squad lists are ordered by rating, not by any selection.
const seam = { borderTop: "1px dashed var(--line)" } as const;
const muted = { fontSize: 12, color: "var(--muted)" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const rr = (v: number | null) => (v === null ? "–" : v.toFixed(2));
const res = (won: boolean | null) => (won === true ? "W" : won === false ? "L" : "–");
const resWord = (won: boolean | null) => (won === true ? "Won" : won === false ? "Lost" : "Tied or no result");
const PHASE_SHORT = { powerplay: "Powerplay", middle: "Middle", death: "Death" } as const;
const OVERS = { powerplay: "1–6", middle: "7–15", death: "16–20" } as const;

function Section({ label, children, note }: { label: string; children: ReactNode; note?: string }) {
  return (
    <section className="raise" aria-label={label} style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="lbl">{label}</div>
      {children}
      {note && <div style={muted}>{note}</div>}
    </section>
  );
}

function Fig({ k, v, sub }: { k: string; v: string | number; sub?: string }) {
  return (
    <div style={{ display: "grid", gap: 2, minWidth: 0 }}>
      <div className="lbl">{k}</div>
      <div className="serif num" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{v}</div>
      {sub && <div style={muted}>{sub}</div>}
    </div>
  );
}

function Advice({ r }: { r: OppositionReport }) {
  return (
    <section className="raise glow" aria-label="How to play them" style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="lbl">How to play them</div>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
        {r.recommendations.map((a, i) => (
          <li key={a.code} style={{ ...(i ? seam : {}), paddingTop: i ? 10 : 0, display: "flex", gap: 10 }}>
            <span aria-hidden className="serif num" style={{ color: "#8FB0FF", fontWeight: 800, fontSize: 18, lineHeight: 1.2, minWidth: 18 }}>{i + 1}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{a.text}</span><br />
              <span className="num" style={muted}>Evidence: {a.evidence}</span>
            </span>
          </li>
        ))}
      </ol>
      {r.recommendations.length === 0 && <div style={{ fontSize: 14 }}>Nothing in their record stands out yet. Play your usual game.</div>}
      <div style={muted}>Suggestions only, from their finished matches. They never change how a match is played.</div>
    </section>
  );
}

function PlayerRow({ p, i, kind }: { p: OppPlayer; i: number; kind: "bat" | "bowl" }) {
  const fig = kind === "bat"
    ? (p.matches ? `${p.runs} runs${p.strike_rate !== null ? `, SR ${p.strike_rate.toFixed(0)}` : ""}${p.average !== null ? `, avg ${p.average.toFixed(1)}` : ""}` : "No matches for them yet")
    : (p.matches && p.bowl_balls ? `${p.wickets} wkts, econ ${rr(p.economy)}` : "No overs for them yet");
  return (
    <div className="row" style={{ ...(i ? seam : {}), paddingTop: i ? 6 : 0, gap: 8, alignItems: "center" }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <button type="button" onClick={() => navigate(`player?p=${p.id}`)} aria-label={`${p.name}, ${p.role}. ${fig}. Open profile`}
          style={{ all: "unset", cursor: "pointer", fontWeight: 700, color: "#8FB0FF", minHeight: 44, display: "inline-flex", alignItems: "center" }}>{p.name}</button>
        <br /><span style={muted}>{p.role}{kind === "bowl" && p.bowling_style ? `, ${p.bowling_style}` : ""}, {p.age}</span>
        <br /><span className="num" style={{ fontSize: 13 }}>{fig}</span>
      </span>
      <span className="serif num" style={{ fontWeight: 800, fontSize: 18 }}><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>rating </span>{p.rating}</span>
    </div>
  );
}

function Bar({ label, v, max }: { label: string; v: OppSplit; max: number }) {
  const pct = v.run_rate === null || max <= 0 ? 0 : Math.max(4, Math.round((100 * v.run_rate) / max));
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}>
        <b>v {label}</b><span>{rr(v.run_rate)} <span style={muted}>an over</span></span>
      </div>
      <div aria-hidden style={{ height: 8, borderRadius: 4, background: "var(--line)" }}>
        <div style={{ width: `${pct}%`, height: 8, borderRadius: 4, background: "#3D63F5" }} />
      </div>
      <div className="num" style={muted}>{v.balls} balls, {v.wickets} wickets{v.balls_per_wicket !== null ? `, a wicket every ${v.balls_per_wicket} balls` : ""}</div>
    </div>
  );
}

function Body({ r }: { r: OppositionReport }) {
  const c = r.club, rec = r.record, d = r.batting_depth, v = r.bowling_variety, h = r.head_to_head;
  const n = r.sample.matches;
  const maxRR = Math.max(r.vs_pace.run_rate ?? 0, r.vs_spin.run_rate ?? 0);
  return (
    <>
      <div className="row" style={{ gap: 14, paddingTop: 4 }}>
        <ClubBadge name={c.badge.name} crest={c.badge.crest} primary={c.badge.kit_primary} secondary={c.badge.kit_secondary} pattern={c.badge.kit_pattern} size={52} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="serif" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.05, margin: 0, overflowWrap: "anywhere" }}>{c.name}</h1>
          <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{c.city}. Played {rec.played}, won {rec.wins}{rec.win_pct !== null ? ` (${rec.win_pct}%)` : ""}, {rec.titles} title{rec.titles === 1 ? "" : "s"}</div>
        </div>
      </div>
      <div style={muted}>{n ? `Phase and pace/spin figures come from their last ${n} finished match${n === 1 ? "" : "es"} with ball data (up to ${r.sample.window}).` : "No finished matches with ball data yet. Phase figures start from their next match."}</div>

      <Advice r={r} />

      <Section label="Key batters" note="Ranked on runs for this club, then rating. Not a prediction of who plays.">
        {r.key_batters.length ? r.key_batters.map((p, i) => <PlayerRow key={p.id} p={p} i={i} kind="bat" />) : <div style={muted}>No batters in the squad.</div>}
      </Section>
      <Section label="Key bowlers" note="Ranked on wickets, then economy, then rating.">
        {r.key_bowlers.length ? r.key_bowlers.map((p, i) => <PlayerRow key={p.id} p={p} i={i} kind="bowl" />) : <div style={muted}>No bowlers in the squad.</div>}
      </Section>

      <Section label="By phase" note="Batting: runs an over they score. Bowling: runs an over they concede.">
        <table className="num" style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <caption style={{ position: "absolute", left: -9999 }}>Run rate and wickets by phase, batting and bowling</caption>
          <thead><tr style={muted}><th scope="col" style={{ textAlign: "left", fontWeight: 600, paddingBottom: 4 }}>Overs</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>Bat RR</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>Wkts lost</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>Bowl econ</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>Wkts</th></tr></thead>
          <tbody>
            {r.phases.map((p) => (
              <tr key={p.phase} style={seam}>
                <th scope="row" style={{ textAlign: "left", padding: "8px 0", fontWeight: 700 }}>{PHASE_SHORT[p.phase]}<br /><span style={muted}>{OVERS[p.phase]}</span></th>
                <td style={{ textAlign: "right" }}>{rr(p.batting.run_rate)}</td>
                <td style={{ textAlign: "right" }}>{p.batting.balls ? p.batting.wickets : "–"}</td>
                <td style={{ textAlign: "right" }}>{rr(p.bowling.run_rate)}</td>
                <td style={{ textAlign: "right" }}>{p.bowling.balls ? p.bowling.wickets : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section label="Batting against pace and spin">
        <Bar label="pace" v={r.vs_pace} max={maxRR} />
        <div style={seam} />
        <Bar label="spin" v={r.vs_spin} max={maxRR} />
      </Section>

      <Section label="Batting depth" note={`Early collapse: ${d.early_wickets} or more wickets down in the powerplay.`}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <Fig k="Batters" v={d.batting_options} sub={`${d.strong_batting_options} rated 60+`} />
          <Fig k="Avg total" v={d.average_total ?? "–"} sub={d.innings ? `${d.innings} innings` : "no data yet"} />
          <Fig k="After collapse" v={d.average_after_collapse ?? "–"} sub={`${d.early_collapses} collapse${d.early_collapses === 1 ? "" : "s"}`} />
        </div>
      </Section>

      <Section label="Bowling variety">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <Fig k="Pace" v={v.pace} /><Fig k="Spin" v={v.spin} /><Fig k="Rated 60+" v={v.strong_options} />
        </div>
        <div style={muted}>{v.specialists} specialist bowler{v.specialists === 1 ? "" : "s"}, {v.all_rounders} all-rounder{v.all_rounders === 1 ? "" : "s"}.</div>
        {v.styles.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {v.styles.map((s) => <span key={s.style} className="num" style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid var(--line)", fontSize: 12 }}>{s.style} {s.count}</span>)}
        </div>}
      </Section>

      <Section label="Squad shape" note="The whole squad by role. Their chosen XI stays private.">
        <div className="num" style={{ fontSize: 14 }}>{r.overview.squad_size} players, average rating {r.overview.average_rating ?? "–"}, best five {r.overview.top_five_rating ?? "–"}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {r.overview.roles.map((x) => <span key={x.role} className="num" style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid var(--line)", fontSize: 12 }}>{x.role} {x.count}</span>)}
        </div>
      </Section>

      <Section label="Recent results">
        {r.recent.length === 0 ? <div style={muted}>No finished matches yet.</div> : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {r.recent.map((m, i) => (
              <li key={m.fixture_id} className="row" style={{ ...(i ? seam : {}), padding: "8px 0", gap: 10 }}
                aria-label={`${resWord(m.won)} against ${m.opponent_name}, ${day(m.at)}${m.result_text ? `, ${m.result_text}` : ""}`}>
                <span aria-hidden style={{ minWidth: 28, height: 28, borderRadius: 6, display: "inline-grid", placeItems: "center", fontWeight: 800, fontSize: 13,
                  background: m.won === true ? "#3D63F5" : "transparent", color: m.won === true ? "#fff" : "var(--text)", border: m.won === true ? "none" : "1px solid var(--line)" }}>{res(m.won)}</span>
                <span aria-hidden style={{ flex: 1, minWidth: 0 }}><b>v {m.opponent_name}</b><br /><span style={muted}>{m.result_text ?? resWord(m.won)}. {day(m.at)}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {h && (
        <Section label="Head to head">
          <div className="num" style={{ fontSize: 14 }}>{h.played ? `You ${h.my_wins}, ${c.name} ${h.their_wins}${h.other ? `, ${h.other} tied or no result` : ""}` : "You haven't played each other yet."}</div>
          {h.recent.map((m, i) => (
            <div key={m.fixture_id} className="num" style={{ ...(i ? seam : {}), paddingTop: i ? 6 : 0, fontSize: 13 }}>{resWord(m.won)}{m.result_text ? `, ${m.result_text}` : ""}. <span style={muted}>{day(m.at)}</span></div>
          ))}
        </Section>
      )}

      <div style={{ ...muted, ...seam, paddingTop: 10 }}>Their line-up, batting order, captain and match plans stay private, as yours do. This report uses only finished matches and details shown on every player&apos;s profile.</div>
    </>
  );
}

export function ServerOpposition() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const id = typeof c === "string" ? c : "";
  const r = useLoad(() => (id ? clubsApi.analysis(id) : Promise.resolve(null)), [id]);
  return (
    <Phone active="Leagues" title="Opposition report" sub={r.data ? r.data.club.name : undefined}>
      <BackLink />
      {!id ? <Empty title="No club chosen" text="Open a report from a fixture or a club profile."><Btn kind="s" label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn></Empty>
        : r.error ? <ErrorBox message={r.error} onRetry={r.reload} /> : !r.data ? <Loading what="the opposition report" /> : <Body r={r.data} />}
    </Phone>
  );
}
