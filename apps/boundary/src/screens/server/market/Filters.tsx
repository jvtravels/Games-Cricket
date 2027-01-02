import { useState, type ReactNode } from "react";
import type { BowlStyle, MarketCriteria } from "../../../api/client";
import { ErrText } from "../../../ui/kit";
import { formatMoney, moneyUnit } from "../../../money";

type Sort = NonNullable<MarketCriteria["sort"]>;
type Status = NonNullable<MarketCriteria["status"]>;
type Source = NonNullable<MarketCriteria["source"]>;

export const ROLES = ["Opener", "Anchor", "Middle order", "Finisher", "Wicketkeeper", "All-rounder", "Fast bowler", "Spinner"];
export const SORTS: [Sort, string][] = [
  ["ending", "Ending soonest"], ["price_asc", "Lowest price"], ["rating_desc", "Highest rating"], ["potential_desc", "Highest potential"],
  ["age_asc", "Youngest"], ["fit", "Best fit for my squad"], ["recent", "Newest listings"],
];
export const STATUSES: [Status, string][] = [["all", "All live"], ["ending_soon", "Ending within an hour"], ["watched", "Watching"], ["leading", "I'm leading"]];
const SOURCES: [Source, string][] = [["all", "All sellers"], ["peer", "Other managers"], ["system", "New talent"]];
const AGES: [string, number | undefined, number | undefined][] = [["Any age", undefined, undefined], ["Young, 23 or under", undefined, 23], ["Prime, 24 to 31", 24, 31], ["Veteran, 32 or over", 32, undefined]];
const SKILLS: [keyof MarketCriteria, string][] = [
  ["batting_min", "Batting"], ["bowling_min", "Bowling"], ["fielding_min", "Fielding"], ["power_min", "Power"], ["accuracy_min", "Accuracy"],
  ["composure_min", "Composure"], ["pace_handling_min", "Against pace"], ["spin_handling_min", "Against spin"],
];
export const BOWL_LABEL: Record<BowlStyle, string> = {
  right_arm_fast: "Right-arm fast", left_arm_fast: "Left-arm fast", right_arm_medium: "Right-arm medium", off_spin: "Off-spin",
  leg_spin: "Leg-spin", left_arm_orthodox: "Left-arm orthodox", left_arm_wrist: "Left-arm wrist spin",
};
const PACE: BowlStyle[] = ["right_arm_fast", "left_arm_fast", "right_arm_medium"];
const SPIN: BowlStyle[] = ["off_spin", "leg_spin", "left_arm_orthodox", "left_arm_wrist"];
const HANDS: [NonNullable<MarketCriteria["bat_hand"]> | undefined, string][] = [[undefined, "Any hand"], ["right", "Right-handed"], ["left", "Left-handed"]];
/** "Left-handed bat, leg-spin" for a listing; batters and keepers have no bowling type. */
export const styleText = (p: { bat_hand: "left" | "right"; bowl_style: BowlStyle | null }) =>
  `${p.bat_hand === "left" ? "Left" : "Right"}-handed bat${p.bowl_style ? `, ${BOWL_LABEL[p.bowl_style].toLowerCase()}` : ""}`;
const bowlText = (s: NonNullable<MarketCriteria["bowl_style"]>) => s === "pace" ? "any pace bowling" : s === "spin" ? "any spin bowling" : BOWL_LABEL[s].toLowerCase();
const RANGES: [keyof MarketCriteria, keyof MarketCriteria, string, number, number][] = [
  ["rating_min", "rating_max", "Rating", 0, 99], ["potential_min", "potential_max", "Potential", 0, 99], ["price_min", "price_max", "Price", 0, 20000],
];

/** Drop empty and default values so the URL, saved searches and the "active filters" count stay honest. */
export function clean(c: MarketCriteria): MarketCriteria {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    if ((k === "status" || k === "source") && v === "all") continue;
    if (k === "sort" && v === "ending") continue;
    out[k] = v;
  }
  return out as MarketCriteria;
}
/** Filters hidden behind the Filters button (status and sort have their own controls). */
export const countActive = (c: MarketCriteria) => Object.keys(clean(c)).filter((k) => k !== "status" && k !== "sort").length;

