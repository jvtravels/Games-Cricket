import { useState } from "react";
import { api, type ConditionsRules, type Pitch } from "../../../api/client";
import { navigate } from "../../../nav";
import { Btn, useLoad } from "./shared";

export const PITCH_NAME: Record<Pitch, string> = { balanced: "Balanced pitch", pace: "Pace-friendly pitch", spin: "Spin-friendly pitch" };
export const pitchName = (p: string | null | undefined) => (p && p in PITCH_NAME ? PITCH_NAME[p as Pitch] : "Pitch not set");

/** Original top-down pitch strip (no photos, no real grounds). Floodlight colours only: hero blue, cobalt, text white. */
export function PitchArt({ pitch }: { pitch: Pitch | null }) {
  const label = pitch ? `Illustration of a ${PITCH_NAME[pitch].toLowerCase()}` : "Illustration of a pitch, not yet published";
  return (
    <svg viewBox="0 0 320 96" width="100%" role="img" aria-label={label} style={{ display: "block", borderRadius: 6, background: "var(--hero)" }}>
      <rect x="28" y="30" width="264" height="36" rx="3" fill="var(--hero-hi)" stroke="var(--hero-mid)" />
      {/* creases and stumps at both ends */}
      {[52, 268].map((x) => (
        <g key={x} stroke="var(--ink)" strokeWidth="1.5" opacity=".85">
          <line x1={x} y1="24" x2={x} y2="72" />
          <line x1={x === 52 ? 40 : 280} y1="30" x2={x === 52 ? 40 : 280} y2="66" opacity=".5" />
          {[44, 48, 52].map((y) => <circle key={y} cx={x === 52 ? 40 : 280} cy={y} r="1.6" fill="var(--ink)" stroke="none" />)}
        </g>
      ))}
      {pitch === "pace" && (
        <g stroke="var(--pitch-t)" strokeWidth="2" strokeLinecap="round">
          <line x1="70" y1="40" x2="190" y2="40" opacity=".55" />
          <line x1="80" y1="48" x2="220" y2="48" />
          <line x1="70" y1="56" x2="190" y2="56" opacity=".55" />
          <ellipse cx="226" cy="48" rx="7" ry="4" fill="none" />
        </g>
      )}
      {pitch === "spin" && (
        <g fill="none" stroke="var(--pitch-t)" strokeWidth="2" strokeLinecap="round">
          <path d="M70 56 C 130 56, 190 54, 222 42" />
          <path d="M70 44 C 130 44, 180 46, 214 58" opacity=".55" />
          {[[232, 40], [238, 46], [231, 52], [240, 56], [246, 44], [236, 60]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="var(--pitch-t)" stroke="none" />)}
        </g>
      )}
      {pitch === "balanced" && (
        <g stroke="var(--pitch-t)" strokeWidth="1.5" opacity=".7">
          {[84, 116, 148, 180, 212, 244].map((x) => <line key={x} x1={x} y1="42" x2={x} y2="54" />)}
        </g>
      )}
      {!pitch && <text x="160" y="53" textAnchor="middle" fill="var(--hero-t)" fontSize="12" fontWeight="700">?</text>}
    </svg>
  );
}

/** Pre-match pitch report. Both managers read the same published pitch and the same rules. */
export function PitchReport({ pitch, status }: { pitch: Pitch | null; status: string }) {
  const rq = useLoad(() => api.conditions(), []);
  const rules: ConditionsRules | null = rq.data ?? null;
  const [tossOpen, setTossOpen] = useState(false);
  const rule = pitch ? rules?.pitches.find((p) => p.key === pitch) : undefined;
  const pending = !pitch
    ? rules?.assigned_before_kickoff ? "The pitch is published here before kick-off. Both managers see it at the same time."
      : "The pitch is revealed at the toss, to both managers at the same time."
    : null;
  return (
    <section className="raise" aria-label="Pitch report" style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="lbl">Pitch report</div>
      <PitchArt pitch={pitch} />
      <div>
        <h2 className="serif" style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{pitch ? pitchName(pitch) : "Pitch to be confirmed"}</h2>
        {rule && <div style={{ fontSize: 14, marginTop: 2 }}>{rule.summary}</div>}
        {pending && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{pending}</div>}
      </div>
      {rule && (
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: 13 }}>
          {rule.effects.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      {rules && <div style={{ fontSize: 12, color: "var(--muted)" }}>{rules.surface_note}{pitch && rules.assigned_before_kickoff ? ` ${rules.assignment_note}` : ""}</div>}
      {pitch && status === "scheduled" && (
        <Btn kind="s" label={`Recommended XI for a ${pitchName(pitch).toLowerCase()}`} onClick={() => navigate(`analysis?variant=${pitch}`)}>Recommended XI for this pitch</Btn>
      )}
      <div className="div" />
      <button type="button" aria-expanded={tossOpen} onClick={() => setTossOpen((v) => !v)}
        style={{ background: "transparent", border: "none", padding: 0, font: "inherit", cursor: "pointer", minHeight: 40, display: "flex", alignItems: "center", justifyContent: "space-between", fontWeight: 700, fontSize: 14, color: "var(--pitch-t)" }}>
        How the toss works<span aria-hidden>{tossOpen ? "−" : "+"}</span>
      </button>
      {tossOpen && rules && (
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: 13 }}>
          {rules.toss.map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}
      {tossOpen && !rules && rq.error && <div style={{ fontSize: 13, color: "var(--muted)" }}>The rules could not load. Try again when you are online.</div>}
    </section>
  );
}
