import { useState } from "react";
import { Phone, ErrText } from "../ui/kit";
import { navigate } from "../nav";
import { useGame } from "../store";
import { COUNTRY_CURRENCY } from "../data/countries";
import { countryName } from "../money";
import { checkName, tidy } from "../validate";
import { StepHeader, Heading, TextField, GlobeIcon, ChevronDown, CustomizeFranchise, useDraft, CRESTS } from "./franchise";

// Local prototype of onboarding (no server): the canvas shows these. The real screens are in server/CreateClub.tsx.
const fold = (t: string) => t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const CODES = Object.keys(COUNTRY_CURRENCY);
const COUNTRIES = CODES.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name));

export function SetupClub() {
  const d = useDraft((s) => s.d);
  const [manager, setManager] = useState(d.manager);
  const [name, setName] = useState(d.name);
  const [text, setText] = useState(d.countryName);
  const [code, setCode] = useState<string | null>(d.country);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState({ manager: false, name: false, country: false });
  const [err, setErr] = useState("");
  const m = tidy(manager), n = tidy(name), q = fold(text.trim());
  const matches = (q ? [...COUNTRIES.filter((x) => fold(x.name).startsWith(q)), ...COUNTRIES.filter((x) => !fold(x.name).startsWith(q) && fold(x.name).includes(q))] : COUNTRIES).slice(0, 5);
  const managerRule = m.length > 0 ? checkName(manager, 2, 32) : null;
  const nameRule = n.length > 0 ? checkName(name, 2, 32) : null;
  const managerOk = m.length >= 2 && managerRule === null;
  const nameOk = n.length >= 2 && nameRule === null;
  const countryOk = code !== null;
  const managerProblem = managerRule ?? (seen.manager && m === "" ? "Enter your manager name." : null);
  const nameProblem = nameRule ?? (seen.name && n === "" ? "Enter a franchise name." : null);
  const countryProblem = seen.country && !open && !countryOk ? (text.trim() === "" ? "Pick your country." : "Pick a country from the list.") : null;
  const next = () => {
    setSeen({ manager: true, name: true, country: true });
    if (!managerOk) { setErr("Enter your manager name (2 to 32 characters)."); return; }
    if (!nameOk) { setErr("Add a valid franchise name to continue."); return; }
    if (!countryOk) { setErr("Pick your country from the list to continue."); return; }
    setErr("");
    useDraft.getState().set({ manager: m, name: n, country: code, countryName: countryName(code!) });
    navigate("s04");
  };
  return (
    <Phone active="" noTabs>
      <StepHeader step={1} onBack={() => navigate("s01")} />
      <Heading>Create your franchise</Heading>
      <div onBlur={() => setSeen((v) => ({ ...v, manager: true }))} style={{ display: "contents" }}>
        <TextField id="manager" label="Manager name" note="Your public name in the game." problem={managerProblem} value={manager} onChange={(v) => { setErr(""); setManager(v); }} placeholder="Enter your name" autoFocus />
      </div>
      <div onBlur={() => setSeen((v) => ({ ...v, name: true }))} style={{ display: "contents" }}>
        <TextField id="franchise" label="Franchise name" note="2 to 32 characters: letters, numbers, spaces and . ' & - only." problem={nameProblem} value={name} onChange={(v) => { setErr(""); setName(v); }} onEnter={next} placeholder="Enter franchise name" />
      </div>
      <div style={{ display: "grid", gap: 8, position: "relative" }}>
        <label htmlFor="country" style={{ fontSize: 18, fontWeight: 700 }}>Country</label>
        <div style={{ position: "relative" }}>
          <GlobeIcon />
          <input id="country" role="combobox" aria-expanded={open} aria-controls="country-list" aria-autocomplete="list" aria-invalid={countryProblem !== null} aria-describedby="country-note" value={text} maxLength={40} placeholder="Search and pick your country" autoComplete="off"
            onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => { setOpen(false); setSeen((v) => ({ ...v, country: true })); }, 120)}
            onChange={(e) => { setText(e.target.value); setCode(null); setOpen(true); setErr(""); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
            style={{ boxSizing: "border-box", width: "100%", height: 56, padding: "0 40px 0 50px", fontSize: 18, color: "var(--text)", background: "transparent", border: `${countryProblem ? 2 : 1}px solid ${countryProblem ? "var(--err)" : "rgba(255,255,255,.55)"}`, borderRadius: 0, outline: "none" }} />
          <ChevronDown />
        </div>
        {open && !countryOk && (
          <div id="country-list" role="listbox" aria-label="Countries" style={{ display: "grid", border: "1px solid var(--line)", borderRadius: 6, background: "var(--card)", overflow: "hidden" }}>
            {matches.map((x) => <button key={x.code} type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => { setText(x.name); setCode(x.code); setOpen(false); setErr(""); }} style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 16, borderTop: "1px dashed var(--line)" }}>{x.name}</button>)}
            {matches.length === 0 && <div style={{ padding: "12px 14px", fontSize: 14, color: "var(--muted)" }}>No country matches “{text.trim()}”. Check the spelling.</div>}
          </div>
        )}
        {countryProblem ? <ErrText size={14}>{countryProblem}</ErrText> : <div id="country-note" style={{ fontSize: 14, color: "var(--muted)" }}>The country you represent in the game.</div>}
      </div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>The franchise name and country are permanent. Other players see them, and every result stays attached to this franchise.</div>
      {err && <ErrText size={14}>{err}</ErrText>}
      <div style={{ flex: 1 }} />
      <button className="btn p chev" onClick={next} style={{ minHeight: 56 }}>Continue</button>
    </Phone>
  );
}

/** Step 2. No starting-squad step any more: the squad and purse are granted with the franchise and shown on the Squad tab. */
export function SetupSquad() {
  const create = () => {
    const d = useDraft.getState().d;
    if (!d.name) { navigate("s03"); return; }
    const idx = Math.max(0, CRESTS.findIndex((c) => c.key === d.crest));
    useGame.getState().setClub({ name: d.name, city: d.countryName, crest: ["shield", "bolt", "star", "crown", "wave", "peak", "flame", "orbit"].indexOf(CRESTS[idx].key) });
    useDraft.getState().clear();
    useGame.getState().finish();
    navigate("home");
  };
  return <CustomizeFranchise busy={false} err="" onBack={() => navigate("s03")} onCreate={create} />;
}
