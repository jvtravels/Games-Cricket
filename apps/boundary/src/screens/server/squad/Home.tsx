import { useEffect, useState } from "react";
import { walletDisplay } from "../../../api/session";
import { Phone, ErrText } from "../../../ui/kit";
import { Raise } from "../../../ui/game";
import { navigate } from "../../../nav";
import { useCurrency, useServer } from "../../../api/server";
import { moneyUnit } from "../../../money";
import { identityApi, type Identity } from "../../../api/identity";
import { AppHeader, formatPurse } from "../../../ui/AppHeader";
import { ClubBadge } from "../../../ui/ClubBadge";
import { Status } from "./shared";
import { deskApi, type Desk } from "../../../api/desk";
import { Activity, Attention, NextMatchHero, Overview, QuickActions } from "../home/Desk";
import { TutorialCard } from "../TutorialCard";
import { GuestReleaseNotice } from "../GuestReleaseNotice";
import { RenameNotice } from "../RenameNotice";
import { PlayNowButton } from "../league/PlayNow";
import { CountryPrompt } from "../CountryPrompt";
import { LegalNotice } from "../LegalNotice";

export function ServerHome() {
  const me = useServer((s) => s.me);
  const inbox = useServer((s) => s.inbox);
  const wallet = useServer((s) => s.wallet);
  const currency = useCurrency();
  const [ident, setIdent] = useState<Identity | null>(null);
  useEffect(() => { let on = true; identityApi.get().then((i) => { if (on) setIdent(i); }).catch(() => {}); return () => { on = false; }; }, []);
  const refresh = useServer((s) => s.refreshHome);
  const [desk, setDesk] = useState<Desk | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchAll = () => Promise.allSettled([refresh(), deskApi.get()]);
  const apply = ([, d]: Awaited<ReturnType<typeof fetchAll>>) => {
    if (d.status === "fulfilled") { setDesk(d.value); setError(null); } else setError(d.reason instanceof Error ? d.reason.message : "Can't reach the server.");
    setLoading(false);
  };
  const reload = async () => { setLoading(true); apply(await fetchAll()); };
  useEffect(() => { let on = true; void fetchAll().then((r) => { if (on) apply(r); }); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const club = me?.club;
  const name = club?.name ?? "Home";
  const header = (
    <AppHeader clubName={name} purse={walletDisplay(wallet, formatPurse).purse} coins={walletDisplay(wallet, formatPurse).coins} unread={(inbox?.unread ?? 0) > 0}
      crest={ident ? <ClubBadge name={name} crest={ident.crest} primary={ident.kit_primary} secondary={ident.kit_secondary} pattern={ident.kit_pattern} size={32} /> : <ClubBadge name={name} crest="shield" primary="cobalt" secondary="amber" pattern="none" size={32} />}
      onWallet={() => navigate("s41")} onActivity={() => navigate("notifications")} />
  );
  return (
    <Phone active="Home" title={name} sub={club?.city} header={header}>
      <Status error={desk ? null : error} loading={loading && !desk} what="your club" onRetry={reload} />
      {error && desk && <ErrText size={12}>Couldn&apos;t refresh: {error}</ErrText>}
      <GuestReleaseNotice notice={me?.guest_notice} />
      {me && me.legal_accepted === false && <LegalNotice onDone={() => void reload()} />}
      {club?.rename_allowed && <RenameNotice onDone={() => void reload()} />}
      {club && !club.country && <CountryPrompt />}
      {desk && (<>
        <NextMatchHero desk={desk} myName={club?.name ?? "Your club"} extra={<div style={{ display: "grid", gap: 8 }}><PlayNowButton /><button className="btn s" onClick={() => navigate("leagues")} style={{ width: "100%" }}>Find a league</button></div>} />
        <Attention items={desk.attention} />
        <TutorialCard />
        <Overview o={desk.overview} />
        <QuickActions items={desk.quick_actions} />
        <Activity items={desk.activity} />
      </>)}
      {desk && inbox && inbox.items.length > 0 && (
        <Raise style={{ padding: "6px 14px" }}>
          <div className="lbl" style={{ margin: "4px 0" }}>Inbox{inbox.unread > 0 ? `, ${inbox.unread} unread` : ""}</div>
          {inbox.items.slice(0, 3).map((it, i) => (
            <div key={it.seq} style={{ padding: "8px 0", borderTop: i ? "1px solid var(--line)" : "none" }}>
              <div style={{ fontSize: 14, fontWeight: it.seq > inbox.last_read_seq ? 800 : 600 }}>{it.title}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{it.body}</div>
            </div>
          ))}
        </Raise>
      )}
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Money: the purse buys players{moneyUnit(currency).short === "L" ? " (L is lakh, 100 L = 1 Cr)" : ""}. Coins are separate and never mix with the purse.</div>
    </Phone>
  );
}
