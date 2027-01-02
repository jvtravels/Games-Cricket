import { useMemo } from "react";
import { Phone } from "../../ui/kit";
import { PlayerRow } from "../../ui/game";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { KV, fmt, mineOf, roleLine, spoken, useNow } from "./shared";
import type { Listing } from "../../game/types";

function Row({ l, now }: { l: Listing; now: number }) {
  const m = mineOf(l);
  const left = l.endsAt - now;
  const ended = l.status !== "live";
  const chip = m === "leading" ? <span className="chip" style={{ height: 22, fontSize: 12, borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>You are leading</span>
    : m === "outbid" ? <span className="chip" style={{ height: 22, fontSize: 12, background: "var(--ink)", color: "var(--paper)", borderColor: "var(--ink)", fontWeight: 700 }}>You were outbid</span>
    : m === "won" ? <span className="chip" style={{ height: 22, fontSize: 12, borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>Won</span>
    : m === "lost" ? <span className="chip" style={{ height: 22, fontSize: 12 }}>Lost</span> : null;
  return (
    <button type="button" onClick={() => navigate(`bid?l=${l.id}`)} aria-label={`${l.player.name}, ${roleLine(l)}, rating ${l.player.ovr}, ${ended ? "closed" : `closes in ${spoken(left)}`}, ${l.bids ? "current" : "reserve"} price CR ${l.current}`} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
      <PlayerRow n={l.player.name} role={roleLine(l)} ovr={l.player.ovr} h={72}
        sub={<span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <span className="num" style={{ fontSize: 12, color: left < 60_000 && !ended ? "var(--ball-t)" : "var(--muted)" }}>{ended ? "Closed" : `Closes in ${fmt(left)}`}</span>{chip}</span>}
        right={<div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 800 }}>CR {ended && l.finalPrice != null ? l.finalPrice : l.current}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{ended ? "final" : l.bids ? `${l.bids} bid${l.bids === 1 ? "" : "s"}` : "reserve"}</div></div>} />
    </button>
  );
}

export default function Market() {
  const listings = useGame((s) => s.listings);
  const available = useGame((s) => s.cr - s.listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0));
  const now = useNow();
  const live = useMemo(() => listings.filter((l) => l.status === "live" && l.endsAt > now - 1500).sort((a, b) => a.endsAt - b.endsAt), [listings, now]);
  const ended = useMemo(() => listings.filter((l) => l.status === "won" || l.status === "lost").sort((a, b) => b.endsAt - a.endsAt), [listings]);
  const mineCount = listings.filter((l) => l.userMax > 0 && l.status === "live").length;
  return (
    <Phone active="Market" title="Market" sub={`${live.length} live auctions`}>
      <div className="card" style={{ padding: "6px 14px" }}><KV k="Available credits" v={`CR ${available}`} /></div>
      <button type="button" className="btn s" onClick={() => navigate("s11")} style={{ width: "100%" }}>My bids{mineCount ? ` (${mineCount} open)` : ""}</button>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="btn s" onClick={() => navigate("s14")} style={{ flex: 1 }}>Transfers</button>
        <button type="button" className="btn s" onClick={() => navigate("s13")} style={{ flex: 1 }}>My listings</button>
      </div>
      <div role="list" style={{ display: "grid", gap: 12 }}>
        {live.map((l) => <div role="listitem" key={l.id}><Row l={l} now={now} /></div>)}
        {live.length === 0 && <div className="card" style={{ padding: 14, color: "var(--muted)" }}>No live auctions right now. New players are listed in a moment.</div>}
      </div>
      {ended.length > 0 && <>
        <div className="div" />
        <div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Just ended</div>
        <div role="list" style={{ display: "grid", gap: 12 }}>{ended.map((l) => <div role="listitem" key={l.id}><Row l={l} now={now} /></div>)}</div>
      </>}
    </Phone>
  );
}
