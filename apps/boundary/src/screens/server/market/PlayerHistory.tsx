import { api } from "../../../api/client";
import { KV, lakh, useFetched } from "./shared";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** What similar players actually sold for: the median and the middle half of recent prices. A fact, not advice. */
export function PriceGuide({ playerId }: { playerId: string }) {
  const r = useFetched(() => api.typicalPrice(playerId), [playerId]);
  const t = r.data;
  if (r.loading && !t) return <KV k="Recent sales" v="…" />;
  if (!t || t.typical_lakh == null) return <KV k="Recent sales" v={t ? `Not enough sales yet (${t.sample_size} of 3)` : "Unavailable"} />;
  const range = t.low_lakh != null && t.high_lakh != null && t.low_lakh !== t.high_lakh ? `${lakh(t.low_lakh)} to ${lakh(t.high_lakh)}` : null;
  return (
    <>
      <KV k="Recent sales (median)" v={lakh(t.typical_lakh)} />
      {range && <KV k="Most sales between" v={range} />}
      <KV k="Based on" v={`${t.sample_size} similar sale${t.sample_size === 1 ? "" : "s"}${t.window_days ? `, last ${t.window_days} days` : ""}${t.confidence === "low" ? " (few sales, rough guide)" : ""}`} />
    </>
  );
}

/** Public transfer history: clubs and auction prices only. Never bids, bidders or hidden attributes. */
export function TransferHistory({ playerId }: { playerId: string }) {
  const r = useFetched(() => api.playerHistory(playerId), [playerId]);
  const ev = r.data?.events ?? [];
  return (
    <section className="card" aria-label="Transfer history" style={{ padding: "10px 14px", display: "grid", gap: 6 }}>
      <div className="lbl">Transfer history</div>
      {r.loading && !r.data ? <div style={{ color: "var(--muted)", fontSize: 13 }}>Loading…</div>
        : r.error ? <div role="alert" style={{ color: "var(--muted)", fontSize: 13 }}>History didn&apos;t load. {r.error}</div>
        : ev.length === 0 ? <div style={{ color: "var(--muted)", fontSize: 13 }}>No moves recorded yet.</div>
        : <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid" }}>
          {ev.map((e, i) => (
            <li key={`${e.at}-${i}`} className="row" style={{ gap: 10, padding: "8px 0", borderTop: i ? "1px dashed var(--line)" : "none", alignItems: "baseline" }}>
              <span className="num" style={{ fontSize: 12, color: "var(--muted)", minWidth: 86 }}>{day(e.at)}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}>{e.label}{e.club_name ? <>, <b>{e.club_name}</b></> : null}</span>
              {e.price_lakh != null && <span className="num" style={{ fontWeight: 700, fontSize: 14 }}>{lakh(e.price_lakh)}</span>}
            </li>
          ))}
        </ol>}
    </section>
  );
}
