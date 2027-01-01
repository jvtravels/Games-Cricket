import type { SpecCode } from "../../api/client";

// Player specialisations (spec section 7). The server derives them from the player's skills and bowling type
// with the same rule the v7 match engine uses; the screen only names them. Labels mirror
// backend/app/domains/players/specialisations.py LABELS.
export const SPEC_LABEL: Record<SpecCode, string> = {
  opener: "Opening batter", powerplay_aggressor: "Powerplay aggressor", anchor: "Anchor",
  middle_order: "Middle-order batter", spin_specialist: "Plays spin well", pace_specialist: "Plays pace well",
  finisher: "Finisher", keeper_batter: "Wicketkeeper-batter",
  new_ball: "New-ball bowler", swing: "Swing bowler", strike: "Strike bowler", fast: "Fast bowler",
  controller: "Middle-overs controller", attacking_spinner: "Attacking spinner", economical: "Economical bowler",
  death: "Death-overs specialist",
  batting_all_rounder: "Batting all-rounder", bowling_all_rounder: "Bowling all-rounder",
  pace_bowling_all_rounder: "Pace-bowling all-rounder", spin_bowling_all_rounder: "Spin-bowling all-rounder",
};

const BOWLING: ReadonlySet<SpecCode> = new Set<SpecCode>(["new_ball", "swing", "strike", "fast", "controller", "attacking_spinner", "economical", "death"]);

/** The strongest bowling (or batting) specialisation as ", death-overs specialist" for option text; "" if none. */
export function bestSpec(codes: readonly SpecCode[], bowling: boolean): string {
  const c = codes.find((x) => BOWLING.has(x) === bowling && !x.endsWith("all_rounder"));
  return c ? `, ${SPEC_LABEL[c].toLowerCase()}` : "";
}

/** "Finisher, plays spin well" for row text and screen-reader labels; "" when there are none. */
export function specText(codes: readonly SpecCode[]): string {
  return codes.map((c, i) => (i === 0 ? SPEC_LABEL[c] : SPEC_LABEL[c].toLowerCase())).join(", ");
}

/** Compact chips for rows and cards: a labelled list, so screen readers announce each specialisation. */
export function SpecChips({ codes, max = 3 }: { codes: readonly SpecCode[]; max?: number }) {
  if (codes.length === 0) return null;
  const shown = codes.slice(0, max);
  const more = codes.length - shown.length;
  const chip = { cursor: "default", height: "auto", minHeight: 24, padding: "2px 10px" } as const;
  return (
    <ul aria-label="Specialisations" style={{ display: "flex", flexWrap: "wrap", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
      {shown.map((c) => <li key={c} className="chip" style={{ ...chip, color: "#8FB0FF" }}>{SPEC_LABEL[c]}</li>)}
      {more > 0 && <li className="chip gate" style={chip} aria-label={`and ${more} more`}>+{more}</li>}
    </ul>
  );
}

type SpecRow = { code: SpecCode; label: string; effect: string };

/** The profile's "Best used as" card: each specialisation with what it does in a match, plus an honest note
 * saying whether matches use them yet. Shown only where the skill sheet is visible (rows is null otherwise). */
export function SpecSection({ rows, note }: { rows: readonly SpecRow[] | null; note: string }) {
  if (rows == null) return null;
  return (
    <section className="card" aria-label="Specialisations" style={{ padding: "10px 14px", display: "grid", gap: 8 }}>
      <div className="lbl">Best used as</div>
      {rows.length === 0
        ? <div style={{ fontSize: 14 }}>No clear specialisation. An all-purpose player: the rating shows the level.</div>
        : rows.map((s) => (
          <div key={s.code} style={{ display: "grid", gap: 2 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#8FB0FF" }}>{s.label}</span>
            <span style={{ fontSize: 13 }}>{s.effect}</span>
          </div>
        ))}
      <div style={{ fontSize: 12, color: "var(--muted)", borderTop: "1px dashed var(--line)", paddingTop: 6 }}>{note}</div>
    </section>
  );
}
