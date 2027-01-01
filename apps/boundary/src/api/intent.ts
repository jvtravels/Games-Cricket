// One idempotency key per user intent. A manual retry of the same write (same method, path and body)
// sends the same Idempotency-Key, so if the first attempt reached the server but its answer was lost, the
// server replays the stored receipt instead of acting twice. A changed body is a new intent with a new key
// (the server binds a key to the canonical request hash). The key is forgotten once the server accepts
// the write, and on sign-out. In memory only: a reload starts fresh, which is safe because receipts are
// stored server-side under the old key and a new key can only cause a second, fully validated attempt.
const pending = new Map<string, string>();

const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/-/g, "");

/** JSON with object keys sorted at every level, so `{a,b}` and `{b,a}` are the same intent. Arrays keep their order. */
export function canonical(v: unknown): string {
  if (v === undefined) return "";
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : canonical(x))).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
}

const id = (method: string, path: string, body: unknown) => `${method} ${path} ${canonical(body)}`;

export function intentKey(method: string, path: string, body: unknown): string {
  const k = id(method, path, body);
  let key = pending.get(k);
  if (!key) { key = newKey(); pending.set(k, key); }
  return key;
}
export const settleIntent = (method: string, path: string, body: unknown) => { pending.delete(id(method, path, body)); };
export const forgetIntents = () => { pending.clear(); };
