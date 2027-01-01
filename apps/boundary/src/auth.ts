import type { SupabaseClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Real auth (Supabase) when EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set.
// Without them the app runs in clearly labelled DEMO mode: no email is sent and the code is fixed.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL, key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const DEMO_AUTH = !(url && key);
export const DEMO_CODE = "123456";
// The Supabase client is loaded in its own chunk so it is not part of the first page load. It still starts at boot
// (this module is imported by the app shell), so an OAuth redirect back to the app is picked up from the URL.
const sbReady: Promise<SupabaseClient> | null = DEMO_AUTH ? null
  : import("@supabase/supabase-js").then(({ createClient }) => createClient(url!, key!, { auth: { storage: AsyncStorage, persistSession: true, detectSessionInUrl: true } }));
const client = async () => (sbReady ? await sbReady : null);

export type AuthResult = { ok: true; email: string } | { ok: false; error: string };
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

export async function sendCode(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const sb = await client();
  if (!sb) return { ok: true };
  const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  return error ? { ok: false, error: error.message } : { ok: true };
}
export async function verifyCode(email: string, code: string): Promise<AuthResult> {
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code." };
  const sb = await client();
  if (!sb) return code === DEMO_CODE ? { ok: true, email: email.trim() } : { ok: false, error: "That code is not right. Try again." };
  // A brand-new (still unconfirmed) account gets a "signup" code; a returning one gets an "email" code.
  let { data, error } = await sb.auth.verifyOtp({ email: email.trim(), token: code, type: "email" });
  if (error || !data.user) ({ data, error } = await sb.auth.verifyOtp({ email: email.trim(), token: code, type: "signup" }));
  return error || !data.user ? { ok: false, error: error?.message ?? "That code is not right." } : { ok: true, email: data.user.email ?? email.trim() };
}
// Google is only offered when the project has it switched on, so nobody lands on a raw provider error.
export async function googleEnabled(): Promise<boolean> {
  if (DEMO_AUTH) return true; // demo mode
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } });
    return !!(await r.json())?.external?.google;
  } catch { return false; }
}
export async function googleSignIn(): Promise<AuthResult | { ok: "redirect" }> {
  const sb = await client();
  if (!sb) return { ok: true, email: "demo.google@boundary.test" };
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: typeof window !== "undefined" ? window.location.origin + "/s03" : undefined } });
  return error ? { ok: false, error: error.message } : { ok: "redirect" };
}
export async function signOut() { await (await client())?.auth.signOut(); }

// Bearer token for the API. Real sessions come from Supabase. EXPO_PUBLIC_DEV_TOKEN is for a local API only
// (the API rejects it anywhere that validates real JWKS), and is read only in a dev build or the CI e2e build
// (EXPO_PUBLIC_E2E=1), so a release bundle never ships it. scripts/check-dist-secrets.mjs scans dist/ for tokens.
export async function accessToken(): Promise<string | null> {
  const sb = await client();
  if (sb) { const { data } = await sb.auth.getSession(); return data.session?.access_token ?? null; }
  if (__DEV__ || process.env.EXPO_PUBLIC_E2E === "1") return process.env.EXPO_PUBLIC_DEV_TOKEN ?? null;
  return null;
}
