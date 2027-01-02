import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { Portrait } from "../../../ui/game";
import { api } from "../../../api/client";
import { useServer } from "../../../api/server";
import { BackBtn, Btn, Notice } from "../../squad/common";
import { Arrow, FORM_TEXT, isGood, useClubForm } from "../profile/Form";
import type { FormLabel } from "../../../api/careers";
import { errMsg, lineupProblems, surname, useSquadData, Status, type P } from "./shared";
import { countOverseas, countryName, isOverseas, OVERSEAS_SQUAD_CAP, OVERSEAS_XI_CAP } from "../../../ui/overseas";
import { CountryPrompt } from "../CountryPrompt";

const firstName = (n: string) => (n.includes(" ") ? n.split(" ")[0] : "");

const Chip = ({ p, sel, onClick, tag, form, os }: { p: P; sel: boolean; onClick: () => void; tag?: string; form?: FormLabel; os?: boolean }) => (
  <button onClick={onClick} aria-pressed={sel} aria-label={`${tag ?? "Player"}: ${p.name}, ${p.role}, rating ${p.rating}${os ? `, overseas (${countryName(p.nationality)})` : ""}${form && form !== "neutral" ? `, ${FORM_TEXT[form].toLowerCase()}` : ""}${sel ? ", selected" : ""}`}
    style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: 70, padding: "6px 2px 5px", display: "grid", justifyItems: "center", gap: 3, borderRadius: 6, background: "var(--card)", border: sel ? "2px solid var(--pitch-x)" : "1px solid var(--line)" }}>
    <Portrait n={p.name} size={40} round />
    {/* First name too, so players who share a surname can be told apart (and the visible text matches the label). */}
    <span style={{ display: "grid", justifyItems: "center", maxWidth: 66, lineHeight: 1.15 }}>
      {firstName(p.name) && <span style={{ fontSize: 11, color: "var(--muted)", maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{firstName(p.name)} </span>}
      <span style={{ fontSize: 12, fontWeight: 700, maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{surname(p.name)}</span>
    </span>
    <span className="num" style={{ fontSize: 12, color: "var(--muted)", display: "inline-flex", alignItems: "center", gap: 3 }}>
      {p.rating}{os && <span style={{ fontSize: 10, fontWeight: 800, color: "#8FB0FF" }}>OS</span>}{form && form !== "neutral" && <span style={{ color: isGood(form) ? "#8FB0FF" : "var(--text)", display: "inline-flex" }}><Arrow l={form} size={9} /></span>}
    </span>
  </button>
);

export function ServerLineup() {
  const { roster, lineup, ready, loading, error, reload } = useSquadData();
  const clubName = useServer((s) => s.me?.club?.name ?? "");
  const country = useServer((s) => s.me?.club?.country ?? null);
  const os = (p: P) => isOverseas(p.nationality, country);
  const [xi, setXi] = useState<string[]>([]);
  const [bench, setBench] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  // A new saved line-up from the server resets the draft (during render, not in an effect).
  const [synced, setSynced] = useState<typeof lineup>(null);
  if (lineup && lineup !== synced) { setSynced(lineup); setXi(lineup.xi); setBench(lineup.bench); setSel(null); }

  const forms = useClubForm();
  const fl = (id: string) => forms.get(id)?.label;
  const by = new Map((roster?.players ?? []).map((p) => [p.id, p]));
  const get = (ids: string[]) => ids.map((id) => by.get(id)).filter((p): p is P => !!p);
  const rest = (roster?.players ?? []).filter((p) => !xi.includes(p.id) && !bench.includes(p.id));
  const problems = ready ? lineupProblems(by, xi, bench, country) : [];
  const changed = !!lineup && (xi.join() !== lineup.xi.join() || bench.join() !== lineup.bench.join());
  const zone = (id: string) => (xi.includes(id) ? "xi" : bench.includes(id) ? "bench" : "rest");

  const tap = (id: string) => {
    setMsg(null);
    if (!sel || sel === id) return setSel(sel === id ? null : id);
    const a = zone(sel), b = zone(id);
    if (a === b) return setSel(id);
    const swap = (arr: string[], from: string, to: string) => arr.map((x) => (x === from ? to : x));
    const [inner, outer] = a === "xi" ? [sel, id] : b === "xi" ? [id, sel] : [null, null];
    if (inner && outer) {
      // XI player swaps with a bench player (trading places) or a squad player (who takes the XI slot).
      setXi(swap(xi, inner, outer));
      setBench(zone(outer) === "bench" ? swap(bench, outer, inner) : bench);
    } else {
      // bench <-> rest: the rest player becomes a nominee.
      const [bn, rs] = a === "bench" ? [sel, id] : [id, sel];
      setBench(swap(bench, bn, rs));
    }
    setSel(null);
  };

  const save = async () => {
    if (!roster) return;
    setSaving(true); setMsg(null);
    try {
      await api.putLineup(roster.roster_version, xi, bench);
      const e = await useServer.getState().refreshSquad();
      setMsg(e ? { ok: false, t: e } : { ok: true, t: "Line-up saved." });
    } catch (e) { setMsg({ ok: false, t: errMsg(e) }); }
    setSaving(false);
  };

  return (
    <Phone active="" noTabs title="Line-up" sub={clubName}>
      <BackBtn />
      <Status error={error} loading={loading && !ready} what="your line-up" onRetry={reload} />
      {ready && !country && <CountryPrompt />}
      {ready && (
        <>
          {country && (
            <div className="num" role="status" style={{ fontSize: 13, fontWeight: 700 }}>
              Overseas (OS, not from {countryName(country)}): {countOverseas(xi, (id) => by.get(id)?.nationality, country)} of {OVERSEAS_XI_CAP} in the XI, {(roster?.players ?? []).filter(os).length} of {OVERSEAS_SQUAD_CAP} in the squad
            </div>
          )}
          {problems.map((t) => <Notice key={t} icon="lock" tone="warn" title={t} body="Fix this before saving." />)}
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{sel ? "Now tap a player in another group to swap." : "Tap a player, then tap one in another group to swap them."}</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Arrows show form from the last five matches.</div>
          <div className="lbl">Starting XI, {xi.length} of 11</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{get(xi).map((p) => <Chip key={p.id} p={p} sel={sel === p.id} onClick={() => tap(p.id)} tag="XI" form={fl(p.id)} os={os(p)} />)}</div>
          <div className="lbl">Impact bench, {bench.length} of 5</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            {get(bench).map((p) => <Chip key={p.id} p={p} sel={sel === p.id} onClick={() => tap(p.id)} tag="Bench" form={fl(p.id)} os={os(p)} />)}
            {bench.length === 0 && <span style={{ fontSize: 12, color: "var(--muted)" }}>No bench players.</span>}
          </div>
          {rest.length > 0 && (<>
            <div className="lbl">Rest of squad</div>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{rest.map((p) => <Chip key={p.id} p={p} sel={sel === p.id} onClick={() => tap(p.id)} tag="Squad" form={fl(p.id)} os={os(p)} />)}</div>
          </>)}
          <div style={{ fontSize: 12, color: "var(--muted)" }}>The server checks every save.</div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn s" onClick={() => navigate("lineups")} style={{ minHeight: 44, flex: 1 }}>Saved line-ups</button>
            <button type="button" className="btn s" onClick={() => navigate("analysis")} style={{ minHeight: 44, flex: 1 }}>Squad analysis</button>
          </div>
          {msg && <div role={msg.ok ? "status" : "alert"} className="card" style={{ padding: "10px 12px", fontSize: 13, borderColor: msg.ok ? "var(--line)" : "var(--err)" }}>{msg.t}</div>}
          <div style={{ flex: 1 }} />
          <div className="row" style={{ gap: 8 }}>
            <Btn kind="s" flex={1} label="Reload latest" disabled={saving} onClick={() => { setMsg(null); void reload(); }}>Reload latest</Btn>
            <Btn flex={1.3} label="Save line-up" disabled={saving || problems.length > 0 || !changed} onClick={save}>{saving ? "Saving…" : "Save line-up"}</Btn>
          </div>
        </>
      )}
    </Phone>
  );
}
