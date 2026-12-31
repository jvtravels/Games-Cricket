import { useState } from "react";
import { Phone } from "../ui/kit";
import { Ball3, Bat3, Stumps3 } from "../ui/art3d";
import { navigate } from "../nav";
import { useGame } from "../store";
import { API_ENABLED } from "../api/client";
import { useServer } from "../api/server";
import { googleSignIn, sendCode, verifyCode } from "../auth";

const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };

export function Welcome() {
  const setUser = useGame((s) => s.setUser);
  const [step, setStep] = useState<"start" | "code">("start");
  const [email, setEmail] = useState(""); const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const done = async (em: string, provider: "email" | "google") => {
    setUser({ email: em, provider });
    if (!API_ENABLED) { navigate("s03"); return; }
    await useServer.getState().load();
    const st = useServer.getState();
    if (st.status === "error") { setErr(st.error ?? "Can't reach the server."); return; }
    if (st.me?.club) { useGame.getState().finish(); navigate("home"); } else navigate("s03");
  };
  const google = async () => {
    setBusy(true); setErr("");
    const r = await googleSignIn();
    setBusy(false);
    if (r.ok === true) done(r.email, "google"); else if (r.ok === false) setErr(r.error);
  };
  const send = async () => {
    setBusy(true); setErr("");
    const r = await sendCode(email); setBusy(false);
    if (r.ok) { setStep("code"); setCode(""); } else setErr(r.error);
  };
  const verify = async () => {
    setBusy(true); setErr("");
    const r = await verifyCode(email, code); setBusy(false);
    if (r.ok) done(r.email, "email"); else setErr(r.error);
  };

  return (
    <Phone active="" noTabs>
      <div style={{ borderRadius: 12, padding: "18px 0 14px", background: "radial-gradient(ellipse at 50% 55%, #27377F 0%, #1B2557 55%, #141B45 100%)", border: "1px dashed rgba(255,176,32,.4)", display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
        <span style={{ marginRight: -10, marginBottom: 4 }}><Bat3 size={72} /></span><Ball3 size={116} /><span style={{ marginLeft: -10, marginBottom: 4 }}><Stumps3 size={72} /></span>
      </div>
      <div>
        <div className="serif" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05 }}>Run a cricket club. Never touch a delivery.</div>
        <div style={{ fontSize: 15, color: "var(--muted)", marginTop: 8 }}>Build the squad, win auctions, set tactics at over boundaries. Free to play, no paid advantage.</div>
      </div>
      <div style={{ flex: 1 }} />

      {step === "start" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <button className="btn" disabled={busy} onClick={google} aria-label="Continue with Google" style={{ minHeight: 54, fontSize: 16, fontWeight: 700, background: "#fff", color: "#0B0C12", border: "none", borderRadius: 6, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <span style={{ width: 22, height: 22, borderRadius: 22, background: "#0B0C12", color: "#fff", fontWeight: 800, fontSize: 13, display: "grid", placeItems: "center" }}>G</span>Continue with Google
          </button>
          <div className="row" style={{ gap: 10, color: "var(--muted)", fontSize: 12 }}><div className="div" style={{ flex: 1 }} />or use email<div className="div" style={{ flex: 1 }} /></div>
          <input aria-label="Email address" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} style={input} />
          <button className="btn p" disabled={busy || !email} onClick={send} style={{ minHeight: 54, fontSize: 16, opacity: busy || !email ? 0.6 : 1 }}>{busy ? "Sending…" : "Email me a code"}</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontSize: 15 }}>We sent a 6-digit code to <b>{email}</b>.</div>
          <input aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && code.length === 6 && verify()} autoFocus style={{ ...input, letterSpacing: 10, textAlign: "center", fontSize: 24 }} />
          <button className="btn p" disabled={busy || code.length !== 6} onClick={verify} style={{ minHeight: 54, fontSize: 16, opacity: busy || code.length !== 6 ? 0.6 : 1 }}>{busy ? "Checking…" : "Verify and continue"}</button>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button className="btn g" onClick={() => { setStep("start"); setErr(""); }} style={{ minHeight: 44 }}>‹ Change email</button>
            <button className="btn g" disabled={busy} onClick={send} style={{ minHeight: 44 }}>Resend code</button>
          </div>
        </div>
      )}
      {err && <div role="alert" style={{ color: "#FF8A7A", fontSize: 14, fontWeight: 600 }}>{err}</div>}
    </Phone>
  );
}
