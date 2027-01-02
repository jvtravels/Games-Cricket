import { api, type Me } from "./client";
import { saveRead } from "./offline";

// Minimum age 13+ (RELEASE_GATES decision 4). The "I am 13 or older" tick on the start screen is remembered for
// this tab only (sessionStorage, so it survives the Google redirect) and sent to the server once signed in.
// Nothing personal is stored: only that the box was ticked. The same tick accepts the current Terms of Play and Privacy
// Notice (consent-v1), so the server records both together.
const KEY = "boundary.age-confirmed";

const store = (): Storage | undefined => (globalThis as { sessionStorage?: Storage }).sessionStorage;

export function rememberAgeConfirmed() { try { store()?.setItem(KEY, "13"); } catch { /* private mode: sent right after sign-in instead */ } }
export function pendingAgeConfirmation(): boolean { try { return store()?.getItem(KEY) === "13"; } catch { return false; } }
export function forgetAgeConfirmation() { try { store()?.removeItem(KEY); } catch { /* nothing to forget */ } }

/** Record the confirmation now (the age screen's Continue). Throws on failure so the screen can say so. */
export async function confirmAgeNow(me: Me): Promise<Me> {
  await api.confirmAge();
  forgetAgeConfirmation();
  const next = { ...me, age_confirmed: true, legal_accepted: true };
  saveRead("/me", next);
  return next;
}

/** After Me loads: send a tick made on this device for this sign-in. Never throws; a failed send is retried on the
 *  next load and does not block (the tick stays pending). */
export async function settleAge(me: Me): Promise<Me> {
  if (me.age_confirmed === true) { forgetAgeConfirmation(); return me; }
  if (me.age_confirmed !== false || !pendingAgeConfirmation()) return me;
  try { return await confirmAgeNow(me); } catch { return me; }
}

/** Block only on an explicit "not confirmed" from the server with no tick waiting to be sent. No Me (offline) or an
 *  older copy without the field never blocks, so the read-only fallback keeps working. */
export const needsAgeGate = (me: Me | null) => me?.age_confirmed === false && !pendingAgeConfirmation();
