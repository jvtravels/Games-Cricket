// The match engine stores only the margin ("3 wickets", "12 runs"); say who won.
export function resultLine(text: string | null | undefined, winnerName: string | null | undefined): string | null {
  if (!text) return null;
  const m = /^(\d+) (run|wicket)s?$/.exec(text.trim());
  if (!m || !winnerName) return text;
  const n = Number(m[1]);
  return `${winnerName} won by ${n} ${m[2]}${n === 1 ? "" : "s"}`;
}
