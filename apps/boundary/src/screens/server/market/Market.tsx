import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api, type Auction } from "../../../api/client";
import { useServer } from "../../../api/server";
import { AuctionRow } from "./AuctionRow";
import { KV, State, lakh, useFetched, useServerClock } from "./shared";

export function ServerMarket() {
  const wallet = useServer((s) => s.wallet);
  const clock = useServerClock();
  const [role, setRole] = useState("All");
  const [more, setMore] = useState<Auction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [moreErr, setMoreErr] = useState<string | null>(null);
  const page = useFetched(async () => {
    const r = await api.auctions({ limit: 20 });
    return r;
  }, [], 5000, true, (r) => { if (r.items[0]) clock.sync(r.items[0].server_time); setCursor((c) => (more.length ? c : r.next_cursor)); });
  const mine = useFetched(() => api.myBids(), [], 10000);
  const items = [...(page.data?.items ?? []), ...more.filter((m) => !page.data?.items.some((i) => i.id === m.id))]
    .filter((a) => a.status === "open")
    ;
  const ROLES = ["All", ...Array.from(new Set([...(page.data?.items ?? []), ...more].map((a) => a.player.role))).sort()];
  const shown = items.filter((a) => role === "All" || a.player.role === role);
  const openBids = (mine.data ?? []).filter((a) => a.status === "open").length;
  const loadMore = async () => {
    if (!cursor) return;
    setBusy(true); setMoreErr(null);
    try { const r = await api.auctions({ cursor, limit: 20 }); setMore((m) => [...m, ...r.items]); setCursor(r.next_cursor); }
    catch (e) { setMoreErr(e instanceof Error ? e.message : "Couldn't load more."); }
    finally { setBusy(false); }
  };
  const now = clock.now();
  return (
    <Phone active="Market" title="Market" sub={page.data ? `${items.length} live auction${items.length === 1 ? "" : "s"}` : ""}>
      <div className="card" style={{ padding: "6px 14px" }}><KV k="Available purse" v={wallet ? lakh(wallet.purse_available) : "…"} /></div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn s" style={{ flex: 1 }} onClick={() => navigate("s11")}>My bids{openBids ? ` (${openBids} open)` : ""}</button>
        <button type="button" className="btn s" style={{ flex: 1 }} onClick={() => navigate("s13")}>My listings</button>
        <button type="button" className="btn s" style={{ flex: 1 }} onClick={() => navigate("s12")}>Sell</button>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap" }} role="group" aria-label="Filter by role">
        {ROLES.map((r) => <button type="button" key={r} className={role === r ? "btn p" : "btn s"} aria-pressed={role === r} style={{ minHeight: 44, padding: "0 12px", fontSize: 13 }} onClick={() => setRole(r)}>{r}</button>)}
      </div>
      {page.loading && !page.data && <div style={{ color: "var(--muted)" }}>Loading the market…</div>}
      {page.error && !page.data && <State tone="err" icon="clock" label="Couldn't load" title="The market didn't load">{page.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void page.reload()}>Try again</button></div></State>}
      {page.data && (
        <div role="list" style={{ display: "grid", gap: 12 }}>
          {shown.map((a) => <div role="listitem" key={a.id}><AuctionRow a={a} now={now} /></div>)}
          {shown.length === 0 && <div className="card" style={{ padding: 14, color: "var(--muted)" }}>No live auctions{role === "All" ? "" : ` for ${role}`} right now. New players are listed regularly, check back soon.</div>}
        </div>
      )}
      {page.error && page.data && <div role="alert" style={{ fontSize: 13, color: "var(--ball-t)" }}>{page.error} Showing the last loaded list.</div>}
      {cursor && <button type="button" className="btn s" style={{ width: "100%" }} disabled={busy} onClick={() => void loadMore()}>{busy ? "Loading…" : "Show more"}</button>}
      {moreErr && <div role="alert" style={{ fontSize: 13, color: "var(--ball-t)" }}>{moreErr}</div>}
    </Phone>
  );
}
