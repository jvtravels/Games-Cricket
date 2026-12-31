import { PlayerRow } from "../../../ui/game";
import { navigate } from "../../../nav";
import { Chip, lakh, mineChip, spoken, timeLeft, type Auction } from "./shared";

export function AuctionRow({ a, now }: { a: Auction; now: number }) {
  const left = Date.parse(a.end_at) - now;
  const open = a.status === "open" && left > 0;
  const chip = mineChip(a);
  const p = a.player;
  return (
    <button type="button" onClick={() => navigate(`bid?l=${a.id}`)}
      aria-label={`${p.name}, ${p.role}, ${p.age}, rating ${p.rating}, ${open ? `closes in ${spoken(left)}` : "closed"}, ${a.bid_count ? "current" : "reserve"} price ${lakh(a.current_price_lakh)}`}
      style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
      <PlayerRow n={p.name} role={`${p.role}, ${p.age}`} ovr={p.rating} h={72}
        sub={<span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          <span className="num" style={{ fontSize: 12, color: open && left < 60_000 ? "var(--ball-t)" : "var(--muted)" }}>{open ? `Closes in ${timeLeft(left)}` : "Closed"}</span>{chip && <Chip c={chip} />}</span>}
        right={<div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 800 }}>{lakh(a.current_price_lakh)}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{open ? (a.bid_count ? `${a.bid_count} bid${a.bid_count === 1 ? "" : "s"}` : "reserve") : "final"}</div></div>} />
    </button>
  );
}
