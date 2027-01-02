import { expect, test } from "@playwright/test";
import { sessionLost, walletDisplay } from "../src/api/session";

// The app kept showing club screens after the sign-in session was gone (local "signed in" flag still set),
// with a header reading "Your club, ₹0, 0 coins". These rules decide when to send the player back to sign-in
// and what the header shows before the wallet is known.

test("no stored session and no error means the player is signed out", () => {
  expect(sessionLost({ session: null, error: null })).toBe(true);
});

test("a stored session means signed in", () => {
  expect(sessionLost({ session: { access_token: "x" }, error: null })).toBe(false);
});

test("a failed refresh (offline) is not a sign-out, so the offline read-only copy stays usable", () => {
  expect(sessionLost({ session: null, error: { message: "Failed to fetch" } })).toBe(false);
});

test("the header never shows a zero balance it has not loaded", () => {
  const fmt = (n: number) => `₹${n} L`;
  expect(walletDisplay(null, fmt)).toEqual({ purse: "—", coins: "—" });
  expect(walletDisplay({ purse_available: 0, coins_available: 0 }, fmt)).toEqual({ purse: "₹0 L", coins: "0" });
  expect(walletDisplay({ purse_available: 1250, coins_available: 40 }, fmt)).toEqual({ purse: "₹1250 L", coins: "40" });
});
