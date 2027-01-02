import { careersApi, type FormLabel, type PlayerForm } from "../../../api/careers";
import { ErrorBox, Loading, overs, useLoad } from "../league/shared";

// Player form (policy form-v1). The server judges each of the last five eligible competitive matches against
// the player's role, the match's own scoring rate and the opposition, then eases form back to neutral after a
// break. Floodlight: cobalt for good form, quiet neutrals for poor form (no green, no live red).

const SR = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const signed = (v: number) => (v > 0 ? `+${v.toFixed(1)}` : v < 0 ? `−${Math.abs(v).toFixed(1)}` : "0.0");
export const TREND = { up: "Rising", down: "Falling", flat: "Steady" } as const;
export const FORM_TEXT: Record<FormLabel, string> = { hot: "In form", good: "Good form", neutral: "Neutral", poor: "Poor form", cold: "Out of form" };
export const isGood = (l: FormLabel) => l === "hot" || l === "good";
export const isPoor = (l: FormLabel) => l === "poor" || l === "cold";

const TAG: Record<FormLabel, React.CSSProperties> = {
  hot: { background: "#3D63F5", color: "#fff", border: "1px solid #3D63F5" },
  good: { background: "transparent", color: "#8FB0FF", border: "1px solid #3D63F5" },
  neutral: { background: "transparent", color: "var(--muted)", border: "1px solid var(--line)" },
  poor: { background: "transparent", color: "var(--text)", border: "1px dashed var(--muted)" },
  cold: { background: "var(--line)", color: "var(--text)", border: "1px solid var(--line)" },
};

