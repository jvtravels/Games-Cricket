import { useEffect, useState } from "react";
import { Phone, ErrText } from "../ui/kit";
import { FieldNote, problemBorder } from "../ui/field";
import { Ball3, Bat3, Stumps3 } from "../ui/art3d";
import { navigate } from "../nav";
import { useGame } from "../store";
import { API_ENABLED } from "../api/client";
import { signOutAndForget, useServer } from "../api/server";
import { googleEnabled, googleSignIn, guestEnabled, guestSignIn, sendCode, verifyCode } from "../auth";
import { accountApi } from "../api/account";
import { confirmAgeNow, rememberAgeConfirmed } from "../api/age";
import { checkEmail } from "../validate";

const RESEND_WAIT = 30;
const input = { height: 54, borderRadius: 6, padding: "0 14px", fontSize: 17, fontWeight: 600, background: "var(--card)", color: "var(--text)", border: "1px solid var(--line)", width: "100%", boxSizing: "border-box" as const, outline: "none" };

export function Welcome() {
  const setUser = useGame((s) => s.setUser);
  const [step, setStep] = useState<"start" | "code">("start");
  const [email, setEmail] = useState(""); const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  // Each new code cancels the older one, so Resend is locked for a short countdown after a send.
  const [wait, setWait] = useState(0);
  const [touched, setTouched] = useState(false);
  const emailProblem = checkEmail(email);
  const emailOk = email.trim().length > 0 && !emailProblem;
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [hasGoogle, setHasGoogle] = useState(false);
  // Minimum age 13 (founder decision 2027-01-01). A self-declaration: every way in stays locked until it is ticked.
  const [ageOk, setAgeOk] = useState(false);
  const [hasGuest, setHasGuest] = useState(false);
  useEffect(() => { void googleEnabled().then(setHasGoogle); void guestEnabled().then(setHasGuest); }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const done = async (em: string, provider: "email" | "google") => {
    setUser({ email: em, provider });
    if (!API_ENABLED) { navigate("s03"); return; }
    await useServer.getState().load();
    const st = useServer.getState();
    if (st.status === "error") {
      // A signed-in person whose account is waiting to be deleted is refused everywhere; offer the undo.
      try { const d = await accountApi.deletionState(); if (d.status === "deleting" && d.purge_at) { setPendingDelete(d.purge_at); return; } } catch { /* fall through to the normal error */ }
      setErr(st.error ?? "Can't reach the server."); return;
    }
    // Every way in is locked until "I am 13 or older" is ticked, so record it for this account if not yet done.
    if (st.me && st.me.age_confirmed === false) { try { useServer.setState({ me: await confirmAgeNow(st.me) }); } catch { /* the age screen asks again */ } }
    if (st.me?.club) { useGame.getState().finish(); navigate("home"); } else navigate("s03");
  };
  const google = async () => {
    setBusy(true); setErr(""); rememberAgeConfirmed(); // kept for this tab across the Google redirect
    const r = await googleSignIn();
    setBusy(false);
    if (r.ok === true) done(r.email, "google"); else if (r.ok === false) setErr(r.error);
  };
  const guest = async () => {
    setBusy(true); setErr(""); rememberAgeConfirmed();
    const r = await guestSignIn();
    setBusy(false);
    if (r.ok) await done("guest", "email"); else setErr(r.error);
  };
  const send = async () => {
    setBusy(true); setErr("");
    const r = await sendCode(email.trim()); setBusy(false);
    if (r.ok) { setStep("code"); setCode(""); setWait(RESEND_WAIT); return; }
    const m = /after (\d+) seconds/.exec(r.error);
    if (m) { setStep("code"); setWait(Number(m[1])); setErr(`A code was just sent. You can ask for another in ${m[1]} seconds.`); } else setErr(r.error);
  };
  const verify = async () => {
    setBusy(true); setErr(""); rememberAgeConfirmed();
    const r = await verifyCode(email.trim(), code); setBusy(false);
    if (r.ok) done(r.email, "email");
    else setErr(/expired|invalid/i.test(r.error) ? "That code is old or wrong. Use the newest email, or tap Resend code." : r.error);
  };

  const keep = async () => {
    setBusy(true); setErr("");
    try { await accountApi.cancelDeletion(); setPendingDelete(null); await done(email, "email"); }
    catch (e) { setErr(e instanceof Error ? e.message : "Couldn't restore your account. Try again."); }
    setBusy(false);
  };
  const leave = async () => { await signOutAndForget(); setPendingDelete(null); setStep("start"); setErr(""); };

  if (pendingDelete) {
    const day = new Date(pendingDelete).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
    return (
      <Phone active="" noTabs>
        <div style={{ flex: 1 }} />
        <div role="alert" style={{ display: "grid", gap: 10 }}>
          <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>Your account is set to be deleted</div>
          <div style={{ fontSize: 15, color: "var(--muted)" }}>It will be anonymised on {day}. Until then you can keep it exactly as it was. After that, it can&apos;t be restored.</div>
        </div>
        <div style={{ display: "grid", gap: 12 }}>
          <button className="btn p" disabled={busy} onClick={keep} style={{ minHeight: 54, fontSize: 16 }}>{busy ? "Restoring…" : "Keep my account"}</button>
          <button className="btn g" disabled={busy} onClick={leave} style={{ minHeight: 44 }}>Sign out</button>
        </div>
        {err && <ErrText size={14}>{err}</ErrText>}
      </Phone>
    );
  }

  return (
    <Phone active="" noTabs>
      <div style={{ borderRadius: 6, padding: "18px 0 14px", background: "radial-gradient(ellipse at 50% 55%, var(--hero-mid) 0%, var(--hero) 55%, var(--hero-lo) 100%)", border: "1px dashed var(--seam-soft)", display: "flex", justifyContent: "center", alignItems: "flex-end" }}>
        <span style={{ marginRight: -10, marginBottom: 4 }}><Bat3 size={72} /></span><Ball3 size={116} /><span style={{ marginLeft: -10, marginBottom: 4 }}><Stumps3 size={72} /></span>
      </div>
      <div>
        <div className="serif" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.05 }}>Run a cricket club. Never touch a delivery.</div>
        <div style={{ fontSize: 15, color: "var(--muted)", marginTop: 8 }}>Build the squad, win auctions, set tactics at over boundaries. Free to play, no paid advantage.</div>
      </div>
      <div style={{ flex: 1 }} />

      {step === "start" ? (
        <div style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, fontSize: 16, fontWeight: 600, cursor: "pointer" }}>
            <input type="checkbox" aria-label="I am 13 or older and accept the Terms of Play and Privacy Notice" aria-describedby="age-note" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} style={{ width: 22, height: 22, flex: "none", accentColor: "var(--pitch)" }} />
            <span>I am 13 or older and accept the <a href="/terms" target="_blank" rel="noopener" style={{ color: "var(--pitch-t)" }}>Terms of Play</a> and <a href="/privacy" target="_blank" rel="noopener" style={{ color: "var(--pitch-t)" }}>Privacy Notice</a></span>
          </label>
          {!ageOk && <div id="age-note" style={{ fontSize: 13, color: "var(--muted)", marginTop: -8 }}>You must be 13 or older to play Boundary. <a href="/cookies" target="_blank" rel="noopener" style={{ color: "var(--pitch-t)" }}>Cookies and ads</a> explains what is kept on this device.</div>}
          {hasGoogle && (<>
          <button className="btn" disabled={busy || !ageOk} onClick={google} aria-label="Continue with Google" style={{ minHeight: 54, fontSize: 16, fontWeight: 700, background: "var(--on-pitch)", color: "var(--paper)", border: "none", borderRadius: 6, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, opacity: busy || !ageOk ? 0.6 : 1 }}>
            <span style={{ width: 22, height: 22, borderRadius: 22, background: "var(--paper)", color: "var(--on-pitch)", fontWeight: 800, fontSize: 13, display: "grid", placeItems: "center" }}>G</span>Continue with Google
          </button>
          <div className="row" style={{ gap: 10, color: "var(--muted)", fontSize: 12 }}><div className="div" style={{ flex: 1 }} />or use email<div className="div" style={{ flex: 1 }} /></div>
          </>)}

          <input aria-label="Email address" aria-invalid={touched && !!emailProblem} aria-describedby="email-note" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={254} placeholder="you@example.com" value={email}
            onChange={(e) => { setEmail(e.target.value); setErr(""); }} onBlur={() => setTouched(true)} onKeyDown={(e) => e.key === "Enter" && emailOk && ageOk && !busy && send()}
            style={{ ...input, borderColor: problemBorder(touched && !!emailProblem) }} />
          <FieldNote id="email-note" problem={touched ? emailProblem : null} hint="We email you a 6-digit code. No password to remember." style={{ marginTop: -6, fontWeight: touched && emailProblem ? 600 : 400 }} />
          <button className="btn p" disabled={busy || !emailOk || !ageOk} onClick={send} style={{ minHeight: 54, fontSize: 16, opacity: busy || !emailOk || !ageOk ? 0.6 : 1 }}>{busy ? "Sending…" : "Email me a code"}</button>
          {hasGuest && <button className="btn g" disabled={busy || !ageOk} onClick={guest} style={{ minHeight: 44, opacity: busy || !ageOk ? 0.6 : 1 }}>Try it as a guest first</button>}
          {hasGuest && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: -6 }}>Guests can build a club and look around. Add an email later to keep it and unlock auctions, trades and leagues.</div>}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontSize: 15 }}>We sent a 6-digit code to <b>{email}</b>.</div>
          <input aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && code.length === 6 && verify()} autoFocus style={{ ...input, letterSpacing: 10, textAlign: "center", fontSize: 24 }} />
          <button className="btn p" disabled={busy || code.length !== 6} onClick={verify} style={{ minHeight: 54, fontSize: 16, opacity: busy || code.length !== 6 ? 0.6 : 1 }}>{busy ? "Checking…" : "Verify and continue"}</button>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button className="btn g" onClick={() => { setStep("start"); setErr(""); }} style={{ minHeight: 44 }}>‹ Change email</button>
            <button className="btn g" disabled={busy || wait > 0} onClick={send} aria-label={wait > 0 ? `Resend code available in ${wait} seconds` : "Resend code"} style={{ minHeight: 44, opacity: wait > 0 ? 0.6 : 1 }}>{wait > 0 ? `Resend in ${wait}s` : "Resend code"}</button>
          </div>
        </div>
      )}
      {err && <ErrText size={14}>{err}</ErrText>}
    </Phone>
  );
}
