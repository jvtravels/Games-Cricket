import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Phone } from "../../../ui/kit";
import { api } from "../../../api/client";
import { useServer } from "../../../api/server";
import { squadApi, type Analysis, type Cover, type Variant, type Weakness } from "../../../api/squad";
import { navigate } from "../../../nav";
import { useFetched } from "../market/shared";
import { BackBtn, Btn, SegC } from "../../squad/common";
import { errMsg, Status } from "./shared";
import { FormTag } from "../profile/Form";
import type { FormPick } from "../../../api/squad";

const VARIANTS = [{ v: "balanced", l: "Balanced" }, { v: "spin", l: "Spin" }, { v: "pace", l: "Pace" }] as const;
const SEV: Record<Weakness["severity"], { label: string; color: string }> = {
  high: { label: "Fix soon", color: "var(--err)" },
  medium: { label: "Worth a look", color: "var(--seam)" },
  low: { label: "Note", color: "#8FB0FF" },
};
const COVER: Record<Cover["cover"], string> = { same_role: "Same role", same_kind: "Similar player", none: "No cover" };
const GROUPS: { k: keyof Analysis["groups"]; l: string }[] = [{ k: "batting", l: "Batters" }, { k: "keeping", l: "Keepers" }, { k: "all_rounder", l: "All-rounders" }, { k: "bowling", l: "Bowlers" }];

const Section = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <section className="raise" aria-label={title} style={{ padding: 12, display: "grid", gap: 8 }}>
    <div><h2 className="serif" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{title}</h2>{sub && <div style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div>}</div>
    {children}
  </section>
);

const Stat = ({ l, v }: { l: string; v: number | null }) => (
  <div><div className="lbl">{l}</div><div className="num serif" style={{ fontSize: 22, fontWeight: 800 }}>{v ?? "—"}</div></div>
);

const FormList = ({ title, items }: { title: string; items: FormPick[] }) => (
  <div>
    <h3 className="lbl" style={{ margin: 0 }}>{title}</h3>
    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((p) => (
        <li key={p.id} style={{ padding: "7px 0", borderTop: "1px dashed var(--line)", display: "grid", gap: 3 }}>
          <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{p.name}</span>
            <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}, {p.rating}</span>
            <FormTag l={p.label} small />
          </div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.why}</div>
        </li>
      ))}
    </ul>
  </div>
);

