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
import { identityApi } from "../../api/identity";
import { StepHeader, Heading, TextField, CustomizeFranchise, useDraft } from "../franchise";
import { useGame } from "../../store";

const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };

type Check = { state: "idle" | "checking" | "done" | "unsure"; result?: NameCheck };
// An answer is for one name at one attempt; any other answer is stale.
type Answer = { key: string; state: "done" | "unsure"; result?: NameCheck };

export function CreateClub() {
  const createClub = useServer((s) => s.createClub);
  const notice = useServer((s) => s.me?.guest_notice);
  const draft = useDraft((d) => d.d);
  const [manager, setManager] = useState(draft.manager);
  const [name, setName] = useState(draft.name); const [city, setCity] = useState("");
  const [country, setCountry] = useState<string | null>(() => draft.country ?? deviceCountry()); const [noCountries, setNoCountries] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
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
  // The country is the place. The server still stores a "city" line, so it gets the country name; a typed city is only a fallback for an API with no country list.
  const cityTidy = noCountries ? (picked ?? tidyText(city)) : country ? countryName(country).slice(0, 32) : "";
  const cityProblem = noCountries ? checkName(city, 2, 32) : null;
  const cityOk = noCountries ? cityTidy.length >= 2 && cityProblem === null : country !== null;
  const nameOk = tidy.length >= 2 && !localBad && (check.state === "unsure" || (check.state === "done" && check.result?.available === true));
  const ok = nameOk && cityOk && (country !== null || noCountries);
  const matches = hints.length ? matchCities(city, 6, hints) : [];

  const managerTidy = tidyText(manager);
  const managerProblem = managerTidy.length > 0 ? checkName(manager, 2, 32) : null;
  const managerOk = managerTidy.length >= 2 && managerProblem === null;
  const next = () => {
    if (!ok || !managerOk || busy) return;
    useDraft.getState().set({ manager: managerTidy, name: tidy, country, countryName: country ? countryName(country) : cityTidy, city: cityTidy });
    navigate("s04");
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
      <StepHeader step={1} onBack={() => navigate("s01")} />
      {notice?.state === "released" && <GuestReleaseNotice notice={notice} />}
      <Heading>Create your franchise</Heading>
      <TextField id="manager" label="Manager name" note="Your public name in the game." problem={managerProblem} value={manager} onChange={(v) => { setErr(""); setManager(v); }} placeholder="Enter your name" autoFocus />
      <TextField id="franchise" label="Franchise name" note={status?.tone === "ok" ? status.text : "2 to 32 characters: letters, numbers, spaces and . ' & - only."} problem={status?.tone === "bad" ? status.text : null} value={name} onChange={(v) => { setErr(""); setName(v); }} onEnter={next} placeholder="Enter franchise name" />
      {status?.tone === "muted" && <div role="status" style={{ fontSize: 13, color: "var(--muted)", marginTop: -10 }}>{status.text}</div>}
      {r && !r.available && r.suggestions.length > 0 && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }} aria-label="Name suggestions">
          {r.suggestions.map((sg) => <button key={sg} type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => setName(sg)}>{sg}</button>)}
        </div>
      )}
      <CountryPicker id="country" decorated label="Country" note="The country you represent in the game." value={country} onPick={(c) => { setErr(""); setCountry(c); setCityOpen(false); }} onMissing={() => setNoCountries(true)} />
      {country && <FieldNote id="country-note" hint={`Money will show in ${currencyOf(country)}, for example ${formatMoney(4000, currencyOf(country))}. You can change this later in Settings.`} style={{ fontSize: 12 }} />}
      {!noCountries && <div style={{ fontSize: 12, color: "var(--muted)" }}>Players from other countries are overseas: at most {OVERSEAS_XI_CAP} in your starting XI and {OVERSEAS_SQUAD_CAP} in your squad.</div>}
      {noCountries && <div style={{ display: "grid", gap: 6, position: "relative" }}>
        <label htmlFor="city" className="lbl">Home city</label>
        <input id="city" role="combobox" aria-expanded={cityOpen} aria-controls="city-list" aria-autocomplete="list" maxLength={32} autoComplete="off" value={city} placeholder="Type your city"
          onFocus={() => setCityOpen(true)} onBlur={() => setTimeout(() => setCityOpen(false), 120)}
          onChange={(e) => { setCity(e.target.value); setCityOpen(true); }} onKeyDown={(e) => { if (e.key === "Escape") setCityOpen(false); if (e.key === "Enter" && ok) next(); }} style={input} />
        {cityOpen && matches.length > 0 && (
          <div id="city-list" role="listbox" aria-label="Cities" style={{ display: "grid", border: "1px solid var(--line)", borderRadius: 6, background: "var(--card)", overflow: "hidden" }}>
            {matches.map((c) => <button key={c} type="button" role="option" aria-selected={c === cityTidy} onMouseDown={(e) => e.preventDefault()} onClick={() => { setCity(c); setCityOpen(false); }}
              style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 16, borderTop: "1px dashed var(--line)" }}>{c}</button>)}
          </div>
        )}
      </div>}
      {noCountries && <FieldNote id="city-note" role="status" problem={cityBad ? cityProblem : null} hint="Franchise name and city: 2 to 32 characters each." style={{ fontSize: 12 }} />}
      <div style={{ fontSize: 13, color: "var(--muted)" }}>The franchise name and country are permanent. Other players see them, and every result stays attached to this franchise.</div>
      {err && <ErrText size={14}>{err}</ErrText>}
      <div style={{ flex: 1 }} />
      <button className="btn p chev" disabled={busy} onClick={() => { if (!ok || !managerOk) { setErr(!managerOk ? "Enter your manager name (2 to 32 characters)." : !nameOk ? "Add an available franchise name to continue." : "Pick your country from the list to continue."); return; } next(); }} style={{ minHeight: 56 }}>Continue</button>
    </Phone>
  );
}

/** Step 2: the franchise is created here, then its look is saved. The squad and purse arrive with it (Squad tab, Wallet). */
export function CustomizeClub() {
  const createClub = useServer((s) => s.createClub);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const create = async () => {
    const d = useDraft.getState().d;
    if (!d.name) { navigate("s03"); return; }
    setBusy(true); setErr("");
    const e = await createClub(d.name, d.city ?? d.countryName.slice(0, 32), d.country, d.manager);
    if (e) { setBusy(false); setErr(e); return; }
    await identityApi.save({ crest: d.crest, kit_primary: d.primary, kit_secondary: d.secondary, kit_pattern: d.pattern }).catch(() => undefined); // best effort: change it later from Home
    setBusy(false);
    useDraft.getState().clear(); useGame.getState().finish(); navigate("home");
  };
  return <CustomizeFranchise busy={busy} err={err} onBack={() => navigate("s03")} onCreate={create} />;
}
