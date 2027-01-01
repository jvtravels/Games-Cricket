import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { scoutApi, type ScoutOffer } from "../../api/scout";
import { useServer } from "../../api/server";

const lakh = (n: number) => (n >= 100 ? `₹${(n / 100).toFixed(n % 100 ? 2 : 0)} Cr` : `₹${n} L`);
const days = (s: number) => (s >= 86400 ? `${Math.ceil(s / 86400)} days` : `${Math.max(1, Math.ceil(s / 3600))} hours`);

/** One young-talent offer per 28-day cycle. Shows exact current skills and a potential range only.
 *  Hidden while the server flag is off (the call 404s). */
export function ScoutCard() {
  const [o, setO] = useState<ScoutOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const reload = async () => { try { setO((await scoutApi.offer()).offer); } catch { setO(null); } };
  useEffect(() => { let on = true; scoutApi.offer().then((r) => { if (on) setO(r.offer); }, () => { if (on) setO(null); }); return () => { on = false; }; }, []);
  if (!o) return null;

  const answer = async (yes: boolean) => {
    setBusy(true); setNote(null);
    try {
      if (yes) { await scoutApi.accept(o.id); await useServer.getState().refreshHome(); setNote(`${o.name} has joined your squad.`); }
      else { await scoutApi.decline(o.id); setNote("Offer declined. Nothing was charged."); }
    } catch (e) { setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again."); }
    finally { setBusy(false); await reload(); }
  };

  const open = o.status === "offered";
  return (
    <section className="card" aria-label="Young talent scout" style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="lbl">Young talent scout</div>
      <div style={{ fontSize: 16 }}>{o.name}, {o.age} · {o.role}</div>
      <div style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
        Rating {o.rating} now · batting {o.batting} · bowling {o.bowling} · fielding {o.fielding}
      </div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        Potential is somewhere between {o.potential_low} and {o.potential_high}. It is an estimate, not a promise.
      </div>
      {open ? (
        <>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Sign for {lakh(o.price_lakh)}. Offer ends in {days(o.expires_in_seconds)}. Declining is free, and there is one offer per cycle.</div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn" style={{ minHeight: 44 }} disabled={busy} onClick={() => void answer(true)}>{busy ? "Working…" : `Sign for ${lakh(o.price_lakh)}`}</button>
            <button type="button" className="btn s" style={{ minHeight: 44 }} disabled={busy} onClick={() => void answer(false)}>Decline</button>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 13, color: "var(--muted)" }}>
          {o.status === "accepted" ? "Signed." : o.status === "declined" ? "Declined." : "This offer expired."} The next offer opens in {days(o.next_cycle_in_seconds)}.
        </div>
      )}
      {note ? <div role="status" style={{ fontSize: 13, color: "var(--muted)" }}>{note}</div> : null}
    </section>
  );
}
