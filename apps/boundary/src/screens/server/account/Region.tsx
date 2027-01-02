import { useState } from "react";
import { useServer } from "../../../api/server";
import { activeCurrency, currencyOf, deviceCountry, formatMoney } from "../../../money";
import { CountrySelect, CurrencySelect } from "../../../ui/RegionSelect";
import { Btn } from "../../match/common";
import { State, errMsg } from "../market/shared";

const field = { height: 50, borderRadius: 6, padding: "0 12px", fontSize: 16, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const };

// The screen remounts when the currency changes (ui/kit Phone), so the "saved" note lives outside the component.
let justSaved = false;

/** Country and display currency, saved to the account. Display only: no amount ever changes. */
export function RegionCard() {
  const me = useServer((s) => s.me);
  const startCountry = me?.country ?? deviceCountry() ?? "";
  const [country, setCountry] = useState(startCountry);
  const [currency, setCurrency] = useState(me?.currency ?? activeCurrency(me));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved] = useState(() => { const s = justSaved; justSaved = false; return s; });
  const changed = country !== (me?.country ?? "") || currency !== (me?.currency ?? "");

  const save = async () => {
    setBusy(true); setErr(null);
    try { justSaved = true; await useServer.getState().setRegion(country, currency); }
    catch (e) { justSaved = false; setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="raise" style={{ padding: 14, display: "grid", gap: 10 }}>
      <label htmlFor="set-country" className="lbl">Country</label>
      <CountrySelect id="set-country" value={country} onChange={(c) => { setCountry(c); setCurrency(currencyOf(c)); }} style={field} />
      <label htmlFor="set-currency" className="lbl">Money shown in</label>
      <CurrencySelect id="set-currency" value={currency} onChange={setCurrency} style={field} />
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        The starting purse shows as<b className="num" style={{ color: "var(--text)" }}>{formatMoney(4000, currency)}</b>. This only changes how money looks. Every club&apos;s purse and every price stay exactly the same.
      </div>
      {err && <State tone="err" icon="lock" label="Not saved" title={err} />}
      {saved && !changed && <div role="status" style={{ fontSize: 13, color: "var(--pitch-t)" }}>Saved. Money now shows in {me?.currency}.</div>}
      {changed && <Btn kind="p" label="Save country and money" disabled={busy || !country} onClick={() => void save()}>{busy ? "Saving…" : "Save country and money"}</Btn>}
    </div>
  );
}
