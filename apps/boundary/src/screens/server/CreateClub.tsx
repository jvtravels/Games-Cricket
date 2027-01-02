import { useEffect, useRef, useState } from "react";
import { Phone, ErrText } from "../../ui/kit";
import { FieldNote, problemBorder } from "../../ui/field";
import { navigate } from "../../nav";
import { api, type NameCheck } from "../../api/client";
import { useServer } from "../../api/server";
import { CITIES, matchCities } from "../../data/cities";
import { CITY_HINTS } from "../../data/countries";
import { countryName, currencyOf, deviceCountry, formatMoney } from "../../money";
import { checkName, tidy as tidyText } from "../../validate";
import { GuestReleaseNotice } from "./GuestReleaseNotice";
import { CountryPicker } from "../../ui/CountryPicker";
import { OVERSEAS_SQUAD_CAP, OVERSEAS_XI_CAP } from "../../ui/overseas";

const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };

type Check = { state: "idle" | "checking" | "done" | "unsure"; result?: NameCheck };
// An answer is for one name at one attempt; any other answer is stale.
type Answer = { key: string; state: "done" | "unsure"; result?: NameCheck };

export function CreateClub() {
  const createClub = useServer((s) => s.createClub);
  const notice = useServer((s) => s.me?.guest_notice);
  const [name, setName] = useState(""); const [city, setCity] = useState("");
  const [country, setCountry] = useState<string | null>(() => deviceCountry()); const [noCountries, setNoCountries] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const seq = useRef(0);
  const [nonce, setNonce] = useState(0);

  const tidy = tidyText(name);
  const nameProblem = checkName(name, 2, 32);
  const localBad = tidy.length > 0 && nameProblem !== null;
  // Debounced availability check; a newer keystroke makes older answers irrelevant.
  // "idle" and "checking" are derived from the current name, so the effect only sets state when an answer lands.
  const checkable = tidy.length >= 2 && !localBad;
  const key = `${nonce}:${tidy}`;
  useEffect(() => {
    if (!checkable) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try { const r = await api.nameCheck(tidy); if (mine === seq.current) setAnswer({ key, state: "done", result: r }); }
      catch { if (mine === seq.current) setAnswer({ key, state: "unsure" }); }
    }, 400);
    return () => clearTimeout(t);
  }, [tidy, checkable, key]);
  const check: Check = !checkable ? { state: "idle" } : answer?.key === key ? answer : { state: "checking" };

  // Any city can be typed (the server checks it); the country's list only suggests and gives the usual spelling.
  const hints = country === "IN" ? CITIES : (country && CITY_HINTS[country]) || [];
  const picked = hints.find((c) => c.toLowerCase() === tidyText(city).toLowerCase()) ?? null;
  const cityTidy = picked ?? tidyText(city);
  const cityProblem = checkName(city, 2, 32);
  const cityOk = cityTidy.length >= 2 && cityProblem === null;
  const nameOk = tidy.length >= 2 && !localBad && (check.state === "unsure" || (check.state === "done" && check.result?.available === true));
  const ok = nameOk && cityOk && (country !== null || noCountries);
  const matches = hints.length ? matchCities(city, 6, hints) : [];

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true); setErr("");
    const e = await createClub(tidy, cityTidy, country); setBusy(false);
    if (e) { setErr(e); setConfirming(false); setNonce((n) => n + 1); } else navigate("s04");
  };

  const r = check.result;
  const status = localBad ? { tone: "bad", text: nameProblem ?? "" }
    : check.state === "checking" ? { tone: "muted", text: "Checking the name…" }
    : check.state === "unsure" ? { tone: "muted", text: "Couldn't check right now. You can still try; the server decides." }
    : r ? { tone: r.available ? "ok" : "bad", text: r.available ? `“${tidy}” is available.` : r.message } : null;
  const color = status?.tone === "ok" ? "var(--pitch-t)" : status?.tone === "bad" ? "var(--ink)" : "var(--muted)";
  const cityBad = !cityOk && cityTidy.length >= 2 && !cityOpen;

  return (
    <Phone active="" noTabs>
      {notice?.state === "released" && <GuestReleaseNotice notice={notice} />}
      <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>Name your club</div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Your club is permanent and carries its history.</div>
      <label style={{ display: "grid", gap: 6 }}><span className="lbl">Club name</span>
        <input aria-label="Club name" aria-describedby="name-status" aria-invalid={status?.tone === "bad"} maxLength={32} autoComplete="off" autoCapitalize="words" spellCheck={false}
          value={name} onChange={(e) => { setErr(""); setName(e.target.value); }} style={{ ...input, borderColor: problemBorder(status?.tone === "bad") }} /></label>
      <FieldNote id="name-status" role="status" problem={status?.tone === "bad" ? status.text : null} hint={status?.text ?? ""} style={{ fontWeight: 600, color }} />
      {r && !r.available && r.suggestions.length > 0 && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }} aria-label="Name suggestions">
          {r.suggestions.map((s) => <button key={s} type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => setName(s)}>{s}</button>)}
        </div>
      )}
      <CountryPicker value={country} onPick={(c) => { setErr(""); setCountry(c); setCityOpen(false); }} onMissing={() => setNoCountries(true)} />
      {country && <FieldNote id="country-note" hint={`Money will show in ${currencyOf(country)}, for example ${formatMoney(4000, currencyOf(country))}. You can change this later in Settings.`} style={{ fontSize: 12 }} />}
      {!noCountries && <div style={{ fontSize: 12, color: "var(--muted)" }}>Players from other countries are overseas: at most {OVERSEAS_XI_CAP} in your starting XI and {OVERSEAS_SQUAD_CAP} in your squad.</div>}
      <div style={{ display: "grid", gap: 6, position: "relative" }}>
        <label htmlFor="city" className="lbl">Home city</label>
        <input id="city" role="combobox" aria-expanded={cityOpen} aria-controls="city-list" aria-autocomplete="list" maxLength={32} autoComplete="off" value={city} placeholder="Type your city"
          onFocus={() => setCityOpen(true)} onBlur={() => setTimeout(() => setCityOpen(false), 120)}
          onChange={(e) => { setCity(e.target.value); setCityOpen(true); }} onKeyDown={(e) => { if (e.key === "Escape") setCityOpen(false); if (e.key === "Enter" && ok) setConfirming(true); }} style={input} />
        {cityOpen && matches.length > 0 && (
          <div id="city-list" role="listbox" aria-label="Cities" style={{ display: "grid", border: "1px solid var(--line)", borderRadius: 6, background: "var(--card)", overflow: "hidden" }}>
            {matches.map((c) => <button key={c} type="button" role="option" aria-selected={c === cityTidy} onMouseDown={(e) => e.preventDefault()} onClick={() => { setCity(c); setCityOpen(false); }}
              style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 16, borderTop: "1px dashed var(--line)" }}>{c}</button>)}
          </div>
        )}
      </div>
      <FieldNote id="city-note" role="status" problem={cityBad ? cityProblem : null} hint="Club name and city: 2 to 32 characters each." style={{ fontSize: 12 }} />
      {err && !confirming && <ErrText size={14}>{err}</ErrText>}
      <div style={{ flex: 1 }} />
      <button className="btn p" disabled={busy || !ok} onClick={() => setConfirming(true)} style={{ minHeight: 56, fontSize: 17, opacity: busy || !ok ? 0.6 : 1 }}>Continue</button>
      {confirming && (
        <div role="dialog" aria-modal="true" aria-label="Confirm your club" style={{ position: "absolute", inset: 0, background: "var(--scrim)", display: "grid", alignItems: "end", zIndex: 20 }}>
          <div className="raise" style={{ padding: 18, display: "grid", gap: 12, borderRadius: "6px 6px 0 0" }}>
            <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Create {tidy}?</div>
            <div style={{ fontSize: 15 }}>Home city: <b>{cityTidy}</b></div>
            {country && <div style={{ fontSize: 15 }}>Home country: <b>{countryName(country)}</b></div>}
            <div style={{ fontSize: 14, color: "var(--muted)" }}>The name, city and country are permanent. Other players will see them, and every result stays attached to this club. The money shown can be changed later in Settings.</div>
            {err && <ErrText size={14}>{err}</ErrText>}
            <button className="btn p" disabled={busy} onClick={submit} style={{ minHeight: 54, fontSize: 16 }}>{busy ? "Creating…" : "Yes, create my club"}</button>
            <button className="btn g" disabled={busy} onClick={() => setConfirming(false)} style={{ minHeight: 44 }}>Go back and edit</button>
          </div>
        </div>
      )}
    </Phone>
  );
}
