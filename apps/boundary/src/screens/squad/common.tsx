import type { Lineup, Player } from "../../game/types";
import { lineupIssues, type LineupIssue } from "../../store";

export { Arrow, BackBtn, Btn, Notice, OvrBadge, SegC } from "../../ui/parts";

export const surname = (n: string) => n.split(" ").slice(1).join(" ") || n;

export const ISSUE_TEXT: Record<LineupIssue, [string, string]> = {
  keeper: ["Needs a wicketkeeper", "The XI needs one keeper and at least 5 bowlers."],
  bowlers: ["Needs at least 5 bowlers", "The XI needs one keeper and at least 5 bowlers."],
  captain: ["Needs a captain", "Choose a captain from your XI."],
  size: ["XI must have 11 players", "Pick exactly 11 players for the starting XI."],
};

export function issueNotices(squad: Player[], l: Lineup) {
  const issues = lineupIssues(squad, l);
  const xi = l.xi.map((id) => squad.find((p) => p.id === id)).filter(Boolean) as Player[];
  const bowlers = xi.filter((p) => p.bowl >= 50).length;
  return issues.map((i) => {
    const [title, base] = ISSUE_TEXT[i];
    const extra = i === "bowlers" ? ` Bowlers: ${bowlers} ready.` : i === "keeper" ? " Keeper: none yet." : i === "size" ? ` XI has ${xi.length}.` : "";
    return { i, title, body: base + extra };
  });
}

export const sameLineup = (a: Lineup, b: Lineup) => a.captain === b.captain && a.xi.join() === b.xi.join() && a.bench.join() === b.bench.join();
