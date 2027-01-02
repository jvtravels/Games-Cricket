import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../../api/client";
import { adsApi, type AdsStatus, type RewardCurrency } from "../../../api/ads";
import { getAdProvider } from "../../../ads/provider";
import { useServer } from "../../../api/server";
import { formatMoney } from "../../../money";

/** A purse amount in the player's chosen currency (display only; see src/money.ts). */
const lakh = (n: number) => formatMoney(n);
const label = (c: RewardCurrency, n: number) => (c === "purse" ? lakh(n) : `${n} Coins`);
// The wait countdown runs from when the status arrived, so the time is taken with the response, outside render.
const fetchStatus = async () => { const s = await adsApi.status(); return { s, at: Date.now() }; };

/** Optional bonus. Hidden unless the server flag is on AND an ad provider is configured, and never
 *  rendered on a live screen. `currencies` is limited by the placement the server allows. */
export function RewardCard({ placement, currencies, onGranted }: { placement: string; currencies: RewardCurrency[]; onGranted?: () => void }) {
  const [st, setSt] = useState<AdsStatus | null>(null);
  const [busy, setBusy] = useState<RewardCurrency | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [loadedAt, setLoadedAt] = useState(() => Date.now());
  const provider = getAdProvider();

  const load = useCallback(async () => {
    try { const r = await fetchStatus(); setSt(r.s); setLoadedAt(r.at); } catch { setSt(null); }  // off, not configured or offline: stay hidden
  }, []);
  useEffect(() => {
    if (!provider) return;
    let live = true;
    fetchStatus().then((r) => { if (live) { setSt(r.s); setLoadedAt(r.at); } }, () => { if (live) setSt(null); });
    return () => { live = false; };
  }, [provider]);

  const waitLeft = st ? Math.max(0, st.wait_seconds - Math.floor((now - loadedAt) / 1000)) : 0;
  useEffect(() => {
    if (waitLeft <= 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waitLeft > 0]);  // eslint-disable-line react-hooks/exhaustive-deps

  if (!provider || !st || dismissed) return null;
  const options = currencies.filter((c) => st[c].placements.includes(placement));
  if (options.length === 0) return null;
  // Not eligible yet (new account, no match played) or blocked: say why once instead of offering videos.
  const locked = st.eligible === false ? (st.ineligible_message ?? "Bonus videos are not available right now.") : null;

  const watch = async (c: RewardCurrency) => {
    setBusy(c); setNote(null);
    try {
      const offer = await adsApi.offer(c, placement);
      const r = await provider.show(offer);
      if (r === "completed") {
        setNote("Thanks. Your reward is being added.");
        // The server grants it when the network confirms, which can take a few seconds: keep checking.
        const before = st[c].used_cycle;
        let granted = false;
        for (let i = 0; i < 15 && !granted; i++) {
          await new Promise((res) => setTimeout(res, 2000));
          try { const r = await fetchStatus(); setSt(r.s); setLoadedAt(r.at); granted = r.s[c].used_cycle > before; } catch { /* keep trying */ }
        }
        await useServer.getState().refreshHome();
        if (granted) onGranted?.();
        setNote(granted ? null : "Still confirming with the video network. Your balance updates when it does.");
      } else if (r === "failed") setNote("The video could not play. Nothing was charged. Try again later.");
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
      await load();
    } finally { setBusy(null); }
  };

  return (
    <section className="card" aria-label="Optional bonus" style={{ padding: 14, display: "grid", gap: 10, borderTop: "3px dashed var(--bail)" }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Earn a bonus</div>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Hide this offer" style={{ minHeight: 48, minWidth: 48, background: "none", border: 0, color: "var(--muted)", fontSize: 14 }}>Hide</button>
      </div>
      <div style={{ fontSize: 14, color: "var(--muted)" }}>Optional. Watch one short video and pick a reward. You can keep playing without it.</div>
      {locked && <div role="status" style={{ fontSize: 14 }}>{locked}</div>}
      {!locked && options.map((c) => {
        const s = st[c];
        const wait = waitLeft > 0;
        const off = busy !== null || !s.available || wait;
        return (
          <div key={c} className="row" style={{ justifyContent: "space-between", gap: 8, alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 700 }}>{label(c, s.amount)}</div>
              <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>
                {s.available ? `${s.used_today} of ${s.per_day} today` : st.paused ? "Paused for today. Back tomorrow." : "Limit reached. Back tomorrow."}
              </div>
            </div>
            <button type="button" className="btn s" disabled={off} onClick={() => void watch(c)} style={{ minHeight: 48 }}
              aria-label={`Watch a video to earn ${label(c, s.amount)}`}>
              {busy === c ? "Loading…" : wait && s.available ? `Wait ${waitLeft}s` : "Watch video"}
            </button>
          </div>
        );
      })}
      {note && <div role="status" style={{ fontSize: 14 }}>{note}</div>}
    </section>
  );
}
