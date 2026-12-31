import { useState } from "react";
import { Phone } from "../../ui/kit";
import { Ico } from "../../ui/art";
import { Credit3, Coin3 } from "../../ui/art3d";
import { Crest } from "../../ui/GroupSquad";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { Btn } from "./common";

export function ClubScreen() {
  const clubName = useGame((s) => s.clubName);
  const cr = useGame((s) => s.cr);
  const coins = useGame((s) => s.coins);
  const listings = useGame((s) => s.listings);
  const reset = useGame((s) => s.reset);
  const [confirm, setConfirm] = useState(false);
  const reserved = listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0);
  const links: [string, string, string][] = [["coin", "Wallet and ledger", "s41"], ["swap", "Match plan", "s20"], ["bell", "Activity", "s07"], ["trophy", "Club history", "s39"], ["shield", "Club colours", "s42"], ["coin", "Earn Coins", "s44"], ["user", "Settings", "s47"], ["lock", "Support", "s48"]];
  return (
    <Phone active="Club">
      <div className="row" style={{ gap: 14, paddingTop: 10 }}>
        <Crest n={clubName} size={64} tone={3} />
        <div style={{ flex: 1 }}>
          <div className="serif" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>{clubName}</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Your club</div>
        </div>
      </div>
      <button onClick={() => navigate("s41")} aria-label="Open wallet" className="row" style={{ all: "unset", cursor: "pointer", display: "flex", gap: 8 }}>
        <div className="raise row" style={{ flex: 1, padding: "8px 10px", gap: 8 }}>
          <Credit3 size={36} />
          <div><div className="lbl">Credits</div><div className="serif num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{cr - reserved}</div><div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Reserved {reserved}</div></div>
        </div>
        <div className="raise row" style={{ flex: 1, padding: "8px 10px", gap: 8 }}>
          <Coin3 size={36} />
          <div><div className="lbl">Club Coins</div><div className="serif num" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1, color: "var(--bail)" }}>{coins}</div></div>
        </div>
      </button>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: -4 }}>Credits are competitive. Coins are cosmetic. They never convert.</div>
      <div className="raise" style={{ padding: "0 12px" }}>
        {links.map(([i, x, id], k) => (
          <button key={id} onClick={() => navigate(id)} aria-label={x} className="row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", minHeight: 48, gap: 12, borderTop: k ? "1px solid var(--line)" : "none", fontWeight: 700, fontSize: 15 }}>
            <span style={{ color: "var(--pitch-t)" }}><Ico n={i} size={20} /></span><span style={{ flex: 1 }}>{x}</span><span style={{ color: "var(--muted)" }}>›</span>
          </button>
        ))}
      </div>
      <div className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>Account</div>
        {confirm ? (
          <>
            <div style={{ fontSize: 13 }}>This erases your club, squad, bids and results on this device and restarts onboarding.</div>
            <div className="row" style={{ gap: 8 }}>
              <Btn kind="s" flex={1} label="Cancel reset" onClick={() => setConfirm(false)}>Cancel</Btn>
              <Btn flex={1} label="Confirm reset" onClick={() => { reset(); setConfirm(false); navigate("s01"); }} style={{ background: "var(--ball)", color: "#fff" }}>Confirm reset</Btn>
            </div>
          </>
        ) : (
          <Btn kind="s" label="Reset club" onClick={() => setConfirm(true)}>Reset club</Btn>
        )}
      </div>
    </Phone>
  );
}
