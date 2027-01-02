// Overseas rule (server policy overseas-v1): a player whose nationality differs from the club's home country is
// overseas. The server enforces the limits (at most 4 overseas in the XI, 8 in the squad); the app only shows them.
export const OVERSEAS_XI_CAP = 4;
export const OVERSEAS_SQUAD_CAP = 8;

let names: Intl.DisplayNames | null = null;
try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch { names = null; }

/** Country name for an ISO alpha-2 code, or the code itself when the browser can't name it. */
export function countryName(code: string | null | undefined): string {
  if (!code) return "";
  try { return names?.of(code) ?? code; } catch { return code; }
}

/** True only when both the club country and the player's nationality are known and differ. */
export const isOverseas = (nationality: string | null | undefined, country: string | null | undefined) =>
  !!country && !!nationality && nationality !== country;

export const countOverseas = (ids: string[], nat: (id: string) => string | null | undefined, country: string | null | undefined) =>
  ids.filter((id) => isOverseas(nat(id), country)).length;

/** "Australia, overseas" / "India" / "" (no nationality yet). */
export const natText = (nationality: string | null | undefined, country: string | null | undefined) =>
  !nationality ? "" : `${countryName(nationality)}${isOverseas(nationality, country) ? ", overseas" : ""}`;