export function describe(c: MarketCriteria): string {
  const p: string[] = [];
  if (c.role) p.push(c.role);
  const age = AGES.find(([, lo, hi]) => (lo ?? null) === (c.age_min ?? null) && (hi ?? null) === (c.age_max ?? null));
  if (c.age_min != null || c.age_max != null) p.push(age ? age[0].toLowerCase() : `age ${c.age_min ?? 15} to ${c.age_max ?? 50}`);
  for (const [lo, hi, label] of RANGES) {
    const a = c[lo] as number | undefined, b = c[hi] as number | undefined;
    const show = (v: number | undefined) => (v == null ? "any" : lo === "price_min" ? formatMoney(v) : String(v));
    if (a != null || b != null) p.push(`${label.split(",")[0].toLowerCase()} ${show(a)} to ${show(b)}`);
  }
  if (c.bat_hand) p.push(`${c.bat_hand}-handed batting`);
  if (c.bowl_style) p.push(bowlText(c.bowl_style));
  for (const [k, label] of SKILLS) if (c[k] != null) p.push(`${label.toLowerCase()} ${c[k] as number}+`);
  if (c.source && c.source !== "all") p.push(c.source === "system" ? "new talent only" : "other managers only");
  if (c.fit) p.push("fits my squad");
  return p.length ? `Showing: ${p.join(", ")}.` : "";
}

