import { useState } from "react";
import { navigate } from "../../../nav";
import { leagueApi } from "../../../api/client";
import { errText } from "./shared";

/** One tap: a private 6-club league where computer-run host clubs take the other five seats, so it starts in
 *  10 minutes. No season money is paid in a league with host clubs, and the manager is told so. */
export function PlayNowButton({ kind = "p" }: { kind?: "p" | "s" }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try { await leagueApi.playNow(); navigate("leagues"); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <button type="button" className={`btn ${kind}`} disabled={busy} aria-busy={busy} onClick={go} style={{ width: "100%", opacity: busy ? 0.6 : 1 }}>
        {busy ? "Setting up your league…" : "Play now, no waiting"}
      </button>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>
        Starts in 10 minutes. Five host clubs run by the game fill the other seats. Host leagues pay no season prize money.
      </div>
      {err && <div role="alert" style={{ fontSize: 13, color: "var(--danger, #D93A26)" }}>{err}</div>}
    </div>
  );
}
