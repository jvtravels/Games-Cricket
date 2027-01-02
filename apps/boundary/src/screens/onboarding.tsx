import { useState } from "react";
import { Phone, Cr, Coins, ErrText } from "../ui/kit";
import { Portrait, tierOf } from "../ui/game";
import { navigate } from "../nav";
import { useGame } from "../store";
import { Btn, BackBtn } from "./squad/common";
import { ClubBadge } from "../ui/ClubBadge";
import { COUNTRY_CURRENCY } from "../data/countries";
import { countryName } from "../money";
import { checkName, tidy } from "../validate";

const fold = (t: string) => t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const COUNTRIES = Object.keys(COUNTRY_CURRENCY).map(countryName).sort();

const LOGOS = ["shield", "bolt", "star", "crown", "wave", "peak", "flame", "orbit"];
const RULE = "2 to 32 characters: letters, numbers, spaces and . ' & - only.";
const inputStyle = { boxSizing: "border-box", width: "100%", height: 52, padding: "0 14px", marginTop: 6, fontSize: 16, fontWeight: 600, color: "var(--ink)", background: "var(--card)", borderRadius: 6, outline: "none" } as const;

export function SetupClub() {
  const saved = useGame((s) => s.clubName);
  const savedCity = useGame((s) => s.city);
  const savedCrest = useGame((s) => s.crest);
  const [name, setName] = useState(saved === "Marlow XI" ? "" : saved);
  const [city, setCity] = useState(savedCity === "Marlow Bay" ? "" : savedCity);
  const [crest, setCrest] = useState(savedCrest);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState({ name: false, country: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const n = tidy(name), c = tidy(city);
  const q = fold(c);
  const matches = (q ? [...COUNTRIES.filter((x) => fold(x).startsWith(q)), ...COUNTRIES.filter((x) => !fold(x).startsWith(q) && fold(x).includes(q))] : COUNTRIES).slice(0, 5);
  const nameRule = checkName(name, 2, 32);
  const nameOk = n.length >= 2 && nameRule === null;
  const countryOk = COUNTRIES.includes(c);
  const nameProblem = nameRule ?? (seen.name && n === "" ? "Enter a team name." : null);
  const countryProblem = seen.country && !open ? (c === "" ? "Pick your country." : countryOk ? null : "Pick a country from the list.") : null;
  const nameBad = nameProblem !== null;
  const ready = nameOk && countryOk;
  const create = async () => {
    if (!ready || busy) return;
    setBusy(true); setErr("");
    useGame.getState().setClub({ name: n, city: c, crest });
    setBusy(false);
    navigate("s04");
  };
  const why = !nameOk ? "Add a valid team name to continue." : !countryOk ? "Pick your country from the list to continue." : "";
  return (
    <Phone active="" noTabs>
      <BackBtn label="Back" />
      <div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Name your team</div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Step 1 of 2. Your team is permanent and carries its history.</div>
      <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
        <div className="raise" style={{ width: 84, height: 96, display: "grid", placeItems: "center", flex: "none" }}><ClubBadge name={n || "Your team"} crest={LOGOS[crest]} primary="cobalt" secondary="amber" pattern="plain" size={56} /></div>
        <div style={{ flex: 1 }}>
          <label className="lbl" htmlFor="club-name">Team name</label>
          <input id="club-name" autoFocus value={name} maxLength={32} placeholder="Your team name" autoComplete="off" onBlur={() => setSeen((v) => ({ ...v, name: true }))} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} aria-invalid={nameBad} aria-describedby="club-name-note" style={{ ...inputStyle, border: `${nameBad ? 2 : 1}px solid ${nameBad ? "var(--err)" : "var(--line)"}` }} />
          {nameBad
            ? <ErrText size={12} style={{ marginTop: 4 }}>{nameProblem}</ErrText>
            : <div id="club-name-note" style={{ marginTop: 4, fontSize: 12, color: "var(--muted)" }}>{RULE}</div>}
        </div>
      </div>
      <div style={{ position: "relative" }}>
        <label className="lbl" htmlFor="club-city">Home country</label>
        <input id="club-city" role="combobox" aria-expanded={open} aria-controls="club-country-list" aria-autocomplete="list" aria-describedby="club-country-note" value={city} maxLength={40} placeholder="Search and pick your country" autoComplete="off"
          onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => { setOpen(false); setSeen((v) => ({ ...v, country: true })); }, 120)} aria-invalid={countryProblem !== null} onChange={(e) => { setCity(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} style={{ ...inputStyle, border: `${countryProblem ? 2 : 1}px solid ${countryProblem ? "var(--err)" : "var(--line)"}` }} />
        {countryProblem ? <ErrText size={12} style={{ marginTop: 4 }}>{countryProblem}</ErrText> : <div id="club-country-note" style={{ marginTop: 4, fontSize: 12, color: "var(--muted)" }}>Sets the money you see, and which players count as overseas.</div>}
        {open && c !== "" && !COUNTRIES.includes(c) && (
          <div id="club-country-list" role="listbox" aria-label="Countries" style={{ display: "grid", border: "1px solid var(--line)", borderRadius: 6, background: "var(--card)", overflow: "hidden", marginTop: 4 }}>
            {matches.map((x) => <button key={x} type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => { setCity(x); setOpen(false); }} style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 16, borderTop: "1px dashed var(--line)" }}>{x}</button>)}
            {matches.length === 0 && <div style={{ padding: "12px 14px", fontSize: 14, color: "var(--muted)" }}>No country matches “{c}”. Check the spelling.</div>}
          </div>
        )}
      </div>
      <div>
        <div className="lbl" id="logo-label">Logo options</div>
        <div role="radiogroup" aria-labelledby="logo-label" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, marginTop: 6 }}>
          {LOGOS.map((k, i) => (
            <button key={k} type="button" role="radio" aria-checked={i === crest} aria-label={`Logo ${k}${i === crest ? ", selected" : ""}`} onClick={() => setCrest(i)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", minHeight: 76, borderRadius: 6, display: "grid", placeItems: "center", alignContent: "center", gap: 2, background: "var(--card)", border: i === crest ? "2px solid var(--pitch)" : "1px solid var(--line)" }}>
              <ClubBadge name={n || "Your team"} crest={k} primary="cobalt" secondary="amber" pattern="plain" size={36} />
              <span style={{ fontSize: 12, fontWeight: i === crest ? 800 : 600, color: i === crest ? "var(--ink)" : "var(--muted)", textTransform: "capitalize" }}>{k}</span>
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Free, original marks. Change the logo later from Home.</div>
      </div>
      <div className="raise" style={{ padding: 12, fontSize: 13 }}><b>Next:</b> your starting squad and a welcome purse, then Home.</div>
      <div style={{ flex: 1 }} />
      {err && <ErrText size={14}>{err}</ErrText>}
      {why && <div role="status" style={{ textAlign: "center", fontSize: 13, color: "var(--muted)" }}>{why}</div>}
      <Btn onClick={create} disabled={!ready || busy} style={{ minHeight: 56, fontSize: 17 }}>{busy ? "Creating…" : "Create team"}</Btn>
    </Phone>
  );
}

export function SetupSquad() {
  const squad = useGame((s) => s.squad);
  const cr = useGame((s) => s.cr);
  const coins = useGame((s) => s.coins);
  const enter = () => { useGame.getState().finish(); navigate("home"); };
  return (
    <Phone active="" noTabs>
      <div className="serif" style={{ fontSize: 22, fontWeight: 800, paddingTop: 14 }}>Your starting squad</div>
      <div className="row" style={{ gap: 8 }}>
        <span style={{ flex: "none", whiteSpace: "nowrap" }}><Cr v={String(cr)} big /></span>
        <span style={{ flex: "none", whiteSpace: "nowrap" }}><Coins v={String(coins)} big /></span>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>Welcome purse</span>
      </div>
      <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{squad.length} players</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "14px 4px" }} aria-label={`${squad.length} starting players`}>
        {squad.map((p) => {
          const t = tierOf(p.ovr);
          return (
            <div key={p.id} style={{ display: "grid", justifyItems: "center", gap: 2 }} aria-label={`${p.name}, ${p.role}, rating ${p.ovr}, ${t.name}`}>
              <span style={{ position: "relative", display: "block", width: 48, height: 48 }}>
                <Portrait n={p.name} size={48} />
                <span className="serif num" style={{ position: "absolute", right: -3, bottom: -3, minWidth: 20, height: 18, padding: "0 3px", borderRadius: 5, background: t.c, color: t.ink, fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center" }}>{p.ovr}</span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", lineHeight: 1.15 }}>{p.name.split(" ").slice(-1)[0]}</span>
            </div>
          );
        })}
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ paddingTop: 14, borderTop: "2px dashed var(--seam)", fontSize: 14 }}><b>This squad is final.</b> Every new club starts with the same one.</div>
      <Btn onClick={enter} style={{ minHeight: 56, fontSize: 17 }}>Enter team</Btn>
    </Phone>
  );
}
