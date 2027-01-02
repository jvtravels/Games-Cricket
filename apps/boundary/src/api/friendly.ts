/** Plain wording for errors a person should not see raw: auth, overload, server faults, internal codes. */
export function friendlyMessage(status: number, message: string | undefined): string {
  const m = (message ?? "").trim();
  if (status === 401) return "Your session has ended. Sign in again to continue.";
  if (status === 429) return "Too many requests. Wait a moment and try again.";
  if (status >= 500) return "The server had a problem. Try again in a moment.";
  if (!m || /^[a-z0-9_]+$/.test(m)) return "That didn't work. Try again.";
  // security.py answers this for suspended (moderation) and closed accounts alike.
  if (status === 403 && /^account is not active/i.test(m)) return "This account can't be used right now. It has been suspended for breaking Boundary's community rules, or it is being closed.";
  if (/^temporarily busy/i.test(m)) return "The server is busy. Try again in a moment.";
  return m;
}
