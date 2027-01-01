import { useState } from "react";
import { api } from "../../../api/client";
import { errMsg } from "./shared";

// Watch toggle. The server decides: the star only flips after it answers, so a refused watch (closed auction, full list) never looks saved.
export function WatchBtn({ id, watched, name, big = false, onChange }: { id: string; watched: boolean; name: string; big?: boolean; onChange?: (w: boolean) => void }) {
  // The server's latest answer wins until the parent's data catches up (a newer prop replaces it).
  const [mine, setMine] = useState<{ from: boolean; to: boolean } | null>(null);
  const on = mine && mine.from === watched ? mine.to : watched;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const flip = async () => {
    setBusy(true); setErr(null);
    try { const r = on ? await api.unwatch(id) : await api.watch(id); setMine({ from: watched, to: r.watched }); onChange?.(r.watched); }
    catch (e) { setErr(errMsg(e)); }
    finally { setBusy(false); }
  };
  const s = big ? 22 : 20;
  return (
    <span style={{ display: "inline-grid", justifyItems: "center", position: "relative", zIndex: 2 }}>
      <button type="button" aria-pressed={on} disabled={busy} onClick={(e) => { e.stopPropagation(); void flip(); }}
        aria-label={on ? `Stop watching ${name}` : `Watch ${name}`}
        className={big ? "btn s" : undefined}
        style={big ? { minHeight: 44, gap: 6, color: on ? "var(--pitch-t)" : "var(--ink)" } : { all: "unset", cursor: "pointer", width: 44, height: 44, display: "grid", placeItems: "center", color: on ? "var(--pitch-t)" : "var(--muted)", borderRadius: 6 }}>
        <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" /></svg>
        {big && (busy ? "Saving…" : on ? "Watching" : "Watch")}
      </button>
      {err && <span role="alert" style={{ fontSize: 12, color: "var(--ball-t)", maxWidth: 200, textAlign: "center" }}>{err}</span>}
    </span>
  );
}

// "Remind me before it ends" for one watched auction. Like the star, it only shows the new setting once the server has saved it.
export function ReminderSwitch({ id, on: given, name }: { id: string; on: boolean; name: string }) {
  const [mine, setMine] = useState<{ from: boolean; to: boolean } | null>(null);
  const on = mine && mine.from === given ? mine.to : given;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const flip = async () => {
    setBusy(true); setErr(null);
    try { const r = await api.watch(id, !on); setMine({ from: given, to: r.ending_alert }); }
    catch (e) { setErr(errMsg(e)); }
    finally { setBusy(false); }
  };
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={() => void flip()}
        aria-label={`Remind me 10 minutes before the ${name} auction ends`}
        style={{ all: "unset", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "0 12px", borderRadius: 6, border: "1px dashed var(--line)" }}>
        <span aria-hidden style={{ width: 36, height: 20, boxSizing: "border-box", borderRadius: 10, flex: "none", position: "relative", background: on ? "var(--pitch)" : "transparent", border: on ? "1px solid var(--pitch)" : "1px solid var(--muted)", transition: "background .15s" }}>
          <span style={{ position: "absolute", top: 1, left: on ? 17 : 1, width: 16, height: 16, borderRadius: 8, background: on ? "#fff" : "var(--muted)", transition: "left .15s" }} />
        </span>
        <span style={{ fontSize: 13 }}>{busy ? "Saving…" : on ? "Reminder on: 10 minutes before it ends" : "No reminder before it ends"}</span>
      </button>
      {err && <span role="alert" style={{ fontSize: 12, color: "var(--ball-t)" }}>{err}</span>}
    </div>
  );
}
