import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { grantsApi, type GrantStatus } from "../../api/grants";
import { useServer } from "../../api/server";
import { formatMoney } from "../../money";

/** A purse amount in the player's chosen currency (display only; see src/money.ts). */
const lakh = (n: number) => formatMoney(n);
const days = (s: number) => (s >= 86400 ? `${Math.ceil(s / 86400)} days` : `${Math.max(1, Math.ceil(s / 3600))} hours`);

/** Free purse top-up, once per 28-day cycle. Hidden while the server flag is off (the status call 404s). */
export function GrantCard() {
  const [st, setSt] = useState<GrantStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(async () => { try { setSt(await grantsApi.status()); } catch { setSt(null); } }, []);
  useEffect(() => { let on = true; grantsApi.status().then((r) => { if (on) setSt(r); }, () => { if (on) setSt(null); }); return () => { on = false; }; }, []);
  if (!st) return null;

  const claim = async () => {
    setBusy(true); setNote(null);
    try {
      const r = await grantsApi.claim();
      setNote(`${lakh(r.amount_lakh)} added to your purse.`);
      await useServer.getState().refreshHome();
    } catch (e) { setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again."); }
    finally { setBusy(false); await load(); }
  };

  return (
    <section className="card" aria-label="Cycle grant" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="lbl">Cycle grant</div>
      <div style={{ fontSize: 14 }}>{st.available ? `Claim ${lakh(st.amount_lakh)} of purse. One claim per 28-day cycle; a missed cycle does not carry over.` : `Claimed for this cycle. The next one opens in ${days(st.next_cycle_in_seconds)}.`}</div>
      {st.available ? <button className="btn p" disabled={busy} onClick={() => void claim()}>{busy ? "Claiming…" : `Claim ${lakh(st.amount_lakh)}`}</button> : null}
      {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
    </section>
  );
}
