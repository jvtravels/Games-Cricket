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
