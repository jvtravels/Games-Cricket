// One place for the input rules the screens share. Each check returns a plain-language problem, or
// null when the value is fine. These are convenience checks only: the server re-checks every value.

const TEXT = /^[A-Za-z0-9 '&.\-]+$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INVITE = /^[A-Za-z0-9_-]{20,64}$/;

export const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

export function checkEmail(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null; // empty is "not yet", not "wrong"
  if (s.length > 254 || !EMAIL.test(s)) return "Enter a full email address, like name@example.com.";
  return null;
}

/** Club, league and friend names: letters, numbers, spaces and . ' & - only. */
export function checkName(raw: string, min = 2, max = 32): string | null {
  const s = tidy(raw);
  if (!s) return null;
  if (s.length < min) return `Use at least ${min} characters.`;
  if (s.length > max) return `Use ${max} characters or fewer.`;
  if (!TEXT.test(s)) return "Use letters, numbers, spaces and . ' & - only.";
  if ((s.match(/[A-Za-z]/g)?.length ?? 0) < 2) return "Include at least two letters.";
  return null;
}

/** An invite code is pasted, so tolerate stray spaces and a pasted link, then check its shape. */
export function cleanInvite(raw: string): string {
  const s = raw.trim();
  const m = /[?&/]code=([^&\s]+)/.exec(s) ?? /\/invite\/([^/?\s]+)/.exec(s);
  return (m ? decodeURIComponent(m[1]) : s).replace(/\s+/g, "");
}
export function checkInvite(raw: string): string | null {
  const s = cleanInvite(raw);
  if (!s) return null;
  if (!INVITE.test(s)) return "That doesn't look like an invite code. Copy the whole code from the invite.";
  return null;
}

/** Whole-number money in lakh. Returns the problem, or null when the number is inside [min, max]. */
export function checkLakh(n: number, min: number, max: number, what = "Amount"): string | null {
  if (!Number.isFinite(n) || n < min) return `${what} must be at least ${min} lakh.`;
  if (n > max) return `${what} can't be more than ${max} lakh.`;
  return null;
}

export const digits = (s: string, maxLen = 6) => s.replace(/\D/g, "").slice(0, maxLen);

/** "6 days 23 hours", "2 hours 5 min", "4 min", "under a minute". Never raw minutes past an hour. */
export function plainDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400), h = Math.floor((total % 86400) / 3600), m = Math.floor((total % 3600) / 60);
  const u = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (d > 0) return h > 0 ? `${u(d, "day")} ${u(h, "hour")}` : u(d, "day");
  if (h > 0) return m > 0 ? `${u(h, "hour")} ${m} min` : u(h, "hour");
  if (m > 0) return `${m} min`;
  return "under a minute";
}
