import { Phone } from "../../ui/kit";
import { PlayerRow } from "../../ui/game";
import { Ico } from "../../ui/art";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { BackBtn, KV, fmt, mineOf, roleLine, useNow } from "./shared";

export default function MyBids() {
  const listings = useGame((s) => s.listings);
  const cr = useGame((s) => s.cr);
  const now = useNow();
  const rows = listings.filter((l) => l.userMax > 0).sort((a, b) => (a.status === "live" ? 0 : 1) - (b.status === "live" ? 0 : 1) || a.endsAt - b.endsAt);
  const reserved = listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0);
  const label = { leading: "Leading", outbid: "Outbid", won: "Won", lost: "Lost", none: "" } as const;
  return (
    <Phone active="Market" title="My bids" sub={`${rows.length} bid${rows.length === 1 ? "" : "s"}`}>
      <BackBtn label="market" onClick={() => navigate("market")} />
      <div className="raise glow" style={{ padding: 14 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div><div className="lbl">Reserved for open bids</div><div className="serif num" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>CR {reserved}</div></div>
          <div style={{ textAlign: "right" }}><div className="lbl">Spendable</div><div className="num" style={{ fontWeight: 800, fontSize: 18 }}>CR {cr - reserved}</div></div>
        </div>
        <div className="div" style={{ margin: "10px 0 8px" }} />
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Coins are never reserved for bids. Reserved credits return when you are outbid.</div>
      </div>
      {rows.length === 0 && <div className="card" style={{ padding: 14 }}><KV k="Open bids" v="None yet" /><div style={{ fontSize: 14, color: "var(--muted)" }}>Pick a live auction in the market and set your private maximum.</div></div>}
      {rows.map((l) => {
        const m = mineOf(l);
        return (
          <button key={l.id} type="button" onClick={() => navigate(`bid?l=${l.id}`)} aria-label={`${l.player.name}, ${label[m]}, CR ${l.finalPrice ?? l.current}`} style={{ all: "unset", cursor: "pointer", display: "block" }}>
            <PlayerRow n={l.player.name} role={roleLine(l)} ovr={l.player.ovr} h={72}
              sub={<span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{l.status === "live" ? `Your maximum CR ${l.userMax}, ends in ${fmt(l.endsAt - now)}` : m === "won" ? "Added to your squad" : "Credits were never charged"}</span>}
              right={<div style={{ display: "grid", gap: 4, justifyItems: "end" }}><span className={`chip ${m === "outbid" ? "warn" : ""}`} style={{ height: 22 }}>{label[m]}</span><span className="num" style={{ fontWeight: 800, fontSize: 15 }}>CR {l.finalPrice ?? l.current}</span></div>} />
          </button>
        );
      })}
      <div className="row" style={{ gap: 10, alignItems: "flex-start" }}><span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="lock" size={20} /></span><div style={{ fontSize: 13, color: "var(--muted)" }}>Your maximums are private. Rivals only ever see the price.</div></div>
    </Phone>
  );
}
