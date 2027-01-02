// Pure rules for the sign-in state shown to the player (no Supabase or React imports, so they are unit tested).

/** True only when the device has no sign-in session at all. A refresh that failed because the network is down
 *  returns an error, not a sign-out, so the offline read-only copy keeps working. */
export function sessionLost(r: { session: unknown; error: unknown }): boolean {
  return !r.session && !r.error;
}

/** Header money: a dash until the wallet has loaded, never a made-up zero. */
export function walletDisplay(
  wallet: { purse_available: number; coins_available: number } | null,
  formatPurse: (n: number) => string,
): { purse: string; coins: string } {
  if (!wallet) return { purse: "—", coins: "—" };
  return { purse: formatPurse(wallet.purse_available), coins: String(wallet.coins_available) };
}
