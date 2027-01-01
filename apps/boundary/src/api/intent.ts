// One idempotency key per user intent. A retry of the same write (same method, path and body) sends the
// same Idempotency-Key only while the previous attempt got no definite answer (network error, timeout,
// 5xx or 429): if it did reach the server, the server replays its stored result instead of acting twice.
// A new key is minted after a success, after a definite 4xx rejection (the server stores that rejection as
// the receipt, so reusing the key would only replay it), when the body changes (the server binds a key to
// the canonical request hash), and on sign-out. Only the latest body per method and path is remembered, so
// changing the body and changing it back is a new intent. In memory only: a reload starts fresh, which is
// safe because a new key can only cause a second, fully validated attempt.
const pending = new Map<string, { body: string; key: string }>();

const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/-/g, "");

/** JSON with object keys sorted at every level, so `{a,b}` and `{b,a}` are the same intent. Arrays keep their order. */
export function canonical(v: unknown): string {
  if (v === undefined) return "";
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : canonical(x))).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}

const slot = (method: string, path: string) => `${method} ${path}`;

export function intentKey(method: string, path: string, body: unknown): string {
  const k = slot(method, path);
  const b = canonical(body);
  const hit = pending.get(k);
  if (hit && hit.body === b) return hit.key;
  const key = newKey();
  pending.set(k, { body: b, key });
  return key;
}
/** No definite answer (network, timeout, 5xx, 429): keep the key for a retry. Anything else ends the intent. */
export const retryable = (status: number | null) => status === null || status === 429 || status >= 500;
/** Call with the response status (null when no response arrived). Ends the intent unless the status is retryable. */
export function settleIntent(method: string, path: string, body: unknown, status: number | null) {
  const k = slot(method, path);
  if (!retryable(status) && pending.get(k)?.body === canonical(body)) pending.delete(k);
}
export const forgetIntents = () => { pending.clear(); };
