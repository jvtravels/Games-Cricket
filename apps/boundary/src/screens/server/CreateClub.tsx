import { useEffect, useRef, useState } from "react";
import { Phone } from "../../ui/kit";
import { navigate } from "../../nav";
import { api, type NameCheck } from "../../api/client";
import { useServer } from "../../api/server";
import { CITIES, matchCities } from "../../data/cities";

const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };
const SHAPE = /^[A-Za-z0-9 '&.\-]+$/;

type Check = { state: "idle" | "checking" | "done" | "unsure"; result?: NameCheck };

export function CreateClub() {
  const createClub = useServer((s) => s.createClub);
  const [name, setName] = useState(""); const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [cityOpen, setCityOpen] = useState(false);
  const seq = useRef(0);
  const [nonce, setNonce] = useState(0);

  const tidy = name.replace(/\s+/g, " ").trim();
  const localBad = tidy.length > 0 && (tidy.length < 2 || !SHAPE.test(tidy) || (tidy.match(/[A-Za-z]/g)?.length ?? 0) < 2);
  // Debounced availability check; a newer keystroke makes older answers irrelevant.
  useEffect(() => {
    if (tidy.length < 2 || localBad) { setCheck({ state: "idle" }); return; }
    const mine = ++seq.current;
    setCheck({ state: "checking" });
    const t = setTimeout(async () => {
      try { const r = await api.nameCheck(tidy); if (mine === seq.current) setCheck({ state: "done", result: r }); }
      catch (e) { if (mine === seq.current) setCheck({ state: "unsure" }); }
    }, 400);
    return () => clearTimeout(t);
  }, [tidy, localBad, nonce]);

  const cityTidy = city.replace(/\s+/g, " ").trim();
  const cityOk = cityTidy.length >= 2 && SHAPE.test(cityTidy);
  const nameOk = tidy.length >= 2 && !localBad && (check.state === "unsure" || (check.state === "done" && check.result?.available === true));
  const ok = nameOk && cityOk;
  const matches = matchCities(city);
  const exact = CITIES.some((c) => c.toLowerCase() === cityTidy.toLowerCase());

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true); setErr("");
    const e = await createClub(tidy, cityTidy); setBusy(false);
    if (e) { setErr(e); setNonce((n) => n + 1); } else navigate("s04");
  };

  const r = check.result;
  const status = localBad ? { tone: "bad", text: "Use letters, numbers, spaces and . ' & - only, with at least two letters." }
    : check.state === "checking" ? { tone: "muted", text: "Checking the name…" }
    : check.state === "unsure" ? { tone: "muted", text: "Couldn't check right now. You can still try; the server decides." }
    : r ? { tone: r.available ? "ok" : "bad", text: r.available ? `“${tidy}” is available.` : r.message } : null;
  const color = status?.tone === "ok" ? "#8FB0FF" : status?.tone === "bad" ? "#FF8A7A" : "var(--muted)";

  return (
    <Phone active="" noTabs>
      <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>Name your club</div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Your club is permanent and carries its history.</div>
      <label style={{ display: "grid", gap: 6 }}><span className="lbl">Club name</span>
        <input aria-label="Club name" aria-describedby="name-status" aria-invalid={status?.tone === "bad"} maxLength={32} autoComplete="off" autoCapitalize="words" spellCheck={false}
          value={name} onChange={(e) => { setErr(""); setName(e.target.value); }} style={{ ...input, borderColor: status?.tone === "bad" ? "#D93A26" : "var(--line)" }} /></label>
      <div id="name-status" role="status" aria-live="polite" style={{ minHeight: 18, fontSize: 13, fontWeight: 600, color }}>{status?.text ?? ""}</div>
      {r && !r.available && r.suggestions.length > 0 && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }} aria-label="Name suggestions">
          {r.suggestions.map((s) => <button key={s} type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => setName(s)}>{s}</button>)}
        </div>
      )}
      <div style={{ display: "grid", gap: 6, position: "relative" }}>
        <label htmlFor="city" className="lbl">Home city</label>
        <input id="city" role="combobox" aria-expanded={cityOpen} aria-controls="city-list" aria-autocomplete="list" maxLength={32} autoComplete="off" value={city} placeholder="Search or type a city"
          onFocus={() => setCityOpen(true)} onBlur={() => setTimeout(() => setCityOpen(false), 120)}
          onChange={(e) => { setCity(e.target.value); setCityOpen(true); }} onKeyDown={(e) => { if (e.key === "Escape") setCityOpen(false); if (e.key === "Enter" && ok) void submit(); }} style={input} />
        {cityOpen && (
          <div id="city-list" role="listbox" aria-label="Cities" style={{ display: "grid", border: "1px solid var(--line)", borderRadius: 6, background: "var(--card)", overflow: "hidden" }}>
            {matches.map((c) => <button key={c} type="button" role="option" aria-selected={c === cityTidy} onMouseDown={(e) => e.preventDefault()} onClick={() => { setCity(c); setCityOpen(false); }}
              style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 16, borderTop: "1px dashed var(--line)" }}>{c}</button>)}
            {cityTidy.length >= 2 && !exact && (
              <button type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => setCityOpen(false)}
                style={{ all: "unset", cursor: "pointer", padding: "0 14px", minHeight: 44, display: "flex", alignItems: "center", fontSize: 15, color: "#8FB0FF", borderTop: "1px dashed var(--line)" }}>Other: use “{cityTidy}”</button>
            )}
          </div>
        )}
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>2 to 32 characters. Names are checked before they go public.</div>
      {err && <div role="alert" style={{ color: "#FF8A7A", fontSize: 14, fontWeight: 600 }}>{err}</div>}
      <div style={{ flex: 1 }} />
      <button className="btn p" disabled={busy || !ok} onClick={submit} style={{ minHeight: 56, fontSize: 17, opacity: busy || !ok ? 0.6 : 1 }}>{busy ? "Creating…" : "Create club"}</button>
    </Phone>
  );
}