export function ServerAnalysis() {
  // The fixture lobby's pitch report links here with ?variant=<pitch> so the recommendation matches the published pitch.
  const { variant: asked } = useLocalSearchParams<{ variant?: string }>();
  const [variant, setVariant] = useState<Variant>(asked === "spin" || asked === "pace" ? asked : "balanced");
  const r = useFetched(() => squadApi.analysis(variant), [variant]);
  const version = useServer((s) => s.roster?.roster_version);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const a = r.data;
  const rec = a?.recommended ?? null;
  const changes = rec ? rec.changes.added.length : 0;

  const useRec = async () => {
    if (!rec) return;
    setBusy(true); setMsg(null);
    try {
      if (version === undefined) await useServer.getState().refreshSquad();
      const v = version ?? useServer.getState().roster?.roster_version;
      if (v === undefined) { setMsg({ ok: false, t: "Couldn't load your squad. Try again." }); setBusy(false); return; }
      await api.putLineup(v, rec.xi.map((p) => p.id), rec.bench.map((p) => p.id));
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Recommended XI is now your line-up." });
      await r.reload();
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setBusy(false);
  };

  return (
    <Phone active="" noTabs title="Squad analysis" sub="Balance, strength and cover">
      <BackBtn />
      <Status error={a ? null : r.error} loading={r.loading && !a} what="squad analysis" onRetry={() => void r.reload()} />
      {a && (<>
        <Section title="Squad size" sub={`Between ${a.capacity.min} and ${a.capacity.max} players`}>
          <div role="meter" aria-label="Squad size" aria-valuemin={0} aria-valuemax={a.capacity.max} aria-valuenow={a.capacity.count} aria-valuetext={`${a.capacity.count} of ${a.capacity.max} players`}
            style={{ position: "relative", height: 10, borderRadius: 5, background: "var(--line)" }}>
            <div style={{ position: "absolute", inset: 0, width: `${(a.capacity.count / a.capacity.max) * 100}%`, borderRadius: 5, background: "#3D63F5" }} />
            <div aria-hidden style={{ position: "absolute", top: -3, bottom: -3, left: `${(a.capacity.min / a.capacity.max) * 100}%`, width: 2, background: "var(--seam)" }} />
          </div>
          <div className="num" style={{ fontSize: 14 }}><b>{a.capacity.count}</b> players. {a.capacity.can_sell ? "You can sell or release." : "At the minimum: you can't sell or release."} {a.capacity.can_buy ? "Room to sign more." : "Full: sell before you bid."}</div>
        </Section>

        <Section title="Balance" sub="Whole squad, and how many play in your XI">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 8 }}>
            {GROUPS.map((g) => <Stat key={g.k} l={g.l} v={a.groups[g.k]} />)}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <caption style={{ textAlign: "left", fontSize: 12, color: "var(--muted)", paddingBottom: 4 }}>Players by role</caption>
            <thead><tr style={{ color: "var(--muted)", fontSize: 12 }}><th scope="col" style={{ textAlign: "left", fontWeight: 600 }}>Role</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>Squad</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>In XI</th><th scope="col" style={{ textAlign: "right", fontWeight: 600 }}>Usual</th></tr></thead>
            <tbody>
              {a.roles.map((x) => (
                <tr key={x.role} style={{ borderTop: "1px dashed var(--line)" }}>
                  <th scope="row" style={{ textAlign: "left", fontWeight: 600, padding: "6px 0" }}>{x.role}</th>
                  <td className="num" style={{ textAlign: "right" }}>{x.count}</td>
                  <td className="num" style={{ textAlign: "right" }}>{x.in_xi}</td>
                  <td className="num" style={{ textAlign: "right", color: "var(--muted)" }}>{x.typical_in_xi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section title="Strength" sub="Average ratings. Batting uses your top 7, bowling your best 5 options in the XI.">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
            <Stat l="Squad" v={a.strength.squad_rating} /><Stat l="XI" v={a.strength.xi_rating} /><Stat l="Fielding" v={a.strength.fielding} />
            <Stat l="Batting" v={a.strength.batting} /><Stat l="Bowling" v={a.strength.bowling} />
          </div>
        </Section>

        <Section title="Weaknesses" sub={a.weaknesses.length ? `${a.weaknesses.length} found` : undefined}>
          {a.weaknesses.length === 0 && <div style={{ fontSize: 13 }}>No weak spots found in your squad&apos;s shape.</div>}
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {a.weaknesses.map((w, i) => (
              <li key={`${w.code}-${i}`} style={{ display: "flex", gap: 10, borderTop: i ? "1px dashed var(--line)" : "none", paddingTop: i ? 8 : 0 }}>
                <span aria-hidden style={{ width: 4, borderRadius: 2, alignSelf: "stretch", background: SEV[w.severity].color }} />
                <div><div className="lbl" style={{ color: SEV[w.severity].color }}>{SEV[w.severity].label}</div><div style={{ fontSize: 13 }}>{w.message}</div></div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Bench cover" sub="Who replaces each starter, and the rating change (minus means the cover is weaker)">
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {a.bench.map((b, i) => (
              <li key={b.starter.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "7px 0", borderTop: i ? "1px dashed var(--line)" : "none", fontSize: 13 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700 }}>{b.starter.name} <span className="num" style={{ color: "var(--muted)", fontWeight: 400 }}>{b.starter.rating}</span></div>
                  <div style={{ color: "var(--muted)", fontSize: 12 }}>{b.replacement ? `${b.replacement.name}, ${b.replacement.role} (${b.replacement.rating})` : "Nobody can cover this role"}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="lbl" style={{ color: b.cover === "none" ? "var(--err)" : b.cover === "same_kind" ? "var(--seam)" : "var(--muted)" }}>{COVER[b.cover]}</div>
                  {b.drop !== null && <div className="num" style={{ fontSize: 12 }}>{b.drop > 0 ? `−${b.drop}` : b.drop < 0 ? `+${-b.drop}` : "Even"}</div>}
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Form" sub={a.form.note}>
          <div className="num" style={{ fontSize: 13 }}><b>{a.form.in_form_picked}</b> of your XI {a.form.in_form_picked === 1 ? "is" : "are"} in good form.</div>
          {a.form.in_form_unpicked.length === 0 && a.form.out_of_form_picked.length === 0 && (
            <div style={{ fontSize: 13, color: "var(--muted)" }}>No form changes to suggest. Players need 3 league or playoff matches before form moves away from neutral.</div>
          )}
          {a.form.in_form_unpicked.length > 0 && <FormList title="In form, not in your XI" items={a.form.in_form_unpicked} />}
          {a.form.out_of_form_picked.length > 0 && <FormList title="Out of form in your XI" items={a.form.out_of_form_picked} />}
        </Section>

        <Section title="Recommended XI" sub={a.note}>
          <SegC label="Recommendation" items={VARIANTS} value={variant} onChange={(v) => { setVariant(v); setMsg(null); }} />
          {!rec && <div style={{ fontSize: 13 }}>Sign at least {a.capacity.min} players to get a recommendation.</div>}
          {rec && (<>
            <div role="status" style={{ fontSize: 13, fontWeight: 700 }}>{changes === 0 ? "This is your current XI." : `${changes} change${changes === 1 ? "" : "s"} from your current XI.`}</div>
            <ol style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 4 }}>
              {rec.xi.map((p) => {
                const isNew = rec.changes.added.includes(p.id);
                return (
                  <li key={p.id} style={{ fontSize: 13 }}>
                    <span style={{ fontWeight: 700 }}>{p.name}</span> <span className="num" style={{ color: "var(--muted)" }}>{p.rating}</span>
                    {isNew && <>{" "}<span aria-hidden style={{ marginLeft: 6, fontSize: 11, fontWeight: 800, color: "#8FB0FF" }}>IN</span><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>, new in XI</span></>}
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.why}</div>
                  </li>
                );
              })}
            </ol>
            {rec.changes.removed.length > 0 && a.bench && (
              <div style={{ fontSize: 12, color: "var(--muted)" }}>Out: {rec.changes.removed.map((id) => a.bench.find((b) => b.starter.id === id)?.starter.name ?? "a player").join(", ")}</div>
            )}
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Impact nominees: {rec.bench.map((p) => p.name).join(", ")}</div>
            {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
            <div className="row" style={{ gap: 8 }}>
              <Btn kind="s" flex={1} label="Edit line-up" onClick={() => navigate("s18")}>Edit line-up</Btn>
              <Btn flex={1.3} label="Use this XI" disabled={busy || changes === 0} onClick={useRec}>{busy ? "Saving…" : "Use this XI"}</Btn>
            </div>
          </>)}
        </Section>
        <Btn kind="s" label="Saved line-ups" onClick={() => navigate("lineups")}>Saved line-ups</Btn>
      </>)}
    </Phone>
  );
}
