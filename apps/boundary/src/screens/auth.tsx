import { useEffect, useState } from "react";
import { Phone, ErrText, sectionHeading } from "../ui/kit";
import { FieldNote, problemBorder } from "../ui/field";
import { navigate } from "../nav";
import { useGame } from "../store";
import { API_ENABLED } from "../api/client";
import { signOutAndForget, useServer } from "../api/server";
import { googleEnabled, googleSignIn, guestEnabled, guestSignIn, sendCode, verifyCode } from "../auth";
import { accountApi } from "../api/account";
import { confirmAgeNow, rememberAgeConfirmed } from "../api/age";
import { checkEmail } from "../validate";
import { GoogleMark } from "../ui/GoogleMark";
import { WELCOME_BG } from "../ui/welcomeBg";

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
  // Owner direction 2027-01-02: no tick box; tapping a sign-in button under the "you confirm you are 13 or older" line is the confirmation.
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
  // The start buttons always look ready (like the reference); a tap that is missing something says what.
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
    if (step === "start") { setTouched(true); if (!emailOk) return }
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
    <Phone active="" noTabs backdrop={WELCOME_BG}>
      <div style={{ textAlign: "center", paddingTop: 6 }}>
        <div className="serif" style={{ fontSize: "clamp(40px, 13vw, 52px)", lineHeight: 1, fontStyle: "italic", fontWeight: 800, letterSpacing: "0.01em", textTransform: "uppercase", color: "var(--ink)" }}>Boundary</div>
      </div>
      <div aria-hidden style={{ flex: 1, minHeight: 150 }} />
      <h1 className="serif" style={{ margin: 0, textAlign: "center", fontStyle: "italic", fontSize: "clamp(22px, 7vw, 28px)", lineHeight: 1.15, ...sectionHeading, fontWeight: 700 }}>Build your team.<br />Outthink your rivals.</h1>

      {step === "start" ? (
        <div style={{ display: "grid", gap: 14, paddingTop: 8 }}>
          <label htmlFor="welcome-email" style={{ fontSize: 15, fontWeight: 600 }}>Email address</label>
          <div style={{ position: "relative", marginTop: -6 }}>
            <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", left: 14, top: 15 }}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5l8.5 6.500 8.500-6.500" /></svg>
            <input id="welcome-email" aria-label="Email address" aria-invalid={touched && !!emailProblem} aria-describedby="email-note" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={254} placeholder="Enter your email address" value={email}
              onChange={(e) => { setEmail(e.target.value); setErr(""); }} onBlur={() => setTouched(true)} onKeyDown={(e) => e.key === "Enter" && !busy && send()}
              style={{ ...input, paddingLeft: 50, background: "transparent", borderRadius: 0, border: "1px solid #9AA8BD", borderColor: problemBorder(touched && !!emailProblem) }} />
          </div>
          <FieldNote id="email-note" problem={touched ? emailProblem : null} style={{ marginTop: -6, minHeight: 0, fontWeight: touched && emailProblem ? 600 : 400 }} />
          <button className="btn p chev" disabled={busy} onClick={send} style={{ minHeight: 54, fontSize: 16 }}>{busy ? "Sending…" : "Continue with email"}</button>
          {hasGoogle && (<>
          <div className="row" style={{ gap: 14, color: "var(--muted)", fontSize: 14, fontWeight: 600 }}><div style={{ flex: 1, borderTop: "1px solid #5F8398" }} />OR<div style={{ flex: 1, borderTop: "1px solid #5F8398" }} /></div>
          <button className="btn" disabled={busy} onClick={google} aria-label="Continue with Google" style={{ minHeight: 54, fontSize: 16, fontWeight: 700, background: "#FFFFFF", color: "#1F1F1F", border: "none", borderRadius: 0, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
            <GoogleMark />Continue with Google
          </button>
          </>)}
          
          <p style={{ margin: "0 auto", textAlign: "center", fontSize: 12, lineHeight: 1.5, color: "var(--muted)" }}>By continuing, you confirm you are 13+ and agree to our<br /><a href="/terms" target="_blank" rel="noopener" style={{ color: "#08D5EC", textDecoration: "underline" }}>Terms of Service</a> and <a href="/privacy" target="_blank" rel="noopener" style={{ color: "#08D5EC", textDecoration: "underline" }}>Privacy Policy</a>.</p>
          {hasGuest && <button className="btn g" disabled={busy} onClick={guest} style={{ minHeight: 44 }}>Try it as a guest first</button>}
          {hasGuest && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: -6 }}>Guests can build a team and look around. Add an email later to keep it and unlock auctions, trades and leagues.</div>}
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