const fieldStyle = { width: "100%", boxSizing: "border-box" as const, minHeight: 44, background: "var(--paper)", color: "var(--ink)", border: "1px solid var(--line)", borderRadius: 6, padding: "0 10px", font: "inherit", fontSize: 15, fontVariantNumeric: "tabular-nums" as const };
const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6 }}><legend className="lbl" style={{ padding: 0, marginBottom: 6 }}>{label}</legend>{children}</fieldset>
);
const Pick = ({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) => (
  <button type="button" className={on ? "btn p" : "btn s"} aria-pressed={on} style={{ minHeight: 44, padding: "0 12px", fontSize: 13 }} onClick={onClick}>{children}</button>
);

// The filter panel edits a draft; nothing is searched until "Show results", so typing a range never fires half-finished searches.
export function Filters({ id, value, onApply, onClose }: { id: string; value: MarketCriteria; onApply: (c: MarketCriteria) => void; onClose: () => void }) {
  const [d, setD] = useState<MarketCriteria>(value);
  const [skills, setSkills] = useState(SKILLS.some(([k]) => value[k] != null));
  const set = (patch: Partial<MarketCriteria>) => setD((x) => ({ ...x, ...patch }));
  // Prices are typed in the player's money (whole lakh, or millions with one decimal), so they keep their own text.
  const u = moneyUnit();
  const [priceText, setPriceText] = useState<Record<string, string>>({});
  const money = (k: keyof MarketCriteria, lo: number, hi: number) => ({
    inputMode: u.inputMode, value: priceText[k] ?? (d[k] == null ? "" : u.text(d[k] as number)),
    onChange: (e: { target: { value: string } }) => {
      const t = u.clean(e.target.value);
      setPriceText((x) => ({ ...x, [k]: t }));
      set({ [k]: t === "" ? undefined : Math.min(hi, Math.max(lo, u.parse(t) || 0)) } as Partial<MarketCriteria>);
    },
  });
  const num = (k: keyof MarketCriteria, lo: number, hi: number) => ({
    inputMode: "numeric" as const, value: d[k] == null ? "" : String(d[k]),
    onChange: (e: { target: { value: string } }) => { const t = e.target.value.replace(/[^0-9]/g, ""); set({ [k]: t === "" ? undefined : Math.min(hi, Math.max(lo, Number(t))) } as Partial<MarketCriteria>); },
  });
  const bad = RANGES.filter(([lo, hi]) => d[lo] != null && d[hi] != null && (d[lo] as number) > (d[hi] as number)).map(([, , l]) => l.split(",")[0]);
  const ageKey = AGES.findIndex(([, lo, hi]) => (lo ?? null) === (d.age_min ?? null) && (hi ?? null) === (d.age_max ?? null));

  return (
    <section id={id} aria-label="Filters" className="raise" style={{ padding: 14, display: "grid", gap: 14 }}>
      <Group label="Role">
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <Pick on={!d.role} onClick={() => set({ role: undefined })}>Any role</Pick>
          {ROLES.map((r) => <Pick key={r} on={d.role === r} onClick={() => set({ role: r })}>{r}</Pick>)}
        </div>
      </Group>
      <Group label="Age">
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {AGES.map(([l, lo, hi], i) => <Pick key={l} on={ageKey === i} onClick={() => set({ age_min: lo, age_max: hi })}>{l}</Pick>)}
        </div>
      </Group>
      <Group label="Batting hand">
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {HANDS.map(([v, l]) => <Pick key={l} on={d.bat_hand === v} onClick={() => set({ bat_hand: v })}>{l}</Pick>)}
        </div>
      </Group>
      <Group label="Bowling type">
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <Pick on={!d.bowl_style} onClick={() => set({ bowl_style: undefined })}>Any type</Pick>
          <Pick on={d.bowl_style === "pace"} onClick={() => set({ bowl_style: "pace" })}>Any pace</Pick>
          {PACE.map((s) => <Pick key={s} on={d.bowl_style === s} onClick={() => set({ bowl_style: s })}>{BOWL_LABEL[s]}</Pick>)}
        </div>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <Pick on={d.bowl_style === "spin"} onClick={() => set({ bowl_style: "spin" })}>Any spin</Pick>
          {SPIN.map((s) => <Pick key={s} on={d.bowl_style === s} onClick={() => set({ bowl_style: s })}>{BOWL_LABEL[s]}</Pick>)}
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Specialist batters and keepers have no bowling type, so a bowling filter leaves them out.</div>
      </Group>
      {RANGES.map(([lo, hi, label, min, max]) => (
        <Group key={label} label={lo === "price_min" ? `${label}, ${u.symbol} ${u.name}` : label}>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ flex: 1 }}><span className="lbl" style={{ display: "block", marginBottom: 4 }}>From</span><input aria-label={`${label.split(",")[0]}, lowest`} placeholder={lo === "price_min" ? u.text(min) : String(min)} style={fieldStyle} {...(lo === "price_min" ? money(lo, min, max) : num(lo, min, max))} /></label>
            <label style={{ flex: 1 }}><span className="lbl" style={{ display: "block", marginBottom: 4 }}>To</span><input aria-label={`${label.split(",")[0]}, highest`} placeholder={lo === "price_min" ? u.text(max) : String(max)} style={fieldStyle} {...(lo === "price_min" ? money(hi, min, max) : num(hi, min, max))} /></label>
          </div>
        </Group>
      ))}
      <Group label="Seller">
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {SOURCES.map(([v, l]) => <Pick key={v} on={(d.source ?? "all") === v} onClick={() => set({ source: v })}>{l}</Pick>)}
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>New talent are fresh players the game lists. Other managers are selling players they own.</div>
      </Group>
      <label className="row" style={{ gap: 10, minHeight: 44, cursor: "pointer" }}>
        <input type="checkbox" checked={!!d.fit} onChange={(e) => set({ fit: e.target.checked })} style={{ width: 22, height: 22, accentColor: "var(--pitch)" }} />
        <span><b>Fits my squad</b><span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>Only roles your squad is short of, counting players you&apos;re winning.</span></span>
      </label>
      <div>
        <button type="button" className="btn g" aria-expanded={skills} style={{ minHeight: 44, padding: 0 }} onClick={() => setSkills((x) => !x)}>{skills ? "Hide skill minimums" : "Skill minimums"}</button>
        {skills && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 8, marginTop: 8 }}>
            {SKILLS.map(([k, l]) => <label key={k}><span className="lbl" style={{ display: "block", marginBottom: 4 }}>{l}, at least</span><input aria-label={`${l}, at least`} placeholder="0" style={fieldStyle} {...num(k, 0, 99)} /></label>)}
          </div>
        )}
      </div>
      {bad.length > 0 && <ErrText size={13}>{bad.join(" and ")}: &ldquo;From&rdquo; is higher than &ldquo;To&rdquo;.</ErrText>}
      <div className="div" />
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn p" style={{ flex: 1, minHeight: 48 }} disabled={bad.length > 0} onClick={() => onApply(clean(d))}>Show results</button>
        <button type="button" className="btn s" style={{ minHeight: 48 }} onClick={() => setD({})}>Reset</button>
        <button type="button" className="btn g" style={{ minHeight: 48 }} onClick={onClose}>Close</button>
      </div>
    </section>
  );
}
