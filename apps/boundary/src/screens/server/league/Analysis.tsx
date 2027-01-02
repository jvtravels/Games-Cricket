import { useState, type CSSProperties, type ReactNode } from "react";
import { Phone } from "../../../ui/kit";
import { TabNav } from "../../../ui/TabNav";
import { navigate } from "../../../nav";
import { leagueApi, type AnInnings, type MatchAnalysis, type MatchHistoryItem } from "../../../api/client";
import { BackLink, Btn, Empty, ErrorBox, Loading, fxLink, stageName, useLoad, useMyClubId, usePageParams, when } from "./shared";

// Spec 18, match intelligence. Facts only: the server derives every figure from the stored result (policy
// analysis-v1) and the screen never tells the manager what to do next (founder decision 2027-01-01).

const PHASE_NAME: Record<string, string> = { powerplay: "Powerplay, overs 1 to 6", middle: "Middle, overs 7 to 15", death: "Death, overs 16 to 20" };
const PHASE_SHORT: Record<string, string> = { powerplay: "Powerplay", middle: "Middle", death: "Death" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fix1 = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v.toFixed(1));
const fix2 = (v: number | null | undefined) => (v === null || v === undefined ? "–" : v.toFixed(2));
const seam: CSSProperties = { borderTop: "1px dashed var(--line)" };
const OWN = "var(--pitch-t)"; const THEM = "var(--muted)";

export const howOut = (dismissal: string | null, bowler: string | null, out: boolean) => {
  if (!out) return "not out";
  const d = (dismissal ?? "out").toLowerCase();
  if (d === "run out" || d === "run_out" || !bowler) return d.replace("_", " ");
  if (d === "bowled") return `b ${bowler}`;
  if (d === "lbw") return `lbw b ${bowler}`;
  return `${d} b ${bowler}`;
};

const Section = ({ title, note, children, label }: { title: string; note?: ReactNode; children: ReactNode; label?: string }) => (
  <section className="raise" aria-label={label ?? title} style={{ padding: 14, display: "grid", gap: 10 }}>
    <div style={{ display: "grid", gap: 2 }}>
      <h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{title}</h2>
      {note && <div style={{ fontSize: 12, color: "var(--muted)" }}>{note}</div>}
    </div>
    {children}
  </section>
);

