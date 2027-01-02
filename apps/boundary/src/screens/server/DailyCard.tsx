import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { dailyApi, type DailyStatus } from "../../api/daily";
import { useServer } from "../../api/server";

const hours = (s: number) => `${Math.max(1, Math.ceil(s / 3600))} hour${s > 3600 ? "s" : ""}`;

/** Daily Coins with a 7-day streak. Hidden while the server flag is off (the status call 404s). */
export function DailyCard() {
  const [st, setSt] = useState<DailyStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(async () => { try { setSt(await dailyApi.status()); } catch { setSt(null); } }, []);
  useEffect(() => { let on = true; dailyApi.status().then((r) => { if (on) setSt(r); }, () => { if (on) setSt(null); }); return () => { on = false; }; }, []);
  if (!st) return null;

  const claim = async () => {
    setBusy(true); setNote(null);
    try {
      const r = await dailyApi.claim();
      setNote(`${r.amount_coins} Coins added. Streak: day ${r.streak}.`);
      await useServer.getState().refreshHome();
    } catch (e) { setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again."); }
    finally { setBusy(false); await load(); }
  };

  return (
    <section className="card" aria-label="Daily reward" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="lbl">Daily reward</div>
      <div style={{ fontSize: 14 }}>{st.available ? `Claim ${st.amount_coins} Coins. Current streak: ${st.streak} day${st.streak === 1 ? "" : "s"}. A missed day resets it.` : `Claimed today. Streak: ${st.streak}. Next reward in about ${hours(st.next_in_seconds)}.`}</div>
      {st.available ? <button type="button" className="btn" style={{ minHeight: 44 }} disabled={busy} onClick={() => void claim()}>{busy ? "Claiming…" : `Claim ${st.amount_coins} Coins`}</button> : null}
      {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
    </section>
  );
}
