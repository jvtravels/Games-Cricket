import { useState } from "react";
import { Phone, ErrText } from "../ui/kit";
import { navigate } from "../nav";
import { confirmAgeNow } from "../api/age";
import { signOutAndForget, useServer } from "../api/server";

/** Shown instead of the app when the server says this account never confirmed the minimum age (accounts created
 *  before it was recorded) and no tick is waiting to be sent from this device. Same words as the start screen. */
export function AgeGate() {
  const [ageOk, setAgeOk] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const go = async () => {
    const me = useServer.getState().me;
    if (!me) return;
    setBusy(true); setErr("");
    try { useServer.setState({ me: await confirmAgeNow(me) }); }
    catch (e) { setErr(e instanceof Error && e.message ? e.message : "Couldn't save that. Try again."); }
    setBusy(false);
  };
  const leave = async () => { await signOutAndForget(); navigate("s01"); };
  return (
    <Phone active="" noTabs>
      <div style={{ flex: 1 }} />
      <div style={{ display: "grid", gap: 10 }}>
        <h1 className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05, margin: 0 }}>Confirm your age</h1>
        <div id="age-gate-note" style={{ fontSize: 15, color: "var(--muted)" }}>You must be 13 or older to play Boundary and accept the Terms of Play and Privacy Notice. Confirm once to carry on.</div>
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, fontSize: 16, fontWeight: 600, cursor: "pointer" }}>
          <input type="checkbox" aria-label="I am 13 or older and accept the Terms of Play and Privacy Notice" aria-describedby="age-gate-note" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} style={{ width: 22, height: 22, flex: "none", accentColor: "var(--pitch)" }} />
          <span>I am 13 or older and accept the <a href="/terms" target="_blank" rel="noopener" style={{ color: "var(--pitch-t)" }}>Terms of Play</a> and <a href="/privacy" target="_blank" rel="noopener" style={{ color: "var(--pitch-t)" }}>Privacy Notice</a></span>
        </label>
        <button className="btn p" disabled={busy || !ageOk} onClick={go} style={{ minHeight: 54, fontSize: 16, opacity: busy || !ageOk ? 0.6 : 1 }}>{busy ? "Saving…" : "Continue"}</button>
        <button className="btn g" disabled={busy} onClick={leave} style={{ minHeight: 44 }}>Sign out</button>
      </div>
      {err && <ErrText size={14}>{err}</ErrText>}
    </Phone>
  );
}
