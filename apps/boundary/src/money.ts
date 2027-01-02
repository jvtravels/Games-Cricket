/**
 * Money and numbers for a global game (region-v1).
 *
 * The purse is one integer unit for every player: 1 unit = 1 lakh = 100,000 (ADR 0003). The player's currency only
 * changes how that number LOOKS, never the amount, and there are no exchange rates, so two rivals bidding on one
 * player always compare the same value:
 *   4000 units -> India "₹40 Cr", UK "£400M", US "$400M", Pakistan "Rs 40 Cr".
 * Lakh/crore wording is kept for the currencies whose players use it (INR, PKR, BDT, NPR); everyone else sees
 * thousands (K) and millions (M). Amounts are typed in lakh there and in millions (one decimal) elsewhere.
 */
import { COUNTRY_CURRENCY } from "./data/countries";

const LAKH_SYSTEM = new Set(["INR", "PKR", "BDT", "NPR"]);

// Time zones of the main cricket countries: a better guess than the browser language (en-US is common everywhere).
const ZONE_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Colombo": "LK",
  "Asia/Kathmandu": "NP", "Asia/Katmandu": "NP", "Asia/Kabul": "AF", "Asia/Dubai": "AE", "Asia/Muscat": "OM",
  "Asia/Singapore": "SG", "Asia/Kuala_Lumpur": "MY", "Asia/Hong_Kong": "HK", "Asia/Qatar": "QA", "Asia/Riyadh": "SA",
  "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Amsterdam": "NL", "Africa/Johannesburg": "ZA",
  "Africa/Harare": "ZW", "Africa/Windhoek": "NA", "Africa/Nairobi": "KE", "Africa/Kampala": "UG",
  "Pacific/Auckland": "NZ", "Pacific/Port_Moresby": "PG", "America/Jamaica": "JM", "America/Port_of_Spain": "TT",
  "America/Barbados": "BB", "America/Guyana": "GY", "America/Antigua": "AG", "America/St_Lucia": "LC",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/New_York": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Los_Angeles": "US",
};

/** Best guess at the player's country from this device, or null. Only a starting suggestion; the player picks. */
export function deviceCountry(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && ZONE_COUNTRY[zone]) return ZONE_COUNTRY[zone];
    if (zone?.startsWith("Australia/")) return "AU";
  } catch { /* fall through to the language */ }
  try {
    const tags = typeof navigator !== "undefined" ? [...(navigator.languages ?? []), navigator.language] : [];
    for (const t of tags) {
      const region = t ? new Intl.Locale(t).maximize().region : undefined;
      if (region && COUNTRY_CURRENCY[region]) return region;
    }
  } catch { /* no usable language */ }
  return null;
}

export const currencyOf = (country: string | null | undefined): string =>
  (country && COUNTRY_CURRENCY[country]) || "USD";

// The signed-in player's saved choice; set by the server store whenever /me loads or changes (api/server.ts).
let saved: { country?: string | null; currency?: string | null } | null = null;
export function setSavedRegion(me: { country?: string | null; currency?: string | null } | null): void { saved = me; }

/** The currency this player sees: their saved choice, else their country's, else the device's guess. */
export function activeCurrency(me: { country?: string | null; currency?: string | null } | null = saved): string {
  return me?.currency || currencyOf(me?.country || deviceCountry());
}

const symbols = new Map<string, string>();
export function currencySymbol(currency: string): string {
  let s = symbols.get(currency);
  if (s === undefined) {
    try {
      s = new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
        .formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;
    } catch { s = currency; }
    symbols.set(currency, s);
  }
  return s;
}

/** "Indian Rupee", "British Pound" in the device's language; the code if the browser has no name for it. */
export function currencyName(currency: string): string {
  try { return new Intl.DisplayNames(undefined, { type: "currency" }).of(currency) ?? currency; } catch { return currency; }
}

export function countryName(country: string): string {
  try { return new Intl.DisplayNames(undefined, { type: "region" }).of(country) ?? country; } catch { return country; }
}

export const usesLakh = (currency: string) => LAKH_SYSTEM.has(currency);

/** Counts in the device's own style: 100,000 / 1,00,000 / 100.000. */
export const formatNumber = (n: number): string => n.toLocaleString();

const prefix = (sym: string) => (/[A-Za-z]$/.test(sym) ? `${sym} ` : sym);

/** A purse amount (integer lakh units) in the player's currency. Exact: never rounds an amount away. */
export function formatMoney(units: number, currency: string = activeCurrency()): string {
  const sign = units < 0 ? "-" : "";
  const a = Math.abs(units);
  const sym = prefix(currencySymbol(currency));
  if (usesLakh(currency)) {
    if (a >= 100) {
      const cr = a / 100;
      return `${sign}${sym}${cr.toLocaleString("en-IN", { minimumFractionDigits: a % 100 ? 2 : 0, maximumFractionDigits: 2 })} Cr`;
    }
    return `${sign}${sym}${a} L`;
  }
  if (a < 10) return `${sign}${sym}${(a * 100).toLocaleString()}K`;
  return `${sign}${sym}${(a / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })}M`;
}

/** How a money field is typed: whole lakh, or millions with one decimal. */
export function moneyUnit(currency: string = activeCurrency()) {
  const lakhs = usesLakh(currency);
  return {
    short: lakhs ? "L" : "M",
    name: lakhs ? "lakh" : "million",
    symbol: currencySymbol(currency),
    inputMode: (lakhs ? "numeric" : "decimal") as "numeric" | "decimal",
    /** Keeps only what the field accepts. */
    clean: (s: string) => {
      if (lakhs) return s.replace(/[^0-9]/g, "");
      const t = s.replace(/,/g, ".").replace(/[^0-9.]/g, "");
      const [whole, ...rest] = t.split(".");
      return rest.length ? `${whole}.${rest.join("").slice(0, 1)}` : whole;
    },
    /** Field text -> integer units (NaN when empty or not a number). */
    parse: (s: string) => {
      if (!s) return NaN;
      const v = Number(s);
      return Number.isFinite(v) ? Math.round(lakhs ? Math.floor(v) : v * 10) : NaN;
    },
    /** Integer units -> field text. */
    text: (units: number) => (lakhs ? String(units) : String(units / 10)),
  };
}

/** The problem with an amount (integer units), or null when it is inside [min, max]. */
export function checkMoney(n: number, min: number, max: number, what = "Amount", currency: string = activeCurrency()): string | null {
  if (!Number.isFinite(n) || n < min) return `${what} must be at least ${formatMoney(min, currency)}.`;
  if (n > max) return `${what} can't be more than ${formatMoney(max, currency)}.`;
  return null;
}
