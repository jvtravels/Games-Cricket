import { useEffect, useState } from "react";
import { api, type WalletTx } from "../../api/client";
import { navigate } from "../../nav";

const lakh = (n: number) => { const a = Math.abs(n); return a >= 100 ? `₹${(a / 100).toFixed(a % 100 ? 2 : 0)} Cr` : `₹${a} L`; };
const amt = (t: WalletTx, n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${t.currency === "purse" ? lakh(n) : `${Math.abs(n)} Coins`}`;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
type Filter = "all" | "purse" | "coins";

/** The club's own ledger, newest first. Each row is one journal transaction: the change to what is
 *  available, and separately what moved into or out of reserve for a live bid or trade. */
const SR = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;

export function WalletHistory() {
  const [filter, setFilter] = useState<Filter>("all");
  const [items, setItems] = useState<WalletTx[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [nonce, setNonce] = useState(0);
  const errText = (e: unknown) => (e instanceof Error ? e.message : "Couldn't load transactions.");
  const restart = (f: Filter) => { setFilter(f); setBusy(true); setErr(""); setNonce((n) => n + 1); };
  // First page: reloads whenever the filter changes or the user retries. State is set only in the callback.
  useEffect(() => {
    let on = true;
    api.walletTx({ currency: filter === "all" ? undefined : filter })
      .then((p) => { if (on) { setItems(p.items); setNext(p.next_cursor); setBusy(false); } })
      .catch((e: unknown) => { if (on) { setErr(errText(e)); setBusy(false); } });
    return () => { on = false; };
  }, [filter, nonce]);
  const more = async () => {
    if (!next) return;
    setBusy(true); setErr("");
    try { const p = await api.walletTx({ currency: filter === "all" ? undefined : filter, cursor: next }); setItems((o) => [...o, ...p.items]); setNext(p.next_cursor); }
    catch (e) { setErr(errText(e)); }
    setBusy(false);
  };
  return (
    <section className="card" aria-label="Transactions" style={{ padding: "10px 14px", display: "grid", gap: 8 }}>
      <div className="row" style={{ gap: 8, justifyContent: "space-between", flexWrap: "wrap" }}>
        <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>Transactions</div>
        <div className="row" role="group" aria-label="Show" style={{ gap: 4 }}>
          {(["all", "purse", "coins"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? "btn p" : "btn s"} style={{ minHeight: 44, padding: "0 12px", fontSize: 13 }} onClick={() => restart(f)}>{f === "all" ? "All" : f === "purse" ? "Purse" : "Coins"}</button>
          ))}
        </div>
      </div>
      {err && <div role="alert" style={{ color: "var(--err)", fontSize: 13 }}>{err} <button type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => restart(filter)}>Try again</button></div>}
      {!err && !busy && items.length === 0 && <div style={{ color: "var(--muted)", fontSize: 13 }}>No transactions yet.</div>}
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((t, i) => {
          const open = t.ref && (t.source === "auction" ? () => navigate(`bid?l=${t.ref}`) : null);
          const body = (
            <>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{t.label}</div>
                <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{when(t.at)}{t.reserved_delta !== 0 ? `, reserve ${amt(t, t.reserved_delta)}` : ""}</div>
              </div>
              <div className="num" style={{ fontWeight: 800, fontSize: 15, color: t.currency === "coins" ? "var(--bail)" : "var(--text)" }}>{t.available_delta !== 0 ? amt(t, t.available_delta) : "—"}</div>
            </>
          );
          const style = { display: "flex", gap: 10, alignItems: "center", padding: "10px 0", borderTop: i ? "1px dashed var(--line)" : "none" } as const;
          return (
            <li key={t.id}>
              {open ? <button type="button" onClick={open} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", minHeight: 44, position: "relative", ...style }}>{body}<span style={SR}>, open auction</span></button>
                : <div style={style}>{body}</div>}
            </li>
          );
        })}
      </ol>
      {next && <button type="button" className="btn s" disabled={busy} style={{ minHeight: 44 }} onClick={() => void more()}>{busy ? "Loading…" : "Show older"}</button>}
      {busy && items.length === 0 && !err && <div role="status" style={{ color: "var(--muted)", fontSize: 13 }}>Loading transactions…</div>}
    </section>
  );
}
