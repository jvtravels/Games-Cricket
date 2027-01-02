import { useState } from "react";
import { renameClubAfterModeration } from "../../api/client";
import { Btn } from "../match/common";
import { errMsg } from "./market/shared";

// Shown on Home after a moderator renamed the club for breaking the naming rules (backend moderation, policy
// mod-v1). The owner may choose a new name once; the server applies the same rules as sign-up.
export function RenameNotice({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const v = name.trim();
  const ok = v.length >= 2 && v.length <= 32 && !busy;
  const save = async () => {
    if (!ok) return;
    setBusy(true); setErr(null);
    try { await renameClubAfterModeration(v); onDone(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <section className="raise" aria-labelledby="rename-h" style={{ padding: 12, display: "flex", gap: 10 }}>
      <span aria-hidden style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: "#3D63F5" }} />
      <span style={{ display: "grid", gap: 8, flex: 1, minWidth: 0 }}>
        <span id="rename-h" className="lbl" style={{ color: "#8FB0FF" }}>Choose a new club name</span>
        <span style={{ fontSize: 14, color: "var(--text)" }}>A moderator renamed your club because its name broke the naming rules. You can pick a new name once.</span>
        <label htmlFor="rename-in" style={{ fontSize: 13, color: "var(--muted)" }}>New name, 2 to 32 letters, numbers, spaces and . &apos; &amp; -</label>
        <input id="rename-in" value={name} maxLength={32} autoComplete="off" aria-describedby={err ? "rename-err" : undefined} aria-invalid={!!err}
          onChange={(e) => { setName(e.target.value); setErr(null); }}
          style={{ minHeight: 44, padding: "0 12px", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", fontSize: 16, width: "100%", boxSizing: "border-box" }} />
        {err && <span id="rename-err" role="alert" style={{ fontSize: 13, color: "var(--text)" }}>{err}</span>}
        <Btn label={busy ? "Saving the new club name" : "Save the new club name"} disabled={!ok} onClick={() => void save()}>{busy ? "Saving…" : "Save name"}</Btn>
      </span>
    </section>
  );
}
