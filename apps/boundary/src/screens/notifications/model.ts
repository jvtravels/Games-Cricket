// Notifications model: pure helpers shared by the server screen, the offline preview and the tests.
export type Note = { seq: number; kind: string; title: string; body: string; group: "needs_you" | "news"; data: Record<string, unknown>; created_at: string };
export type Prefs = { match_reminder: boolean; match_result: boolean; support_reply: boolean; social: boolean; lineup: boolean };

export const PREF_ROWS: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: "match_reminder", label: "Match reminders", hint: "One reminder about an hour before your fixture. Off by default." },
  { key: "match_result", label: "Match results", hint: "Won, lost or tied, as soon as your fixture finishes." },
  { key: "lineup", label: "Line-up alerts", hint: "When your saved line-up could not be used." },
  { key: "social", label: "Friends and invites", hint: "Friend requests and league invitations." },
  { key: "support_reply", label: "Support replies", hint: "When we close a report you sent." },
];

const ICON: [RegExp, string][] = [
  [/^(bid|auction)\./, "gavel"], [/^trade\./, "swap"], [/^(season|league)\./, "trophy"], [/^match\./, "ball"],
  [/^fixture\./, "clock"], [/^friend\./, "user"], [/^lineup\./, "alert"], [/^support\./, "shield"],
];
export const iconFor = (kind: string) => ICON.find(([re]) => re.test(kind))?.[1] ?? "bell";

/** Where a tap goes. Kinds without a useful page return null, so the row is plain text. */
export function targetFor(n: Pick<Note, "kind" | "data">): { dest: string; label: string } | null {
  const aid = typeof n.data.auction_id === "string" ? n.data.auction_id : null;
  if (/^(bid|auction)\./.test(n.kind)) return aid ? { dest: `bid?l=${aid}`, label: "Open auction" } : { dest: "s11", label: "Open my bids" };
  if (n.kind.startsWith("trade.")) return { dest: "s14", label: "Open transfers" };
  if (n.kind.startsWith("lineup.")) return { dest: "squad", label: "Open squad" };
  if (n.kind.startsWith("friend.")) return { dest: "club", label: "Open club" };
  if (n.kind.startsWith("support.")) return { dest: "s48", label: "Open support" };
  if (/^(season|league|match|fixture)\./.test(n.kind)) return { dest: "leagues", label: "Open leagues" };
  return null;
}

export type Sections = { needs: Note[]; news: Note[]; earlier: Note[] };
/** Unread items sit in Needs you or Club news. Once read, everything moves to Earlier, so a stale action never looks open. */
export function split(items: Note[], lastRead: number): Sections {
  const out: Sections = { needs: [], news: [], earlier: [] };
  for (const n of items) (n.seq <= lastRead ? out.earlier : n.group === "needs_you" ? out.needs : out.news).push(n);
  return out;
}

export type Line = { note: Note; count: number };
/** Collapses runs of the same kind on the same day into one line with a count. Never used for Needs you. */
export function collapse(items: Note[]): Line[] {
  const out: Line[] = [];
  for (const n of items) {
    const last = out[out.length - 1];
    if (last && last.note.kind === n.kind && last.note.title === n.title && last.note.created_at.slice(0, 10) === n.created_at.slice(0, 10)) last.count++;
    else out.push({ note: n, count: 1 });
  }
  return out;
}

export function ago(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function startsIn(iso: unknown, now = Date.now()): string {
  const t = typeof iso === "string" ? Date.parse(iso) : NaN;
  if (Number.isNaN(t) || t <= now) return "";
  const m = Math.round((t - now) / 60000);
  return m < 60 ? `Starts in ${m} min.` : `Starts in ${Math.round(m / 60)} h.`;
}
