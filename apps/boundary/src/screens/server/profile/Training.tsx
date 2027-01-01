import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { ApiError } from "../../../api/client";
import { qk, reloadClub, reloadSquad, useApiQuery } from "../../../api/queries";
import { squadExtraApi, type TrainOut } from "../../../api/squadExtra";
import { BackLink, Btn, Empty, ErrorBox, Loading, errText } from "../league/shared";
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
const at = (epoch: number) => new Date(epoch * 1000).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function ServerTraining() {
  const { p, players, pick, error: rosterErr, loading: rosterLoading, reload: reloadRoster } = useRosterPlayer();
  const id = p?.id ?? null;
  const tr = useApiQuery(qk.training(id), () => (id ? squadExtraApi.training(id) : Promise.resolve(null)));
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<TrainOut | null>(null);
  const train = async (skill: string) => {
    if (!id || busy) return;
    setBusy(skill); setErr(null); setDone(null);
    try {
      setDone(await squadExtraApi.train(id, skill));
      await Promise.all([tr.reload(), reloadSquad(), reloadClub()]);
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
              <div style={{ display: "grid", gap: 8 }} role="list" aria-label="Skills">
                {s.skills.map((k) => {
                  const pct = k.xp_threshold > 0 ? Math.min(100, Math.round((k.xp / k.xp_threshold) * 100)) : 0;
                  const off = locked || k.at_potential || busy !== null;
                  return (
                    <div key={k.skill} role="listitem" className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
                      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                        <b>{skillName(k.skill)}</b>
                        <span className="num" style={{ fontWeight: 800 }}>{k.value}</span>
                      </div>
                      <div role="progressbar" aria-label={`${skillName(k.skill)} XP`} aria-valuemin={0} aria-valuemax={k.xp_threshold} aria-valuenow={k.xp} style={{ height: 6, borderRadius: 3, background: "var(--chip2)", overflow: "hidden" }}>
                        <div style={{ width: `${pct}%`, height: "100%", background: "var(--pitch)" }} />
                      </div>
                      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                        <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{k.at_potential ? "At potential" : `XP ${k.xp} of ${k.xp_threshold}`}</span>
                        <button type="button" className="btn s" style={{ minHeight: 48 }} disabled={off} aria-label={`Train ${skillName(k.skill)}`} onClick={() => void train(k.skill)}>
                          {busy === k.skill ? "Training…" : "Train"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </Phone>
  );
}
