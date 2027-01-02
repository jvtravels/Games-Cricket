import { useState } from "react";
import { accountApi } from "../../api/account";
import { LEGAL_VERSION } from "../../legal/content";
import { errMsg } from "./market/shared";

/** consent-v1: shown on Home when the player has not accepted the current Terms of Play and Privacy Notice (an
 * account made before they existed, or after a new version). Non-blocking; cobalt, never coral or amber. */
export function LegalNotice({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const accept = async () => {
    setBusy(true); setErr(null);
    try { await accountApi.acceptLegal(LEGAL_VERSION); onDone(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <section className="raise" role="status" aria-label="Updated terms" style={{ padding: 12, display: "flex", gap: 10 }}>
      <span aria-hidden style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: "#3D63F5" }} />
      <span style={{ display: "grid", gap: 6, flex: 1 }}>
        <span className="lbl" style={{ color: "#8FB0FF" }}>Terms and privacy</span>
        <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>Please read and accept our Terms of Play and Privacy Notice.</span>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          They explain the play-money rules, what we collect and how ads will work. Read the <a href="/terms" target="_blank" rel="noopener" style={{ color: "#8FB0FF" }}>Terms of Play</a>, <a href="/privacy" target="_blank" rel="noopener" style={{ color: "#8FB0FF" }}>Privacy Notice</a> and <a href="/cookies" target="_blank" rel="noopener" style={{ color: "#8FB0FF" }}>Cookies and ads</a>.
        </span>
        <button className="btn p" disabled={busy} onClick={() => void accept()} style={{ minHeight: 44, opacity: busy ? 0.6 : 1 }}>{busy ? "Saving…" : "I accept"}</button>
        {err && <span role="alert" style={{ fontSize: 12, color: "var(--err)" }}>{err}</span>}
      </span>
    </section>
  );
}
