import type { ReactNode } from "react";
import type { Club, Fixture, Innings, Match } from "../../game/types";
import { oversText } from "../../game/engine";

export const USER_ID = "marlow";
export const MAX_ROUND = 10;

export const clubName = (clubs: Club[], id: string) => clubs.find((c) => c.id === id)?.name ?? id;
export const userFixture = (fixtures: Fixture[], round: number) => fixtures.find((f) => f.round === round && (f.home === USER_ID || f.away === USER_ID));
export const ord = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
export const score = (r: number, w: number) => `${r}/${w}`;
export const sideName = (m: Match, side: "user" | "opp") => (side === "user" ? "Marlow XI" : m.oppName);
export const inningsLine = (i: Innings) => `${score(i.runs, i.wkts)} (${oversText(i.balls)})`;
export const ordinalOver = (balls: number) => Math.floor(balls / 6) + 1;

// Innings break acknowledgement, per match id (module level: survives navigating between live and s35).
const acked = new Set<string>();
export const ackBreak = (id: string) => { acked.add(id); };
export const breakAcked = (id: string) => acked.has(id);

export const Btn = ({ kind = "p", label, onClick, children, disabled, grow }: { kind?: "p" | "s" | "g"; label: string; onClick: () => void; children: ReactNode; disabled?: boolean; grow?: boolean }) => (
  <button type="button" className={`btn ${kind}`} aria-label={label} onClick={onClick} disabled={disabled} style={{ flex: grow ? 1 : undefined, opacity: disabled ? 0.5 : 1 }}>{children}</button>
);

export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="card" style={{ padding: 16, display: "grid", gap: 10, borderStyle: "dashed" }}>
    <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{title}</div>
    <div style={{ fontSize: 13, color: "var(--muted)" }}>{text}</div>
    {children}
  </div>
);

export const LINEUP_TEXT: Record<string, string> = {
  size: "Your XI needs exactly 11 players.",
  keeper: "Your XI needs a wicketkeeper.",
  bowlers: "Your XI needs at least 5 bowlers.",
  captain: "Your captain must be in the XI.",
};
