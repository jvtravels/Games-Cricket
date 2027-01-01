// Test doubles for the browser globals the API client uses. Node has fetch and Response but no localStorage.
export class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  keys() { return [...this.m.keys()]; }
}

export function installStorage(): MemoryStorage {
  const s = new MemoryStorage();
  (globalThis as { localStorage?: Storage }).localStorage = s;
  return s;
}

export type Seen = { method: string; url: string; headers: Record<string, string>; body: unknown };

/** Replaces global fetch with a scripted one. Each step either returns [status, json] or throws (network error). */
export function scriptFetch(steps: (readonly [number, unknown] | "network")[]): Seen[] {
  const seen: Seen[] = [];
  let i = 0;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push({ method: init.method ?? "GET", url, headers: { ...(init.headers as Record<string, string>) }, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const step = steps[Math.min(i++, steps.length - 1)];
    if (step === "network") throw new TypeError("Failed to fetch");
    const [status, json] = step;
    return new Response(json === undefined ? null : JSON.stringify(json), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return seen;
}
