import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { ApiError } from "../../../api/client";
import { useServer } from "../../../api/server";
import { squadExtraApi, type SkillChange, type TrainOut } from "../../../api/squadExtra";
import { BackLink, Btn, Empty, ErrorBox, Loading, errText, useLoad } from "../league/shared";
import { KV, State } from "../market/shared";
import { PlayerPicker, skillName, useRosterPlayer } from "./shared";

const REASONS: Record<string, string> = {
  ALREADY_TRAINED: "This player has already trained this week.",
  NO_UPGRADE_POSSIBLE: "This skill cannot improve right now.",
  FEATURE_DISABLED: "Training is switched off at the moment.",
  NOT_FOUND: "That player is no longer in your squad.",
  RATE_LIMITED: "Too many requests. Wait a moment and try again.",
  STALE_VERSION: "The player changed. Refresh and try again.",
};
const trainMsg = (e: unknown) => (e instanceof ApiError ? (REASONS[e.reason] ?? errText(e)) : errText(e));
const day = (epoch: number) => new Date(epoch * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const at = (epoch: number) => new Date(epoch * 1000).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function ServerTraining() {
  const { p, players, pick, error: rosterErr, loading: rosterLoading, reload: reloadRoster } = useRosterPlayer();
  const id = p?.id ?? null;
  const tr = useLoad(() => (id ? squadExtraApi.training(id) : Promise.resolve(null)), [id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<TrainOut | null>(null);
  const train = async (skill: string) => {
    if (!id || busy) return;
    setBusy(skill); setErr(null); setDone(null);
    try {
      setDone(await squadExtraApi.train(id, skill));
      await Promise.all([tr.reload(), useServer.getState().refreshSquad(), useServer.getState().load()]);
      reloadRoster();
    } catch (e) { setErr(trainMsg(e)); await tr.reload(); } finally { setBusy(null); }
  };
  const s = tr.data;
  const locked = !!s?.trained_this_week;
  return (
    <Phone active="Squad" title="Training" sub={p?.name}>
      <BackLink label="Back to profile" onClick={() => navigate("s16")} />
      {rosterLoading && !p && <Loading what="your squad" />}
      {rosterErr && <ErrorBox message={rosterErr} onRetry={reloadRoster} />}
      {!rosterLoading && !rosterErr && players.length === 0 && <Empty title="No players yet" text="Sign players before you train them." />}
      {p && (
        <>
          <PlayerPicker players={players} current={p.id} onPick={pick} />
          <div className="card" style={{ padding: "6px 14px" }}>
            <KV k="Rating now" v={p.rating} />
            <KV k="Potential" v={p.potential} />
            {s && <KV k="Growth this cycle" v={`${s.growth_this_cycle} of ${s.growth_cap}`} />}
            {s && <KV k="XP per session" v={s.xp_per_session} />}
          </div>
          {tr.loading && !s && <Loading what="training" />}
          {tr.error && <ErrorBox message={tr.error} onRetry={tr.reload} />}
          {err && <State tone="err" icon="lock" label="Not trained" title={err} />}
          {done && (
            <State tone="ok" icon="user" label="Trained" title={done.upgraded ? `${skillName(done.skill)} up from ${done.skill_before} to ${done.skill_after}` : `${skillName(done.skill)} gained ${done.xp_gained} XP`}>
              XP {done.xp} of {done.xp_next_threshold}. Rating is now {done.rating}.
            </State>
          )}
          {s && (
            <>
              <div style={{ fontSize: 14, color: "var(--muted)" }}>
                Training is free. Each player can train one skill per week. {locked ? `${p.name} can train again from ${at(s.next_eligible_epoch)}.` : "Pick a skill to train."}
              </div>
              {s.recommendation ? (
                <div className="raise" style={{ padding: 12, display: "grid", gap: 4 }} aria-label={`Suggested training: ${skillName(s.recommendation.skill)}. ${s.recommendation.reasons.join(" ")}`}>
                  <span style={{ fontSize: 12, color: "var(--pitch-t)", fontWeight: 700 }}>Suggested this week</span>
                  <b>Train {skillName(s.recommendation.skill)}</b>
                  <span style={{ fontSize: 14, color: "var(--muted)" }}>{s.recommendation.reasons.join(" ")}</span>
                </div>
              ) : s.recommendation_note && !locked ? (
                <div style={{ fontSize: 14, color: "var(--muted)" }}>{s.recommendation_note}</div>
              ) : null}
              <div style={{ display: "grid", gap: 8 }} role="list" aria-label="Skills">
                {s.skills.map((k) => {
                  const pct = k.xp_threshold > 0 ? Math.min(100, Math.round((k.xp / k.xp_threshold) * 100)) : 0;
                  const off = locked || k.at_potential || busy !== null;
                  return (
                    <div key={k.skill} role="listitem" className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
                      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                        <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                          <b>{skillName(k.skill)}</b>
                          {s.recommendation?.skill === k.skill && <span className="chip" style={{ height: 22, fontSize: 12, color: "var(--pitch-t)" }}>Suggested</span>}
                        </span>
                        <span className="num" style={{ fontWeight: 800 }}>{k.value}</span>
                      </div>
                      <div role="progressbar" aria-label={`${skillName(k.skill)} XP`} aria-valuemin={0} aria-valuemax={k.xp_threshold} aria-valuenow={k.xp} style={{ height: 6, borderRadius: 3, background: "var(--chip2)", overflow: "hidden" }}>
                        <div style={{ width: `${pct}%`, height: "100%", background: "var(--pitch)" }} />
                      </div>
                      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                        <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{k.at_potential ? "At potential" : `XP ${k.xp} of ${k.xp_threshold}${k.next_session_upgrade ? " · next session: +1" : ""}`}</span>
                        <button type="button" className="btn s" style={{ minHeight: 48 }} disabled={off} aria-label={`Train ${skillName(k.skill)}`} onClick={() => void train(k.skill)}>
                          {busy === k.skill ? "Training…" : "Train"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <SkillHistory items={s.history} />
            </>
          )}
        </>
      )}
    </Phone>
  );
}

function SkillHistory({ items }: { items: SkillChange[] }) {
  return (
    <section aria-label="Skill history" style={{ display: "grid", gap: 6 }}>
      <h2 style={{ fontSize: 16, margin: "8px 0 0" }}>Skill history</h2>
      {items.length === 0 ? (
        <div style={{ fontSize: 14, color: "var(--muted)" }}>No skill changes yet. Training sessions and age changes show here.</div>
      ) : (
        <ul className="card" style={{ listStyle: "none", margin: 0, padding: "2px 14px" }}>
          {items.map((h, i) => {
            const what = h.source === "training" ? (h.after > h.before ? "Training" : `Training, +${h.xp_gained ?? 0} XP`) : "Age";
            return (
              <li key={`${h.at}-${h.skill}-${i}`} className="row" style={{ justifyContent: "space-between", gap: 8, minHeight: 44, borderTop: i ? "1px dashed var(--line)" : "none" }}
                aria-label={`${day(h.at)}: ${skillName(h.skill)} ${h.before === h.after ? `stayed at ${h.after}` : `${h.before} to ${h.after}`}, ${what}`}>
                <span><b>{skillName(h.skill)}</b> <span className="num">{h.before === h.after ? h.after : `${h.before} → ${h.after}`}</span></span>
                <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{what}, {day(h.at)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