/** A compact numeric table. First column is text, the rest right-aligned tabular numbers. */
function Table({ head, rows, caption }: { head: string[]; rows: ReactNode[][]; caption: string }) {
  return (
    <div style={{ overflowX: "auto", margin: "0 -4px" }}>
      <table className="num" style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <caption style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{caption}</caption>
        <thead>
          <tr>{head.map((h, i) => <th key={h} scope="col" style={{ textAlign: i ? "right" : "left", padding: "4px", fontSize: 11, fontWeight: 600, color: "var(--muted)", whiteSpace: "nowrap" }}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, k) => (
            <tr key={k} style={seam}>
              {r.map((c, i) => i === 0
                ? <th key={i} scope="row" style={{ textAlign: "left", padding: "6px 4px", fontWeight: 400, minWidth: 0 }}>{c}</th>
                : <td key={i} style={{ textAlign: "right", padding: "6px 4px", whiteSpace: "nowrap" }}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---- charts: inline SVG, no animation, every chart carries a text summary for screen readers ----

const W = 320, H = 184, PL = 30, PR = 8, PT = 18, PB = 30;
const xAt = (over: number) => PL + (over / 20) * (W - PL - PR);
const yAt = (v: number, max: number) => PT + (1 - v / Math.max(1, max)) * (H - PT - PB);

function Axes({ max, unit }: { max: number; unit: string }) {
  const ticks = [0, Math.round(max / 2), max];
  return (
    <g aria-hidden style={{ fontSize: 9, fill: "var(--muted)" }}>
      {ticks.map((t) => <g key={t}><line x1={PL} x2={W - PR} y1={yAt(t, max)} y2={yAt(t, max)} style={{ stroke: "var(--line)", strokeWidth: 1 }} /><text x={PL - 4} y={yAt(t, max) + 3} textAnchor="end">{t}</text></g>)}
      {[0, 6, 15, 20].map((o) => <g key={o}><line x1={xAt(o)} x2={xAt(o)} y1={PT} y2={H - PB} style={{ stroke: "var(--line)", strokeWidth: 1, strokeDasharray: o === 6 || o === 15 ? "3 3" : undefined }} /><text x={xAt(o)} y={H - PB + 12} textAnchor="middle">{o}</text></g>)}
      <text x={(PL + W - PR) / 2} y={H - 3} textAnchor="middle" style={{ fontSize: 8 }}>overs</text>
      <text x={2} y={8} style={{ fontSize: 8 }}>{unit}</text>
    </g>
  );
}

const Legend = ({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) => (
  <div className="row" style={{ gap: 14, flexWrap: "wrap", fontSize: 12 }} aria-hidden>
    {items.map((i) => <span key={i.name} className="row" style={{ gap: 6 }}><svg width="18" height="6"><line x1="0" x2="18" y1="3" y2="3" style={{ stroke: i.color, strokeWidth: 3, strokeDasharray: i.dashed ? "4 3" : undefined }} /></svg>{i.name}</span>)}
  </div>
);

type Side = { inn: AnInnings; name: string; mine: boolean };

function Worm({ sides }: { sides: Side[] }) {
  const max = Math.max(...sides.map((s) => Math.max(s.inn.runs, s.inn.target ?? 0)), 10);
  const sum = sides.map((s) => `${s.name} ${s.inn.runs} for ${s.inn.wickets} in ${s.inn.overs} overs`).join("; ");
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Scoring progression, runs after each over. ${sum}.`} style={{ width: "100%", height: "auto" }}>
        <Axes max={max} unit="runs" />
        {sides.map((s) => {
          const pts = [[0, 0], ...s.inn.progression.map((o) => [o.over, o.total])];
          return (
            <g key={s.name}>
              <polyline fill="none" points={pts.map(([o, v]) => `${xAt(o)},${yAt(v, max)}`).join(" ")} style={{ stroke: s.mine ? OWN : THEM, strokeWidth: 2.5, strokeDasharray: s.mine ? undefined : "5 3" }} />
              {s.inn.progression.filter((o) => o.wickets > 0).map((o) => <circle key={o.over} cx={xAt(o.over)} cy={yAt(o.total, max)} r={2.5 + o.wickets} style={{ fill: "var(--paper)", stroke: s.mine ? OWN : THEM, strokeWidth: 1.5 }} />)}
            </g>
          );
        })}
      </svg>
      <Legend items={sides.map((s) => ({ name: s.name, color: s.mine ? OWN : THEM, dashed: !s.mine }))} />
      <div style={{ fontSize: 11, color: "var(--muted)" }}>Rings mark overs in which wickets fell; bigger rings, more wickets.</div>
    </div>
  );
}

function Manhattan({ sides }: { sides: Side[] }) {
  const max = Math.max(...sides.flatMap((s) => s.inn.progression.map((o) => o.runs)), 6);
  const bw = ((W - PL - PR) / 20) / (sides.length + 0.6);
  const sum = sides.map((s) => { const best = [...s.inn.progression].sort((a, b) => b.runs - a.runs)[0]; return best ? `${s.name} best over ${best.over}, ${best.runs} runs` : s.name; }).join("; ");
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Runs in each over. ${sum}.`} style={{ width: "100%", height: "auto" }}>
        <Axes max={max} unit="runs" />
        {sides.map((s, k) => s.inn.progression.map((o) => {
          const x = xAt(o.over - 1) + 0.3 * bw + k * bw; const y = yAt(o.runs, max);
          return (
            <g key={`${k}-${o.over}`}>
              <rect x={x} y={y} width={bw * 0.9} height={Math.max(0, H - PB - y)} style={{ fill: s.mine ? OWN : THEM, opacity: s.mine ? 1 : 0.55 }} />
              {o.wickets > 0 && <text x={x + bw * 0.45} y={y - 2} textAnchor="middle" style={{ fontSize: 8, fontWeight: 700, fill: "var(--ink)" }}>{o.wickets}W</text>}
            </g>
          );
        }))}
      </svg>
      <Legend items={sides.map((s) => ({ name: s.name, color: s.mine ? OWN : THEM }))} />
    </div>
  );
}

function RunRate({ sides }: { sides: Side[] }) {
  const chase = sides.find((s) => s.inn.target !== null);
  const vals = sides.flatMap((s) => s.inn.progression.map((o) => o.run_rate ?? 0)).concat((chase?.inn.progression ?? []).map((o) => Math.min(o.required_rate ?? 0, 36)));
  const max = Math.ceil(Math.max(...vals, 6) / 2) * 2;
  const rr = (s: Side) => s.inn.run_rate ?? 0;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Run rate after each over. ${sides.map((s) => `${s.name} finished at ${fix2(rr(s))} an over`).join("; ")}${chase ? `. The dotted line is the rate ${chase.name} needed at the start of each over` : ""}.`} style={{ width: "100%", height: "auto" }}>
        <Axes max={max} unit="per over" />
        {sides.map((s) => <polyline key={s.name} fill="none" points={s.inn.progression.map((o) => `${xAt(o.over)},${yAt(o.run_rate ?? 0, max)}`).join(" ")} style={{ stroke: s.mine ? OWN : THEM, strokeWidth: 2.5, strokeDasharray: s.mine ? undefined : "5 3" }} />)}
        {chase && <polyline fill="none" points={chase.inn.progression.filter((o) => o.required_rate !== null).map((o) => `${xAt(o.over - 1)},${yAt(Math.min(o.required_rate ?? 0, max), max)}`).join(" ")} style={{ stroke: "var(--ink)", strokeWidth: 1.5, strokeDasharray: "1 3" }} />}
      </svg>
      <Legend items={[...sides.map((s) => ({ name: s.name, color: s.mine ? OWN : THEM, dashed: !s.mine })), ...(chase ? [{ name: "Required rate", color: "var(--ink)", dashed: true }] : [])]} />
    </div>
  );
}

// ---- sections ----

function Hero({ a, me }: { a: MatchAnalysis; me: string | null }) {
  const s = a.summary;
  const won = s.winner_club_id ? s.winner_club_id === me : null;
  const head = s.outcome === "no_contest" ? "No contest" : won === null ? "Match tied" : won ? "You won" : "You lost";
  const winner = s.winner_club_id ? (s.winner_club_id === a.home_club_id ? a.home_name : a.away_name) : null;
  return (
    <div className="raise glow" style={{ padding: 16, display: "grid", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{head}</span>
        {winner && s.result && <span style={{ fontSize: 13, color: "var(--muted)", textAlign: "right" }}>{won === null ? `${winner} ` : ""}by {s.result}</span>}
      </div>
      {s.scores.map((x) => (
        <div key={x.club_id} className="row num" style={{ justifyContent: "space-between", gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: x.club_id === me ? 700 : 400 }}>{x.name}{x.club_id === me ? " (you)" : ""}</span>
          <span><span className="serif" style={{ fontSize: 22, fontWeight: 800 }}>{x.score}</span> <span style={{ fontSize: 12, color: "var(--muted)" }}>({x.overs} ov)</span></span>
        </div>
      ))}
    </div>
  );
}

function Decisive({ a, me }: { a: MatchAnalysis; me: string | null }) {
  const p = a.summary.player_of_the_match;
  return (
    <Section title="Decisive performances">
      {p && (
        <div style={{ display: "grid", gap: 4 }}>
          <div className="lbl">Player of the match</div>
          <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
            <span className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{p.name}</span>
            <span className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{p.club_id === me ? "Your club" : p.club_id === a.home_club_id ? a.home_name : a.away_name}, {p.score} points</span>
          </div>
          <details style={{ fontSize: 12, color: "var(--muted)" }}>
            <summary style={{ cursor: "pointer", minHeight: 32, display: "flex", alignItems: "center" }}>How it is scored</summary>
            <div style={{ paddingTop: 4 }}>{p.rule}</div>
          </details>
        </div>
      )}
      {a.summary.decisive.map((d) => (
        <div key={d.club_id} style={{ ...seam, paddingTop: 8, display: "grid", gap: 4 }}>
          <div className="lbl">{d.name}{d.club_id === me ? " (you)" : ""}</div>
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14, gap: 8 }}>
            <span>Top score</span><span>{d.top_batter ? `${d.top_batter.name}, ${d.top_batter.runs} (${d.top_batter.balls})` : "–"}</span>
          </div>
          <div className="row num" style={{ justifyContent: "space-between", fontSize: 14, gap: 8 }}>
            <span>Best bowling</span><span>{d.top_bowler ? `${d.top_bowler.name}, ${d.top_bowler.wickets}/${d.top_bowler.runs} (${d.top_bowler.overs})` : "–"}</span>
          </div>
        </div>
      ))}
    </Section>
  );
}

function Turning({ a, me }: { a: MatchAnalysis; me: string | null }) {
  if (a.detail !== "full") return null;
  return (
    <Section title="Turning points" note={`${a.turning_rule} Up to six, in match order.`}>
      {a.turning_points.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No over met the rule in this match.</div>}
      {a.turning_points.map((t, k) => (
        <div key={`${t.innings}-${t.over}`} style={{ ...(k ? seam : {}), paddingTop: k ? 8 : 0, display: "grid", gap: 2 }}>
          <div className="row num" style={{ justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontWeight: 700 }}>Innings {t.innings}, over {t.over}</span>
            <span className="serif" style={{ fontWeight: 800, fontSize: 16 }}>{t.runs} run{t.runs === 1 ? "" : "s"}{t.wickets ? `, ${t.wickets} wicket${t.wickets === 1 ? "" : "s"}` : ""}</span>
          </div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>
            {t.batting}{t.batting_club_id === me ? " (you)" : ""} batting, {t.bowler} bowling. {t.score} after the over.
            {t.required_before !== null && t.required_after !== null ? ` Required rate ${fix2(t.required_before)} before, ${fix2(t.required_after)} after.` : ""}
          </div>
        </div>
      ))}
    </Section>
  );
}

function Phases({ a }: { a: MatchAnalysis }) {
  const cells = (k: "runs" | "wickets" | "boundaries" | "dots") => a.phase_edges.map((e) => `${e.you[k] ?? 0} v ${e.them[k] ?? 0}`);
  return (
    <Section title="Phase comparison" note="Your innings against theirs, phase by phase. You first, then them.">
      <Table caption="Phase comparison, you versus them" head={["", ...a.phase_edges.map((e) => PHASE_SHORT[e.phase] ?? e.phase)]}
        rows={[["Runs", ...cells("runs")], ["Wickets lost", ...cells("wickets")], ["Boundaries", ...cells("boundaries")], ["Dot balls", ...cells("dots")]]} />
      <div style={{ display: "grid", gap: 4 }}>
        {a.phase_edges.map((e) => (
          <div key={e.phase} className="num" style={{ fontSize: 13 }}>
            <b>{PHASE_SHORT[e.phase]}:</b> {e.run_margin === 0 ? "level on runs" : `${Math.abs(e.run_margin)} run${Math.abs(e.run_margin) === 1 ? "" : "s"} ${e.run_margin > 0 ? "more" : "fewer"} than them`}
            {e.wicket_margin === 0 ? ", same wickets lost." : `, ${Math.abs(e.wicket_margin)} ${e.wicket_margin > 0 ? "fewer" : "more"} wicket${Math.abs(e.wicket_margin) === 1 ? "" : "s"} lost.`}
          </div>
        ))}
      </div>
    </Section>
  );
}

function Innings({ i, name, mine, full }: { i: AnInnings; name: string; mine: boolean; full: boolean }) {
  const ex = i.extras_detail;
  return (
    <Section title={`${name}${mine ? " (you)" : ""}`} label={`${name} innings`}
      note={<span className="num">{i.runs}/{i.wickets} in {i.overs} overs, {fix2(i.run_rate)} an over{i.target !== null ? `, chasing ${i.target}` : ""}</span>}>
      <Table caption={`${name} batting`} head={["Batter", "R", "B", "4s", "6s", "SR"]}
        rows={i.batters.map((b) => [
          <span key="n"><span style={{ fontWeight: 600 }}>{b.name}</span><br /><span style={{ fontSize: 11, color: "var(--muted)" }}>{howOut(b.dismissal, b.bowler, b.out)}</span></span>,
          <b key="r">{b.runs}</b>, b.balls, b.fours, b.sixes, fix1(b.strike_rate),
        ])} />
      <div className="num" style={{ fontSize: 13, display: "grid", gap: 2 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span>Extras</span><span>{i.extras}{ex ? ` (wd ${ex.wides}, nb ${ex.no_balls}, b ${ex.byes}, lb ${ex.leg_byes})` : ""}</span></div>
        {i.did_not_bat.length > 0 && <div style={{ color: "var(--muted)" }}>Did not bat: {i.did_not_bat.join(", ")}</div>}
      </div>
      <div className="div" />
      <Table caption={`Bowling against ${name}`} head={full ? ["Bowler", "O", "R", "W", "Econ", "Dots", "Wd", "Nb"] : ["Bowler", "O", "R", "W", "Econ"]}
        rows={i.bowlers.map((b) => [b.name, b.overs, b.runs, <b key="w">{b.wickets}</b>, fix2(b.economy), ...(full ? [b.dots ?? "–", b.wides ?? "–", b.no_balls ?? "–"] : [])])} />
      {full && i.fall_of_wickets.length > 0 && (
        <>
          <div className="div" />
          <div className="lbl">Fall of wickets</div>
          <div style={{ display: "grid", gap: 6 }}>
            {i.fall_of_wickets.map((w) => (
              <div key={w.wicket} className="num" style={{ fontSize: 13 }}>
                <b>{w.runs}/{w.wicket}</b> <span style={{ color: "var(--muted)" }}>({w.over} ov, {PHASE_SHORT[w.phase]?.toLowerCase() ?? w.phase})</span> {w.player}, {howOut(w.dismissal, w.bowler, true)}
                {w.needed !== null && w.needed !== undefined && w.balls_left !== null && w.balls_left !== undefined ? <span style={{ color: "var(--muted)" }}>. Needed {Math.max(0, w.needed)} off {w.balls_left}</span> : null}
              </div>
            ))}
          </div>
        </>
      )}
      {full && i.partnerships.length > 0 && (
        <>
          <div className="div" />
          <div className="lbl">Partnerships</div>
          <Table caption={`${name} partnerships`} head={["Wicket, batters", "Runs", "Balls"]}
            rows={i.partnerships.map((p) => [
              <span key="p">{p.wicket}. {p.batters.length > 1 ? p.batters.join(" and ") : `${p.batters[0] ?? "Unknown"} (partner faced no ball)`}{p.unbroken ? ", unbroken" : ""}</span>, p.runs, p.balls,
            ])} />
        </>
      )}
      <div className="div" />
      <Table caption={`${name} phases`} head={["Phase", "Runs", "Wkts", "4s+6s", "Dots", "RR"]}
        rows={i.phases.map((p) => [PHASE_NAME[p.phase] ?? p.phase, p.runs, p.wickets, p.boundaries, p.dots, fix2(p.run_rate)])} />
    </Section>
  );
}

function Tactics({ a }: { a: MatchAnalysis }) {
  const [open, setOpen] = useState(false);
  const t = a.tactics;
  if (a.detail !== "full") return null;
  const group = (role: "bat" | "bowl") => t.by_intent.filter((g) => g.role === role);
  return (
    <Section title="Your instructions" note="The approach in effect each over, and what happened in those overs. Your own decisions only; the other club's are private.">
      {(["bat", "bowl"] as const).map((role) => group(role).length > 0 && (
        <Table key={role} caption={role === "bat" ? "Your batting approach" : "Your field approach"} head={[role === "bat" ? "Batting approach" : "Field approach", "Overs", "Runs", "Wkts", "Per over"]}
          rows={group(role).map((g) => [cap(g.intent), g.overs, g.runs, g.wickets, fix2(g.runs_per_over)])} />
      ))}
      <div className="num" style={{ fontSize: 13, display: "grid", gap: 2 }}>
        <div>Playbook rules that fired: {t.playbook_actions}</div>
        {t.impact.length === 0 ? <div style={{ color: "var(--muted)" }}>No impact substitution.</div>
          : t.impact.map((m, k) => <div key={k}>Impact substitution: {m.incoming ?? "?"} on for {m.outgoing ?? "?"}</div>)}
      </div>
      <button type="button" className="btn g" aria-expanded={open} onClick={() => setOpen((x) => !x)}>{open ? "Hide over by over" : "Show over by over"}</button>
      {open && (
        <Table caption="Your approach over by over" head={["Over", "Approach", "Runs", "Wkts"]}
          rows={t.overs.map((o) => [`${o.role === "bat" ? "Bat" : "Bowl"} ${o.over}${o.bowler ? `, ${o.bowler}` : ""}`, cap(o.intent), o.runs, o.wickets])} />
      )}
    </Section>
  );
}

function Players({ a }: { a: MatchAnalysis }) {
  return (
    <Section title="Your players" note="This match beside each player's record before it. Impact points use the player of the match scoring.">
      {a.players.length === 0 && <div style={{ fontSize: 13, color: "var(--muted)" }}>No player figures were recorded.</div>}
      {a.players.map((p, k) => (
        <div key={p.id} style={{ ...(k ? seam : {}), paddingTop: k ? 8 : 0, display: "grid", gap: 3 }}>
          <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
            <span><b>{p.name}</b>{p.role ? <span style={{ fontSize: 12, color: "var(--muted)" }}> {p.role}</span> : null}{p.potm ? <span className="chip warn" style={{ marginLeft: 6, height: 20 }}>Player of the match</span> : null}</span>
            <span className="num" style={{ fontSize: 13, color: "var(--pitch-t)", fontWeight: 700 }}>{p.impact_score} pts</span>
          </div>
          <div className="num" style={{ fontSize: 13 }}>
            {p.batted ? `${p.runs}${p.out ? "" : "*"} off ${p.balls}${p.strike_rate !== null ? `, SR ${fix1(p.strike_rate)}` : ""}` : "Did not bat"}
            {p.bowl_balls > 0 ? `. ${p.wickets}/${p.bowl_runs} in ${p.bowl_overs}, econ ${fix2(p.economy)}` : ""}
          </div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>
            {p.before && p.before.matches > 0
              ? `Before this match (${p.before.matches} match${p.before.matches === 1 ? "" : "es"}): ${p.before.runs_per_innings !== null ? `${fix1(p.before.runs_per_innings)} runs an innings, SR ${fix1(p.before.strike_rate)}` : "no innings"}, ${fix2(p.before.wickets_per_match)} wickets a match${p.before.economy !== null ? `, econ ${fix2(p.before.economy)}` : ""}`
              : "First recorded match."}
          </div>
        </div>
      ))}
    </Section>
  );
}

const TABS = ["Summary", "Scorecard", "Charts", "Your side"] as const;
type Tab = (typeof TABS)[number];

export function ServerAnalysis() {
  const { f: fid, s } = usePageParams();
  const me = useMyClubId();
  const q = useLoad(async () => (fid ? leagueApi.analysis(fid) : null), [fid]);
  const [tab, setTab] = useState<Tab>("Summary");
  const a = q.data;
  const back = () => (fid && s ? navigate(`s37?${fxLink(fid, s)}`) : navigate("mh"));
  const sides: Side[] = a ? a.innings.map((i) => ({ inn: i, name: i.batting_club_id === a.home_club_id ? a.home_name : a.away_name, mine: i.batting_club_id === me })) : [];
  const full = a?.detail === "full";
  return (
    <Phone active="Leagues" title="Match analysis" sub={a ? `${a.home_name} v ${a.away_name}` : undefined}>
      <BackLink label={s ? "Result" : "Match history"} onClick={back} />
      {!fid && <Empty title="No match chosen" text="Open a finished match from your match history."><Btn label="Match history" onClick={() => navigate("mh")}>Match history</Btn></Empty>}
      {q.loading && !a && fid && <Loading what="the analysis" />}
      {q.error && <ErrorBox message={q.error} onRetry={q.reload} />}
      {a && (
        <>
          <Hero a={a} me={me} />
          {!full && <div className="card" style={{ padding: 12, borderStyle: "dashed", fontSize: 13, color: "var(--muted)" }}>This match was played before ball-by-ball records were kept, so it has player figures and phase totals only. Charts, fall of wickets, partnerships and turning points need ball-by-ball records.</div>}
          <TabNav label="Analysis sections" tabs={TABS.map((t) => ({ key: t, label: t }))} value={tab} onChange={setTab} />
          <div role="tabpanel" aria-label={tab} style={{ display: "grid", gap: 12 }}>
            {tab === "Summary" && <><Decisive a={a} me={me} /><Turning a={a} me={me} /><Phases a={a} /></>}
            {tab === "Scorecard" && a.innings.map((i, k) => <Innings key={k} i={i} name={sides[k].name} mine={sides[k].mine} full={full} />)}
            {tab === "Charts" && (full ? (
              <>
                <Section title="Scoring progression" note="Runs after each over, both innings."><Worm sides={sides} /></Section>
                <Section title="Runs per over"><Manhattan sides={sides} /></Section>
                <Section title="Run rate" note="Run rate after each over. In the chase, the dotted line is the rate needed at the start of the over."><RunRate sides={sides} /></Section>
              </>
            ) : <Empty title="No charts for this match" text="Charts need ball-by-ball records, which this match does not have." />)}
            {tab === "Your side" && (
              <>
                <Tactics a={a} />
                <Players a={a} />
                <Section title="Your club" note="Where the squad, training, match plan and scouting live.">
                  <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <Btn kind="s" grow label="Squad" onClick={() => navigate("squad")}>Squad</Btn>
                    <Btn kind="s" grow label="Match plan" onClick={() => navigate("s20")}>Match plan</Btn>
                    <Btn kind="s" grow label="Training" onClick={() => navigate("s17")}>Training</Btn>
                    <Btn kind="s" grow label="Scouting" onClick={() => navigate("scout")}>Scouting</Btn>
                  </div>
                </Section>
              </>
            )}
          </div>
          <div style={{ fontSize: 11, color: "var(--muted)", textAlign: "center" }}>Figures are worked out from the recorded result ({a.policy}). Completed matches never change.</div>
        </>
      )}
    </Phone>
  );
}

// ---- match history (spec 18 row 15) ----

const resOf = (m: MatchHistoryItem, me: string | null) => m.status === "no_contest" ? "NR" : !m.winner_club_id ? "T" : m.winner_club_id === me ? "W" : "L";
const RES_WORD: Record<string, string> = { W: "Won", L: "Lost", T: "Tied", NR: "No result" };

export function ServerMatchHistory() {
  const me = useMyClubId();
  const [pages, setPages] = useState<MatchHistoryItem[][]>([]);
  const [more, setMore] = useState<{ busy: boolean; error: string | null; end: boolean }>({ busy: false, error: null, end: false });
  const first = useLoad(() => leagueApi.myMatches(), []);
  const rows = [...(first.data ?? []), ...pages.flat()];
  const loadMore = async () => {
    const last = rows[rows.length - 1]; if (!last) return;
    setMore({ busy: true, error: null, end: false });
    try { const next = await leagueApi.myMatches(last.scheduled_at); setPages((p) => [...p, next]); setMore({ busy: false, error: null, end: next.length < 20 }); }
    catch (e) { setMore({ busy: false, error: e instanceof Error ? e.message : "Could not load more matches.", end: false }); }
  };
  const open = (m: MatchHistoryItem) => navigate(m.analysis === "none" ? `s37?${fxLink(m.id, m.season_id)}` : `mx?${fxLink(m.id, m.season_id)}`);
  return (
    <Phone active="Leagues" title="Match history" sub="Every finished match your club has played">
      <BackLink label="Leagues" onClick={() => navigate("leagues")} />
      {first.loading && !first.data && <Loading what="your matches" />}
      {first.error && <ErrorBox message={first.error} onRetry={first.reload} />}
      {first.data && rows.length === 0 && <Empty title="No finished matches yet" text="Matches appear here once they end, with a full analysis of each."><Btn label="Leagues" onClick={() => navigate("leagues")}>Leagues</Btn></Empty>}
      {rows.length > 0 && (
        <ul className="raise" style={{ listStyle: "none", margin: 0, padding: "4px 14px" }}>
          {rows.map((m, k) => {
            const r = resOf(m, me); const home = m.home_club_id === me; const opp = home ? m.away_name : m.home_name;
            const ours = (home ? m.home_score : m.away_score) ?? "–"; const theirs = (home ? m.away_score : m.home_score) ?? "–";
            return (
              <li key={m.id} style={k ? seam : undefined}>
                <button type="button" onClick={() => open(m)} aria-label={`${RES_WORD[r]} against ${opp}, you ${ours}, them ${theirs}, ${when(m.scheduled_at)}. ${m.analysis === "none" ? "Open result" : "Open analysis"}`}
                  style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", gap: 10, alignItems: "center", width: "100%", minHeight: 56, padding: "8px 0" }}>
                  <span aria-hidden className="serif num" style={{ width: 34, height: 34, flex: "0 0 auto", display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 800, fontSize: 14, background: r === "W" ? "var(--pitch)" : "var(--field)", color: r === "W" ? "var(--on-pitch)" : "var(--ink)", border: "1px solid var(--line)" }}>{r}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>v {opp}</b>
                    <br /><span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{ours} v {theirs}. {m.league_name}, {m.stage === "league" ? `round ${m.round}` : stageName(m.stage)}. {when(m.scheduled_at)}</span>
                  </span>
                  <span aria-hidden style={{ color: "var(--muted)" }}>›</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {more.error && <ErrorBox message={more.error} onRetry={loadMore} />}
      {rows.length >= 20 && !more.end && <Btn kind="s" label="Load older matches" disabled={more.busy} onClick={loadMore}>{more.busy ? "Loading…" : "Older matches"}</Btn>}
    </Phone>
  );
}
