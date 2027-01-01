import { useState } from "react";
import { Phone, Cr, Coins } from "../ui/kit";
import { Portrait, tierOf } from "../ui/game";
import { Crest } from "../ui/GroupSquad";
import { navigate } from "../nav";
import { useGame } from "../store";
import { Btn } from "./squad/common";

const CRESTS = ["Cobalt", "Navy", "Ice", "Night", "Sky", "Deep"];
const NAME_OK = /^[A-Za-z0-9][A-Za-z0-9 '.\-]{2,23}$/;
const inputStyle = { boxSizing: "border-box", width: "100%", height: 52, padding: "0 14px", marginTop: 6, fontSize: 16, fontWeight: 600, color: "var(--ink)", background: "var(--card)", borderRadius: 6, outline: "none" } as const;

export function SetupClub() {
  const saved = useGame((s) => s.clubName);
  const savedCity = useGame((s) => s.city);
  const savedCrest = useGame((s) => s.crest);
  const [name, setName] = useState(saved === "Marlow XI" ? "" : saved);
  const [city, setCity] = useState(savedCity === "Marlow Bay" ? "" : savedCity);
  const [crest, setCrest] = useState(savedCrest);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const n = name.trim(), c = city.trim();
  const nameBad = n.length > 0 && !NAME_OK.test(n);
  const ready = NAME_OK.test(n) && c.length >= 2 && c.length <= 30;
  const create = async () => {
    if (!ready || busy) return;
    setBusy(true); setErr("");
    useGame.getState().setClub({ name: n, city: c, crest });
    setBusy(false);
    navigate("s04");
  };
  return (
    <Phone active="" noTabs>
      <div className="serif" style={{ fontSize: 22, fontWeight: 800, paddingTop: 14 }}>Name your club</div>
      <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
        <div className="raise" style={{ width: 84, height: 96, display: "grid", placeItems: "center", flex: "none" }}><Crest n={n || "Your Club"} size={64} tone={crest} /></div>
        <div style={{ flex: 1 }}>
          <label className="lbl" htmlFor="club-name">Club name</label>
          <input id="club-name" autoFocus value={name} maxLength={24} placeholder="3 to 24 characters" autoComplete="off" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} aria-invalid={nameBad} style={{ ...inputStyle, border: `${nameBad ? 2 : 1}px solid ${nameBad ? "#FF8A7A" : "var(--line)"}` }} />
          {nameBad && <div role="alert" style={{ fontSize: 12, color: "#FF8A7A", marginTop: 4 }}>Use 3 to 24 letters, numbers, spaces, . &apos; or -</div>}
        </div>
      </div>
      <div>
        <label className="lbl" htmlFor="club-city">Home city</label>
        <input id="club-city" value={city} maxLength={30} placeholder="Where you play" autoComplete="off" onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} style={{ ...inputStyle, border: "1px solid var(--line)" }} />
      </div>
      <div>
        <div className="lbl">Crest</div>
        <div role="radiogroup" aria-label="Crest" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginTop: 6 }}>
          {CRESTS.map((k, i) => (
            <button key={k} role="radio" aria-checked={i === crest} aria-label={`Crest ${k}${i === crest ? ", selected" : ""}`} onClick={() => setCrest(i)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", height: 92, borderRadius: 6, display: "grid", placeItems: "center", alignContent: "center", gap: 2, background: i === crest ? "var(--pitch-d)" : "var(--field)", border: i === crest ? "2px solid var(--pitch)" : "1px solid var(--line)" }}>
              <Crest n={n || "Your Club"} size={46} tone={i} />
              <span style={{ fontSize: 12, fontWeight: 700, color: i === crest ? "var(--pitch-x)" : "var(--muted)" }}>{k}</span>
            </button>
          ))}
        </div>
      </div>
      <div style={{ flex: 1 }} />
      {err && <div role="alert" style={{ color: "#FF8A7A", fontSize: 14, fontWeight: 600 }}>{err}</div>}
      <Btn onClick={create} disabled={!ready || busy} style={{ minHeight: 56, fontSize: 17 }}>{busy ? "Creating…" : "Create club"}</Btn>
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
      <div style={{ paddingTop: 14, borderTop: "2px dashed #FFB020", fontSize: 14 }}><b>This squad is final.</b> Every new club starts with the same one.</div>
      <Btn onClick={enter} style={{ minHeight: 56, fontSize: 17 }}>Enter club</Btn>
    </Phone>
  );
}
