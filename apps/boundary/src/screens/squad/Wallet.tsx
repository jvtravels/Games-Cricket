import { Phone } from "../../ui/kit";
import { Ico } from "../../ui/art";
import { Credit3, Coin3 } from "../../ui/art3d";
import { useGame } from "../../store";
import { BackBtn } from "./common";

const fmt = (t: number) => new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function WalletScreen() {
  const cr = useGame((s) => s.cr);
  const coins = useGame((s) => s.coins);
  const listings = useGame((s) => s.listings);
  const ledger = useGame((s) => s.ledger);
  const reserved = listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0);
  const rows = [...ledger].reverse();
  return (
    <Phone active="Club" title="Wallet" sub="Two currencies, kept apart">
      <BackBtn label="Back" />
      <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
        <div className="card" style={{ flex: 1, padding: 12, display: "grid", gap: 2, borderTop: "3px solid var(--pitch)", justifyItems: "start" }} aria-label="Credits balance">
          <div className="row" style={{ gap: 8 }}><Credit3 size={44} /><span className="lbl">Credits (CR)</span></div>
          <div className="serif num" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1 }}>{cr - reserved}</div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Available. Reserved {reserved}, total {cr}</div>
        </div>
        <div className="card" style={{ flex: 1, padding: 12, display: "grid", gap: 2, borderTop: "3px solid var(--bail)", justifyItems: "start" }} aria-label="Coins balance">
          <div className="row" style={{ gap: 8 }}><Coin3 size={44} /><span className="lbl" style={{ color: "var(--bail)" }}>Coins</span></div>
          <div className="serif num" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1 }}>{coins}</div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Available. Reserved 0, total {coins}</div>
        </div>
      </div>
      <div className="row" style={{ gap: 8, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={16} />No conversion between CR and Coins, ever. Reserved CR is held for a live bid and returns if you lose it.</div>
      <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 15 }}>Ledger</b><span className="chip num">{rows.length} entries</span></div>
      <div className="card" style={{ padding: "0 12px" }}>
        {rows.map((e, i) => (
          <div key={e.id} style={{ borderTop: i ? "1px solid var(--line)" : "none" }}>
            <div className="row" style={{ minHeight: 54, gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.memo}</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{fmt(e.t)}, balance {e.balance}</div>
              </div>
              <span className="num" style={{ fontWeight: 800, fontSize: 14, color: e.cur === "COINS" ? "var(--bail)" : "var(--ink)", textAlign: "right", minWidth: 80 }}>{e.cur === "COINS" ? "Coins" : "CR"} {e.delta > 0 ? "+" : e.delta < 0 ? "−" : ""}{Math.abs(e.delta)}</span>
            </div>
          </div>
        ))}
      </div>
    </Phone>
  );
}