export function Arrow({ l, size = 10 }: { l: FormLabel; size?: number }) {
  const d = isGood(l) ? "M1 8l4-6 4 6z" : isPoor(l) ? "M1 2l4 6 4-6z" : "M1 5h8";
  return <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden style={{ flex: "none" }}><path d={d} fill={l === "neutral" ? "none" : "currentColor"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

/** Small form label: arrow plus words, so it never relies on colour alone. */
export function FormTag({ l, small }: { l: FormLabel; small?: boolean }) {
  return (
    <span style={{ ...TAG[l], display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 6, padding: small ? "1px 6px" : "3px 8px", fontSize: small ? 11 : 12, fontWeight: 800, whiteSpace: "nowrap", lineHeight: 1.4 }}>
      <Arrow l={l} />{FORM_TEXT[l]}
    </span>
  );
}

/** The squad's form, once, for lists (Squad, Line-up). Fails quietly: form is a hint, never a blocker. */
export function useClubForm() {
  const r = useLoad(() => careersApi.clubForm(), []);
  return new Map((r.data?.items ?? []).map((i) => [i.player_id, i]));
}

/** -10..+10 on a centred bar. */
function Meter({ v, label }: { v: number; label: string }) {
  const pct = Math.min(50, (Math.abs(v) / 10) * 50);
  return (
    <div role="meter" aria-label={label} aria-valuemin={-10} aria-valuemax={10} aria-valuenow={v} aria-valuetext={`${signed(v)} out of 10`}
      style={{ position: "relative", height: 8, borderRadius: 4, background: "var(--line)" }}>
      <div aria-hidden style={{ position: "absolute", top: 0, bottom: 0, borderRadius: 4, left: v >= 0 ? "50%" : `${50 - pct}%`, width: `${pct}%`, background: v >= 0 ? "#3D63F5" : "var(--muted)" }} />
      <div aria-hidden style={{ position: "absolute", top: -3, bottom: -3, left: "calc(50% - 1px)", width: 2, background: "var(--seam)" }} />
    </div>
  );
}

function Part({ name, v, none }: { name: string; v: number | null; none: string }) {
  return (
    <div className="raise" style={{ padding: 10, display: "grid", gap: 6 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 700 }}>{name}</span>
        <span className="serif num" style={{ fontSize: 20, fontWeight: 800, color: v === null ? "var(--muted)" : v > 0 ? "#8FB0FF" : "var(--text)" }}>{v === null ? "–" : signed(v)}</span>
      </div>
      {v === null ? <div style={{ fontSize: 12, color: "var(--muted)" }}>{none}</div> : <Meter v={v} label={`${name} form`} />}
    </div>
  );
}

function Match({ m }: { m: PlayerForm["last5"][number] }) {
  const bat = m.batted ? `${m.runs}${m.out ? "" : "*"} (${m.balls})` : "Did not bat";
  const bowl = m.bowl_balls > 0 ? `${m.wickets}/${m.bowl_runs} (${overs(m.bowl_balls)})` : "Did not bowl";
  return (
    <li style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 8, alignItems: "center", padding: "8px 0", borderTop: "1px dashed var(--line)" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          <span className="num" style={{ color: "var(--muted)", fontWeight: 400 }}>{day(m.played_at)}</span> v {m.opponent} <span style={{ color: m.won ? "#8FB0FF" : "var(--muted)", fontWeight: 800 }}>{m.won ? "W" : "L"}</span><span style={SR}>{m.won ? ", won" : ", lost or tied"}</span>
        </div>
        <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Bat {bat}. Bowl {bowl}.</div>
      </div>
      <div className="serif num" aria-label={`Match form ${m.score === null ? "none" : signed(m.score)}`} style={{ fontSize: 17, fontWeight: 800, minWidth: 44, textAlign: "right", color: (m.score ?? 0) > 0 ? "#8FB0FF" : "var(--text)" }}>{m.score === null ? "–" : signed(m.score)}</div>
    </li>
  );
}

/** Form on the player profile: indicator, batting and bowling form, the reason, and the last five matches. */
export function FormPanel({ playerId }: { playerId: string }) {
  const r = useLoad(() => careersApi.form(playerId), [playerId]);
  const f = r.data;
  if (r.loading && !f) return <Loading what="form" />;
  if (!f) return r.error ? <ErrorBox message={r.error} onRetry={() => void r.reload()} /> : null;
  const enough = f.sample >= f.min_matches;
  return (
    <section aria-labelledby="form-h" className="card" style={{ padding: 14, display: "grid", gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <h2 id="form-h" className="serif" style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Form</h2>
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          <FormTag l={f.label} />
          {enough && <span style={{ fontSize: 12, color: "var(--muted)" }}>{TREND[f.trend]}</span>}
        </div>
      </div>
      {enough ? (
        <>
          <div style={{ display: "grid", gap: 6 }}>
            <div className="row" style={{ justifyContent: "space-between", fontSize: 12, color: "var(--muted)" }}>
              <span>Poor</span><span className="num" style={{ color: "var(--text)", fontWeight: 800 }}>{signed(f.score)}</span><span>Hot</span>
            </div>
            <Meter v={f.score} label="Overall form" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 8 }}>
            <Part name="Batting" v={f.batting} none="Fewer than 2 innings in these matches." />
            <Part name="Bowling" v={f.bowling} none="Fewer than 2 spells of an over or more." />
          </div>
          <div style={{ fontSize: 13 }}>{f.reason}</div>
        </>
      ) : (
        <div style={{ fontSize: 13 }}>
          {f.sample === 0 ? "No competitive matches yet." : `${f.sample} of ${f.min_matches} matches played.`} Form stays neutral until {f.name} has batted or bowled in {f.min_matches} league or playoff matches.
        </div>
      )}
      <div>
        <h3 className="lbl" style={{ margin: 0 }}>Last five matches</h3>
        {f.last5.length === 0
          ? <div style={{ fontSize: 13, color: "var(--muted)", paddingTop: 6 }}>Matches appear here once {f.name} bats or bowls an over in a league or playoff match.</div>
          : <ol aria-label="Last five eligible matches, most recent first" style={{ listStyle: "none", margin: 0, padding: 0 }}>{f.last5.map((m) => <Match key={m.fixture_id} m={m} />)}</ol>}
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)", borderTop: "1px dashed var(--line)", paddingTop: 8 }}>
        Each match is judged against the role, the match&apos;s scoring rate and the opposition&apos;s strength, not raw totals. Form eases back to neutral after a break. Ability still matters most.
      </div>
    </section>
  );
}
