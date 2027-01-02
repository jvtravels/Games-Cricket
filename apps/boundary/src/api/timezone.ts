/** Legacy IANA names some browsers still report, mapped to the current names every server image knows. */
const LEGACY: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Dacca": "Asia/Dhaka",
  "Asia/Thimbu": "Asia/Thimphu",
  "Asia/Ujung_Pandang": "Asia/Makassar",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "Pacific/Truk": "Pacific/Chuuk",
};

export function canonicalTimeZone(tz: string | undefined | null): string {
  if (!tz) return "UTC";
  return LEGACY[tz] ?? tz;
}

/** The device's zone, in a form the server accepts. */
export function deviceTimeZone(fallback = "UTC"): string {
  try { return canonicalTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || fallback); } catch { return fallback; }
}
