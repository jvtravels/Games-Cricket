import { useState } from "react";
import { navigate } from "../../nav";
import { api, type Auction } from "../../api/client";
import { useServer } from "../../api/server";
import { PlayerRow } from "../../ui/game";
import { Chip, fmt, lakh, mineChip, spoken, useFetched, useServerClock } from "../server/market/shared";
import { Desk, Err, Loading, Muted, Panel, Stat } from "./parts";

function Card({ a, now }: { a: Auction; now: number }) {
  const left = Date.parse(a.end_at) - now;
  const open = a.status === "open" && left > 0;
  const chip = mineChip(a);
  const p = a.player;
  return (
    <button type="button" onClick={() => navigate(`bid?l=${a.id}`)}
      aria-label={`${p.name}, ${p.role}, ${p.age}, rating ${p.rating}, ${open ? `closes in ${spoken(left)}` : "closed"}, ${a.bid_count ? "current" : "reserve"} price ${lakh(a.current_price_lakh)}`}
      style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
      <PlayerRow n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={76}
        sub={<span className="row" style={{ gap: 6, flexWrap: "wrap" }}><span className="num" style={{ fontSize: 12, color: open && left < 60_000 ? "var(--ball-t)" : "var(--muted)" }}>{open ? `Closes in ${fmt(left)}` : "Closed"}</span>{chip && <Chip c={chip} />}</span>}
        right={<div className="num" style={{ textAlign: "right" }}><div style={{ fontWeight: 800 }}>{lakh(a.current_price_lakh)}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{a.bid_count ? `${a.bid_count} bid${a.bid_count === 1 ? "" : "s"}` : "reserve"}</div></div>} />
    </button>
  );
}

export function DesktopMarket() {
  const wallet = useServer((s) => s.wallet);
  const clock = useServerClock();
  const [role, setRole] = useState("All");
  const [more, setMore] = useState<Auction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [moreErr, setMoreErr] = useState<string | null>(null);
  const page = useFetched(() => api.auctions({ limit: 24 }), [], 5000, true, (r) => { if (r.items[0]) clock.sync(r.items[0].server_time); setCursor((c) => (more.length ? c : r.next_cursor)); });
  const mine = useFetched(() => api.myBids(), [], 10000);
  const all = [...(page.data?.items ?? []), ...more.filter((m) => !page.data?.items.some((i) => i.id === m.id))].filter((a) => a.status === "open");
  const ROLES = ["All", ...Array.from(new Set(all.map((a) => a.player.role))).sort()];
  const shown = all.filter((a) => role === "All" || a.player.role === role);
  const myOpen = (mine.data ?? []).filter((a) => a.status === "open");
  const leading = myOpen.filter((a) => a.i_am_leading).length;
  const loadMore = async () => {
    if (!cursor) return;
    setBusy(true); setMoreErr(null);
    try { const r = await api.auctions({ cursor, limit: 24 }); setMore((m) => [...m, ...r.items]); setCursor(r.next_cursor); }
    catch (e) { setMoreErr(e instanceof Error ? e.message : "Couldn't load more."); }
    finally { setBusy(false); }
  };
  const now = clock.now();
  return (
    <Desk active="Market">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", gap: 24, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 16, alignContent: "start", minWidth: 0 }}>
          <div><h1 className="serif" style={{ margin: 0, fontSize: 40 }}>Market</h1><Muted>{page.data ? `${all.length} live auction${all.length === 1 ? "" : "s"}, peer to peer` : ""}</Muted></div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }} role="group" aria-label="Filter by role">
            {ROLES.map((r) => <button type="button" key={r} className={role === r ? "btn p" : "btn s"} aria-pressed={role === r} style={{ minHeight: 44, padding: "0 14px", fontSize: 13 }} onClick={() => setRole(r)}>{r}</button>)}
          </div>
          {page.loading && !page.data && <Loading what="the market" />}
          {page.error && !page.data && <Err message={page.error} onRetry={() => void page.reload()} />}
          {page.data && (
            <div role="list" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {shown.map((a) => <div role="listitem" key={a.id}><Card a={a} now={now} /></div>)}
              {shown.length === 0 && <div className="card" style={{ padding: 16, gridColumn: "1 / -1", color: "var(--muted)" }}>No live auctions{role === "All" ? "" : ` for ${role}`} right now. New players are listed regularly, check back soon.</div>}
            </div>
          )}
          {page.error && page.data && <div role="alert" style={{ fontSize: 13, color: "var(--ball-t)" }}>{page.error} Showing the last loaded list.</div>}
          {cursor && <button type="button" className="btn s" disabled={busy} onClick={() => void loadMore()} style={{ justifySelf: "center", minWidth: 220 }}>{busy ? "Loading…" : "Show more"}</button>}
          {moreErr && <div role="alert" style={{ fontSize: 13, color: "var(--ball-t)" }}>{moreErr}</div>}
        </div>
        <aside style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
          <Panel raised title="Your bids">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Stat l="Available purse" v={wallet ? lakh(wallet.purse_available) : "…"} s={wallet && wallet.purse_reserved > 0 ? `Held ${lakh(wallet.purse_reserved)}` : undefined} />
              <Stat l="Open bids" v={mine.data ? myOpen.length : "…"} s={mine.data ? `${leading} leading` : undefined} />
            </div>
            {mine.error && <Muted>{mine.error}</Muted>}
            {myOpen.slice(0, 5).map((a) => (
              <button type="button" key={a.id} onClick={() => navigate(`bid?l=${a.id}`)} className="row" style={{ all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", fontSize: 14 }}>
                <span style={{ fontWeight: 700 }}>{a.player.name}</span>{(() => { const c = mineChip(a); return c ? <Chip c={c} /> : null; })()}
              </button>
            ))}
          </Panel>
          <Panel title="Manage">
            <button type="button" className="btn s" onClick={() => navigate("s11")}>My bids</button>
            <button type="button" className="btn s" onClick={() => navigate("s13")}>My listings</button>
            <button type="button" className="btn s" onClick={() => navigate("s12")}>Sell a player</button>
            <Muted>You pay one step above the runner-up, never more than your private maximum.</Muted>
          </Panel>
        </aside>
      </div>
    </Desk>
  );
}
