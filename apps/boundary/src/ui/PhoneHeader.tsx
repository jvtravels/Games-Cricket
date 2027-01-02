import { useEffect, useState } from "react";
import { AppHeader, formatPurse, formatCredits } from "./AppHeader";
import { ClubBadge } from "./ClubBadge";
import { API_ENABLED } from "../api/client";
import { useServer } from "../api/server";
import { identityApi, type Identity } from "../api/identity";
import { walletDisplay } from "../api/session";
import { useGame, lineupIssues } from "../store";
import { navigate } from "../nav";

const KITS = ["cobalt", "sky", "ivory", "slate", "amber", "teal"];
const go = { onWallet: () => navigate("s41"), onActivity: () => navigate("notifications") };

/** The shared mobile header, fed by the server when an API is configured and by the local game otherwise. */
export function PhoneHeader({ level1 = false }: { level1?: boolean }) {
  return API_ENABLED ? <ServerHeader level1={level1} /> : <LocalHeader level1={level1} />;
}

function ServerHeader({ level1 }: { level1: boolean }) {
  const me = useServer((s) => s.me);
  const wallet = useServer((s) => s.wallet);
  const inbox = useServer((s) => s.inbox);
  const [id, setId] = useState<Identity | null>(null);
  useEffect(() => { let on = true; identityApi.get().then((i) => { if (on) setId(i); }).catch(() => {}); return () => { on = false; }; }, []);
  const name = me?.club?.name ?? "Your club";
  const money = walletDisplay(wallet, formatPurse);
  return (
    <AppHeader clubName={name} purse={money.purse} coins={money.coins} unread={(inbox?.unread ?? 0) > 0} level1={level1} {...go}
      crest={<ClubBadge name={name} crest={id?.crest ?? "shield"} primary={id?.kit_primary ?? "cobalt"} secondary={id?.kit_secondary ?? "amber"} pattern={id?.kit_pattern ?? "none"} size={32} />} />
  );
}

function LocalHeader({ level1 }: { level1: boolean }) {
  const name = useGame((s) => s.clubName);
  const crest = useGame((s) => s.crest);
  const cr = useGame((s) => s.cr);
  const coins = useGame((s) => s.coins);
  const listings = useGame((s) => s.listings);
  const squad = useGame((s) => s.squad);
  const saved = useGame((s) => s.savedLineup);
  const reserved = listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0);
  const unread = lineupIssues(squad, saved).length > 0 || listings.some((l) => l.status === "live");
  return (
    <AppHeader clubName={name} purse={formatCredits(cr - reserved)} coins={coins} unread={unread} level1={level1} {...go}
      crest={<ClubBadge name={name} crest="shield" primary={KITS[crest % KITS.length]} secondary="amber" pattern="none" size={32} />} />
  );
}
