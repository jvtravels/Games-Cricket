import { useState } from "react";
import { Phone } from "../../ui/kit";
import { navigate } from "../../nav";
import { useServer } from "../../api/server";

const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };

export function CreateClub() {
  const createClub = useServer((s) => s.createClub);
  const [name, setName] = useState(""); const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const ok = name.trim().length >= 2 && city.trim().length >= 2;
  const submit = async () => {
    setBusy(true); setErr("");
    const e = await createClub(name, city); setBusy(false);
    if (e) setErr(e); else navigate("s04");
  };
  return (
    <Phone active="" noTabs>
      <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>Name your club</div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Your club is permanent and carries its history.</div>
      <label style={{ display: "grid", gap: 6 }}><span className="lbl">Club name</span>
        <input aria-label="Club name" maxLength={32} value={name} onChange={(e) => setName(e.target.value)} style={input} /></label>
      <label style={{ display: "grid", gap: 6 }}><span className="lbl">Home city</span>
        <input aria-label="Home city" maxLength={32} value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ok && submit()} style={input} /></label>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>2 to 32 characters each. Names are checked before they go public.</div>
      {err && <div role="alert" style={{ color: "#FF8A7A", fontSize: 14, fontWeight: 600 }}>{err}</div>}
      <div style={{ flex: 1 }} />
      <button className="btn p" disabled={busy || !ok} onClick={submit} style={{ minHeight: 56, fontSize: 17, opacity: busy || !ok ? 0.6 : 1 }}>{busy ? "Creating…" : "Create club"}</button>
    </Phone>
  );
}
