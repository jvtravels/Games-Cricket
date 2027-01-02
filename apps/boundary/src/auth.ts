import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { sessionLost } from "./api/session";

// Real auth (Supabase) when EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are set.
// Without them the app runs in clearly labelled DEMO mode: no email is sent and the code is fixed.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL, key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const DEMO_AUTH = !(url && key);
export const DEMO_CODE = "123456";
const sb: SupabaseClient | null = DEMO_AUTH ? null : createClient(url!, key!, { auth: { storage: AsyncStorage, persistSession: true, detectSessionInUrl: true } });

export type AuthResult = { ok: true; email: string } | { ok: false; error: string };
export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

export async function sendCode(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (!sb) return { ok: true };
  const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  return error ? { ok: false, error: error.message } : { ok: true };
}
export async function verifyCode(email: string, code: string): Promise<AuthResult> {
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code." };
  if (!sb) return code === DEMO_CODE ? { ok: true, email: email.trim() } : { ok: false, error: "That code is not right. Try again." };
  // A brand-new (still unconfirmed) account gets a "signup" code; a returning one gets an "email" code.
  let { data, error } = await sb.auth.verifyOtp({ email: email.trim(), token: code, type: "email" });
  if (error || !data.user) ({ data, error } = await sb.auth.verifyOtp({ email: email.trim(), token: code, type: "signup" }));
  return error || !data.user ? { ok: false, error: error?.message ?? "That code is not right." } : { ok: true, email: data.user.email ?? email.trim() };
}
// Google is only offered when the project has it switched on, so nobody lands on a raw provider error.
export async function googleEnabled(): Promise<boolean> {
  if (!sb) return true; // demo mode
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } });
    return !!(await r.json())?.external?.google;
  } catch { return false; }
}
export async function googleSignIn(): Promise<AuthResult | { ok: "redirect" }> {
  if (!sb) return { ok: true, email: "demo.google@boundary.test" };
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: typeof window !== "undefined" ? window.location.origin + "/s03" : undefined } });
  return error ? { ok: false, error: error.message } : { ok: "redirect" };
}
// Guest mode: a Supabase anonymous session. The guest can build a club and look around; the API refuses
// anything that spends, trades or touches other clubs until an email is added (same user id, same club).
export async function guestEnabled(): Promise<boolean> {
  if (!sb) return false;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } });
    return !!(await r.json())?.external?.anonymous_users;
  } catch { return false; }
}
export async function guestSignIn(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!sb) return { ok: false, error: "Guest mode needs a live sign-in service." };
  const { error } = await sb.auth.signInAnonymously();
  return error ? { ok: false, error: error.message } : { ok: true };
}
export async function isGuest(): Promise<boolean> {
  if (!sb) return false;
  const { data } = await sb.auth.getSession();
  return data.session?.user?.is_anonymous === true;
}
/** Step 1 of keeping a guest club: attach an email. Supabase sends a code; confirm it with confirmGuestEmail. */
export async function startGuestUpgrade(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!validEmail(email)) return { ok: false, error: "Enter a valid email address." };
  if (!sb) return { ok: false, error: "Not available." };
  const { error } = await sb.auth.updateUser({ email: email.trim() });
  return error ? { ok: false, error: error.message } : { ok: true };
}
export async function confirmGuestEmail(email: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "Enter the 6-digit code." };
  if (!sb) return { ok: false, error: "Not available." };
  const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code, type: "email_change" });
  if (error) return { ok: false, error: error.message };
  await sb.auth.refreshSession(); // the new token no longer carries is_anonymous
  return { ok: true };
}
export async function signOut() { await sb?.auth.signOut(); }

/** True when this device has no sign-in session any more (expired, cleared or signed out elsewhere), though the
 *  app may still hold its local "signed in" flag. Demo and dev-token builds never lose one. */
export async function sessionGone(): Promise<boolean> {
  if (!sb) return false;
  const { data, error } = await sb.auth.getSession();
  return sessionLost({ session: data.session, error });
}
/** Calls back when Supabase drops the session (sign-out, or a refresh token it no longer accepts). */
export function onSessionGone(cb: () => void): () => void {
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") cb(); });
  return () => data.subscription.unsubscribe();
}
// Bearer token for the API. Real sessions come from Supabase. EXPO_PUBLIC_DEV_TOKEN is for a local API only
// (the API rejects it anywhere that validates real JWKS), and is read only in a dev build or the CI e2e build
// (EXPO_PUBLIC_E2E=1), so a release bundle never ships it. scripts/check-dist-secrets.mjs scans dist/ for tokens.
export async function accessToken(): Promise<string | null> {
  if (sb) { const { data } = await sb.auth.getSession(); return data.session?.access_token ?? null; }
  if (__DEV__ || process.env.EXPO_PUBLIC_E2E === "1") return process.env.EXPO_PUBLIC_DEV_TOKEN ?? null;
  return null;
}

// Second sign-in step (authenticator app codes, TOTP) for the staff console. The server requires it (aal2)
// before any staff data; players never see it. No secret or code is stored or logged by the app.
export type StaffSetup = { factorId: string; qr: string; secret: string };
const mfaError = (m?: string) => m && /invalid|expired/i.test(m) ? "That code didn't work. Check the 6 digits in your app and try again." : "Couldn't check the code. Try again.";

/** The verified authenticator to ask a code for, or null when none is set up yet. */
export async function staffFactor(): Promise<string | null> {
  if (!sb) return null;
  const { data } = await sb.auth.mfa.listFactors();
  return data?.totp[0]?.id ?? null;
}

/** Start linking an authenticator app: a QR code to scan and the same key to type in by hand. */
export async function startStaffSetup(): Promise<{ ok: true; setup: StaffSetup } | { ok: false; error: string }> {
  if (!sb) return { ok: false, error: "Sign-in is not configured." };
  // An earlier setup that was never finished would block a new one; remove it first.
  const { data: list } = await sb.auth.mfa.listFactors();
  for (const f of list?.all ?? []) if (f.factor_type === "totp" && f.status === "unverified") await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Boundary staff" });
  if (error || !data) return { ok: false, error: "Couldn't start the setup. Try again." };
  return { ok: true, setup: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
}

/** Check a 6-digit code. On success the session is upgraded to the second step (aal2). */
export async function confirmStaffCode(factorId: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!sb) return { ok: false, error: "Sign-in is not configured." };
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  return error ? { ok: false, error: mfaError(error.message) } : { ok: true };
}
