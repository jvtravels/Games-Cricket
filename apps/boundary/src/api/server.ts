import { api, setTokenProvider, type Me } from "./client";
import { clearServerState, errText, qk, queryClient } from "./queries";
import { accessToken, signOut } from "../auth";
import { useSession } from "../session";

setTokenProvider(accessToken);

// Server-owned state lives in the TanStack Query cache (api/queries.ts). These are the account-level steps
// around it: load the account after sign-in, create the club, and forget everything on sign-out.

const fetchNow = <T,>(queryKey: readonly unknown[], queryFn: () => Promise<T>) => queryClient.fetchQuery({ queryKey, queryFn, staleTime: 0 });

/** Account, then purse and roster when there is a club, into the cache. Throws the API error. */
export async function loadAccount(): Promise<Me> {
  const me = await fetchNow(qk.me, api.me);
  if (me.club) await Promise.all([fetchNow(qk.wallet, api.wallet), fetchNow(qk.roster, api.roster)]);
  return me;
}

/** Creates the club and reloads the account. Returns an error message, or null. */
export async function createClub(name: string, city: string): Promise<string | null> {
  try { await api.createClub(name.trim(), city.trim()); await loadAccount(); return null; }
  catch (e) { return errText(e); }
}

/** Sign out and forget this account on the device: cached server state, the offline copy, pending write
 *  intents and the signed-in flags. The next boot then starts at sign-in instead of calling the API without a session. */
export async function signOutAndForget() {
  try { await signOut(); }
  finally { clearServerState(); useSession.getState().clear(); }
}
