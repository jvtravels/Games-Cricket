import { PlayerRow } from "../../../ui/game";
import { navigate } from "../../../nav";
import { Chip, lakh, mineChip, spoken, timeLeft, type Auction } from "./shared";
import { WatchBtn } from "./Watch";
import { styleText } from "./Filters";
import { SPEC_LABEL, specText } from "../Specialisations";
import { useServer } from "../../../api/server";
import { natText } from "../../../ui/overseas";

// What a closed listing says instead of a countdown.
const CLOSED: Record<string, string> = { pending: "Settling", sold: "Sold", expired: "No sale", cancelled: "Withdrawn by the seller" };

// One listing: generated portrait, name, role and age, who is selling, time left, price, bids and a watch star.
// The whole card opens the auction; the star is a separate button beside it (no button inside a button).
export function AuctionRow({ a, now, watch = true, onWatch }: { a: Auction; now: number; watch?: boolean; onWatch?: (w: boolean) => void }) {
  const left = Date.parse(a.end_at) - now;
  const open = a.status === "open" && left > 0;
  const chip = mineChip(a);
  const p = a.player;
  const owner = a.is_system ? "New talent from BOUNDARY" : a.seller_name ? `Sold by ${a.seller_name}` : "Player sale";
  const country = useServer((s) => s.me?.club?.country ?? null);
  const nat = natText(p.nationality, country);
  const canWatch = watch && !a.i_am_seller && (open || a.watched);
  return (
    <div style={{ position: "relative" }}>
      <PlayerRow n={p.name} role={`${p.role}, ${styleText(p).toLowerCase()}, age ${p.age}, potential ${p.potential}${nat ? `, ${nat}` : ""}`} ovr={p.rating} h={84}
        sub={<span style={{ display: "grid", gap: 2 }}>
          <span style={{ fontSize: 12, color: "var(--muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{owner}</span>
          <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <span className="num" style={{ fontSize: 12, color: open && left < 60_000 ? "var(--ball-t)" : "var(--muted)" }}>{open ? <>Closes in <b style={{ color: left < 60_000 ? "var(--ball-t)" : left < 3_600_000 ? "#8FB0FF" : "var(--text)" }}>{timeLeft(left)}</b></> : CLOSED[a.status] ?? "Closed"}</span>
            {p.specialisations[0] && <span className="chip" style={{ height: 22, fontSize: 12, color: "#8FB0FF" }}>{SPEC_LABEL[p.specialisations[0]]}</span>}
            {a.is_system && <span className="chip" style={{ height: 22, fontSize: 12, borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>New talent</span>}
            {chip && <Chip c={chip} />}
          </span>
        </span>}
        right={<div className="row" style={{ gap: 2 }}>
          <div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 800 }}>{lakh(a.current_price_lakh)}</div><div style={{ fontSize: 11, color: "var(--muted)" }}>{open ? (a.bid_count ? `${a.bid_count} bid${a.bid_count === 1 ? "" : "s"}` : "reserve") : a.status === "sold" ? "final" : a.bid_count ? "top bid" : "reserve"}</div></div>
          {canWatch && <WatchBtn id={a.id} watched={a.watched} name={p.name} onChange={onWatch} />}
        </div>} />
      <button type="button" onClick={() => navigate(`bid?l=${a.id}`)}
        aria-label={`${p.name}, ${p.role}, ${styleText(p).toLowerCase()}, age ${p.age}${nat ? `, ${nat}` : ""}, rating ${p.rating}, potential ${p.potential}${p.specialisations.length ? `. ${specText(p.specialisations)}` : ""}. ${owner}. ${open ? `Closes in ${spoken(left)}` : CLOSED[a.status] ?? "Closed"}, ${a.bid_count ? "current" : "reserve"} price ${lakh(a.current_price_lakh)}${chip ? `. ${chip.text}` : ""}${a.watched ? ". Watching" : ""}`}
        style={{ all: "unset", cursor: "pointer", position: "absolute", inset: 0, zIndex: 1, borderRadius: 6 }} />
    </div>
  );
}
