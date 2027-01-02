import type { CSSProperties } from "react";
import { COUNTRY_CURRENCY, CURRENCIES } from "../data/countries";
import { countryName, currencyName, currencySymbol } from "../money";

// Cricket nations first so most players find theirs without scrolling; every other country follows by name.
const CRICKET = ["AU", "BD", "GB", "IN", "IE", "AF", "NZ", "PK", "ZA", "LK", "JM", "TT", "BB", "GY", "ZW", "AE", "NL", "US", "CA", "NP", "OM", "SC", "NA"];

const byName = (codes: string[]) => codes.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name));

export function CountrySelect({ id, value, onChange, style }: { id: string; value: string; onChange: (country: string) => void; style?: CSSProperties }) {
  const top = byName(CRICKET);
  const rest = byName(Object.keys(COUNTRY_CURRENCY).filter((c) => !CRICKET.includes(c)));
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} style={style}>
      {!value && <option value="" disabled>Choose your country</option>}
      <optgroup label="Cricket nations">{top.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</optgroup>
      <optgroup label="All countries">{rest.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</optgroup>
    </select>
  );
}

export function CurrencySelect({ id, value, onChange, style }: { id: string; value: string; onChange: (currency: string) => void; style?: CSSProperties }) {
  const all = CURRENCIES.map((c) => ({ code: c, name: currencyName(c) })).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} style={style}>
      {all.map((c) => <option key={c.code} value={c.code}>{c.name} ({currencySymbol(c.code) === c.code ? c.code : `${currencySymbol(c.code)}, ${c.code}`})</option>)}
    </select>
  );
}
