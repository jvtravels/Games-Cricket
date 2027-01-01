import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { Ico } from "../../../ui/art";
import { Credit3, Coin3 } from "../../../ui/art3d";
import { Crest } from "../../../ui/GroupSquad";
import { navigate } from "../../../nav";
import { signOut } from "../../../auth";
import { useServer } from "../../../api/server";
import { Btn } from "../../squad/common";
import { lakh } from "./shared";
import { FriendsCard } from "../FriendsCard";
import { ScoutCard } from "../ScoutCard";
import { GuestCard } from "../GuestCard";
import { IdentityCard } from "../IdentityCard";
import { ProfileCard } from "../ProfileCard";
import { ClubBadge } from "../../../ui/ClubBadge";
import type { Identity } from "../../../api/identity";

export function ServerClub() {
  const club = useServer((s) => s.me?.club);
  const w = useServer((s) => s.wallet);
  const [busy, setBusy] = useState(false);
  const [ident, setIdent] = useState<Identity | null>(null);
  const out = async () => { setBusy(true); try { await signOut(); } finally { useServer.getState().clear(); setBusy(false); navigate("s01"); } };
  const links: [string, string, string][] = [["coin", "Wallet and ledger", "s41"], ["trophy", "Club history and trophies", "s39"], ["swap", "Match plan", "s20"], ["user", "Captaincy", "s54"], ["lock", "Settings, data and delete account", "s47"]];
  return (
    <Phone active="Club">
      {!club ? <div style={{ color: "var(--muted)" }} role="status">Loading your club…</div> : (
        <div className="row" style={{ gap: 14, paddingTop: 10 }}>
          {ident ? <ClubBadge name={club.name} crest={ident.crest} primary={ident.kit_primary} secondary={ident.kit_secondary} pattern={ident.kit_pattern} size={58} />
            : <Crest n={club.name} size={64} tone={3} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 className="serif" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05, margin: 0, overflowWrap: "anywhere" }}>{club.name}</h1>
            <div style={{ fontSize: 13, color: "var(--muted)" }}>{club.city}</div>
          </div>
        </div>
      )}
      <button onClick={() => navigate("s41")} aria-label="Open wallet" className="row" style={{ all: "unset", cursor: "pointer", display: "flex", gap: 8, flexWrap: "wrap" }}>
        <div className="raise row" style={{ flex: 1, minWidth: 140, padding: "8px 10px", gap: 8 }}>
          <Credit3 size={36} />
          <div><div className="lbl">Purse</div><div className="serif num" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{w ? lakh(w.purse_available) : "…"}</div>{w && <div className="num" style={{ fontSize: 11, color: "var(--muted)" }}>Reserved {lakh(w.purse_reserved)}</div>}</div>
        </div>
        <div className="raise row" style={{ flex: 1, minWidth: 140, padding: "8px 10px", gap: 8 }}>
          <Coin3 size={36} />
          <div><div className="lbl">Coins</div><div className="serif num" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color: "var(--bail)" }}>{w ? w.coins_available : "…"}</div>{w && <div className="num" style={{ fontSize: 11, color: "var(--muted)" }}>Reserved {w.coins_reserved}</div>}</div>
        </div>
      </button>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: -4 }}>The purse and Coins are kept apart and never convert.</div>
      <div className="raise" style={{ padding: "0 12px" }}>
        {links.map(([i, x, id], k) => (
          <button key={id} onClick={() => navigate(id)} aria-label={x} className="row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", minHeight: 48, gap: 12, borderTop: k ? "1px solid var(--line)" : "none", fontWeight: 700, fontSize: 15 }}>
            <span style={{ color: "var(--pitch-t)" }}><Ico n={i} size={20} /></span><span style={{ flex: 1 }}>{x}</span><span style={{ color: "var(--muted)" }}>›</span>
          </button>
        ))}
      </div>
      <GuestCard />
      <ProfileCard />
      <IdentityCard name={club?.name} onChange={setIdent} />
      <ScoutCard />
      <FriendsCard />
      <div className="raise" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>Account</div>
        <Btn kind="s" label="Sign out" disabled={busy} onClick={out}>{busy ? "Signing out…" : "Sign out"}</Btn>
      </div>
    </Phone>
  );
}
