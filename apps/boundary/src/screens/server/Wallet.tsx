import { Phone } from "../../ui/kit";
import { Credit3, Coin3 } from "../../ui/art3d";
import { useServer } from "../../api/server";
import { BackBtn } from "../squad/common";
import { RewardCard } from "./ads/RewardCard";
import { GrantCard } from "./GrantCard";
import { ShopCard } from "./ShopCard";
import { DailyCard } from "./DailyCard";
import { WalletHistory } from "./WalletHistory";
import { formatMoney } from "../../money";

/** A purse amount in the player's chosen currency (display only; see src/money.ts). */
const lakh = (n: number) => formatMoney(n);

export function ServerWallet() {
  const w = useServer((s) => s.wallet);
  return (
    <Phone active="Club" title="Wallet" sub="Two currencies, kept apart">
      <BackBtn label="Back" />
      {!w ? <div style={{ color: "var(--muted)" }}>Loading your wallet…</div> : (
        <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
          <div className="card" style={{ flex: 1, padding: 12, display: "grid", gap: 2, borderTop: "3px solid var(--pitch)", justifyItems: "start" }} aria-label="Purse balance">
            <div className="row" style={{ gap: 8 }}><Credit3 size={44} /><span className="lbl">Purse</span></div>
            <div className="serif num" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{lakh(w.purse_available)}</div>
            <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Available. Reserved {lakh(w.purse_reserved)}</div>
          </div>
          <div className="card" style={{ flex: 1, padding: 12, display: "grid", gap: 2, borderTop: "3px solid var(--bail)", justifyItems: "start" }} aria-label="Coins balance">
            <div className="row" style={{ gap: 8 }}><Coin3 size={44} /><span className="lbl" style={{ color: "var(--bail)" }}>Coins</span></div>
            <div className="serif num" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{w.coins_available}</div>
            <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Available. Reserved {w.coins_reserved}</div>
          </div>
        </div>
      )}
      <WalletHistory />
      <DailyCard />
      <GrantCard />
      <ShopCard />
      <RewardCard placement="wallet" currencies={["purse"]} />
      <div style={{ fontSize: 12, color: "var(--muted)" }}>No conversion between the purse and Coins, ever. Reserved funds are held for a live bid and return if you lose it.</div>
    </Phone>
  );
}
