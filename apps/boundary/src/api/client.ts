import { z } from "zod";

// Typed client for the Boundary API (backend/app/contracts/v1.py). The server is the only source of
// competitive truth: balances, rosters, auctions and matches are read from it, never computed here.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const API_ENABLED = API_URL.length > 0;

let tokenProvider: () => Promise<string | null> = async () => null;
export const setTokenProvider = (f: () => Promise<string | null>) => { tokenProvider = f; };

export class ApiError extends Error {
  constructor(public status: number, public reason: string, message: string, public correlationId?: string) { super(message); }
}

const idem = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/-/g, "");

async function call<T>(schema: z.ZodType<T>, method: string, path: string, body?: unknown, idempotent = false): Promise<T> {
  if (!API_ENABLED) throw new ApiError(0, "not_configured", "The service is not configured.");
  const token = await tokenProvider();
  if (!token) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (idempotent) headers["Idempotency-Key"] = idem();
  let res: Response;
  try { res = await fetch(`${API_URL}/v1${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new ApiError(0, "network", "Can't reach the server. Check your connection and try again."); }
  const cid = res.headers.get("x-correlation-id") ?? undefined;
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (json ?? {}) as { reason?: string; message?: string };
    throw new ApiError(res.status, e.reason ?? "error", e.message ?? "Something went wrong. Try again.", cid);
  }
  return schema.parse(json);
}

const Club = z.object({ id: z.string(), name: z.string(), city: z.string(), version: z.number() });
export const Me = z.object({ account_id: z.string(), status: z.string(), club: Club.nullable() });
export const Wallet = z.object({ purse_available: z.number(), purse_reserved: z.number(), coins_available: z.number(), coins_reserved: z.number(), server_time: z.string() });
const Player = z.object({
  id: z.string(), name: z.string(), role: z.string(), age: z.number(), rating: z.number(), potential: z.number(),
  batting: z.number(), bowling: z.number(), fielding: z.number(), pace_handling: z.number(), spin_handling: z.number(),
  power: z.number(), accuracy: z.number(), composure: z.number(), tradable: z.boolean(),
});
export const Roster = z.object({ roster_version: z.number(), players: z.array(Player) });
export const Lineup = z.object({ roster_version: z.number(), xi: z.array(z.string()), bench: z.array(z.string()) });

export type Me = z.infer<typeof Me>;
export type Wallet = z.infer<typeof Wallet>;
export type Roster = z.infer<typeof Roster>;
export type Lineup = z.infer<typeof Lineup>;

export const api = {
  me: () => call(Me, "GET", "/me"),
  createClub: (name: string, city: string) => call(Club, "POST", "/clubs", { name, city }, true),
  wallet: () => call(Wallet, "GET", "/wallet"),
  roster: () => call(Roster, "GET", "/club/roster"),
  lineup: () => call(Lineup, "GET", "/club/lineup"),
  putLineup: (expected_roster_version: number, xi: string[], bench: string[]) => call(Lineup, "PUT", "/club/lineup", { expected_roster_version, xi, bench }, true),
};
