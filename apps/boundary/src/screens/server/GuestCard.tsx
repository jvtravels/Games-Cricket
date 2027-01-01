import { useEffect, useState } from "react";
import { confirmGuestEmail, isGuest, startGuestUpgrade } from "../../auth";

/** Shown only to guests. Adding an email keeps the same club and unlocks auctions, trades and leagues. */
export function GuestCard() {
  const [guest, setGuest] = useState(false);
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(""); const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { let on = true; void isGuest().then((g) => { if (on) setGuest(g); }); return () => { on = false; }; }, []);
  if (!guest) return null;

  const send = async () => {
    setBusy(true); setErr("");
    const r = await startGuestUpgrade(email); setBusy(false);
    if (r.ok) setStep("code"); else setErr(r.error);
  };
  const confirm = async () => {
    setBusy(true); setErr("");
    const r = await confirmGuestEmail(email, code); setBusy(false);
    if (r.ok) setGuest(false); else setErr("That code is old or wrong. Use the newest email.");
  };

  return (
    <section className="card" aria-label="Keep your club" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="lbl">You are playing as a guest</div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>Add an email to keep this club if you sign out or switch device, and to unlock auctions, trades and leagues.</div>
      {step === "email" ? (
        <>
          <input aria-label="Email address" type="email" inputMode="email" autoComplete="email" maxLength={254} placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} style={{ minHeight: 44, padding: "0 10px" }} />
          <button type="button" className="btn p" style={{ minHeight: 44 }} disabled={busy || email.trim().length < 5} onClick={() => void send()}>{busy ? "Sending…" : "Email me a code"}</button>
        </>
      ) : (
        <>
          <input aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} style={{ minHeight: 44, padding: "0 10px", letterSpacing: 8, textAlign: "center" }} />
          <button type="button" className="btn p" style={{ minHeight: 44 }} disabled={busy || code.length !== 6} onClick={() => void confirm()}>{busy ? "Checking…" : "Keep my club"}</button>
        </>
      )}
      {err ? <div role="alert" style={{ fontSize: 13, color: "var(--err)" }}>{err}</div> : null}
    </section>
  );
}
