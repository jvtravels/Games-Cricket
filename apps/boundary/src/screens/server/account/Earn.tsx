import { Phone } from "../../../ui/kit";
import { Credit3, Coin3 } from "../../../ui/art3d";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { BackBtn, State, lakh, useFetched } from "../market/shared";
import { RewardCard } from "../ads/RewardCard";

export function ServerEarn() {
  const { data: w, error, loading, reload } = useFetched(api.wallet, []);
  return (
    <Phone active="Club" title="Earn Coins" sub="Match and league rewards">
      <BackBtn label="club" onClick={() => navigate("club")} />
      {loading && !w && <State icon="clock" label="Loading" title="Loading your balances" />}
      {error && <State tone="err" icon="lock" label="Not loaded" title={error}><button type="button" className="btn s" onClick={() => void reload()} style={{ minHeight: 48 }}>Try again</button></State>}
      {w && (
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
      <RewardCard placement="earn" currencies={["purse", "coins"]} onGranted={reload} />
      <State icon="coin" label="How Coins are earned" title="Match and league rewards">
        Coins come from match and league rewards, and the server grants them. Nothing here can be bought, and the purse and Coins can never be converted into each other. Optional video bonuses appear above only when they are available. A reward history is not available yet.
      </State>
    </Phone>
  );
}
