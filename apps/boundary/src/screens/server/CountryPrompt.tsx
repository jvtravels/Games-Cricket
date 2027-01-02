import { useState } from "react";
import { api, ApiError } from "../../api/client";
import { useServer } from "../../api/server";
import { ErrText } from "../../ui/kit";
import { CountryPicker } from "../../ui/CountryPicker";
import { countryName, OVERSEAS_SQUAD_CAP, OVERSEAS_XI_CAP } from "../../ui/overseas";

/** Clubs made before the overseas rule have no home country yet. Picking one is permanent: the server then
 *  gives every player a nationality, and the limits of 4 overseas in the XI and 8 in the squad start to apply. */
export function CountryPrompt() {
  const [country, setCountry] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const save = async () => {
    if (!country || busy) return;
    setBusy(true); setErr("");
    try {
      await api.putCountry(country);
      await useServer.getState().load();
      await useServer.getState().refreshSquad();
    } catch (e) { setErr(e instanceof ApiError ? e.message : "Something went wrong. Try again."); setConfirming(false); }
    setBusy(false);
  };
  return (
    <section hidden={missing} className="raise" aria-label="Choose your home country" style={{ padding: 14, display: "grid", gap: 10 }}>
      <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Choose your home country</div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        Players from other countries are overseas. Once you choose, your XI may have at most {OVERSEAS_XI_CAP} and your squad at most {OVERSEAS_SQUAD_CAP}. Every player gets a nationality that never changes.
      </div>
      <CountryPicker id="club-country" onMissing={() => setMissing(true)} value={country} onPick={(c) => { setErr(""); setConfirming(false); setCountry(c); }} />
      {err && <ErrText size={14}>{err}</ErrText>}
      {!confirming ? (
        <button type="button" className="btn p" disabled={!country} onClick={() => setConfirming(true)} style={{ minHeight: 48, opacity: country ? 1 : 0.6 }}>Continue</button>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 14 }}>Make <b>{countryName(country)}</b> your home country? This can{"'"}t be changed later.</div>
          <button type="button" className="btn p" disabled={busy} onClick={save} style={{ minHeight: 48 }}>{busy ? "Saving…" : `Yes, choose ${countryName(country)}`}</button>
          <button type="button" className="btn g" disabled={busy} onClick={() => setConfirming(false)} style={{ minHeight: 44 }}>Go back</button>
        </div>
      )}
    </section>
  );
}
