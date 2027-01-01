import { useEffect, useState } from "react";
import { Phone } from "../../../ui/kit";
import { Raise } from "../../../ui/game";
import { navigate } from "../../../nav";
import { useServer } from "../../../api/server";
import { Status } from "./shared";
import { deskApi, type Desk } from "../../../api/desk";
import { Activity, Attention, NextMatchHero, Overview, QuickActions, Recommendations } from "../home/Desk";
import { TutorialCard } from "../TutorialCard";
import { PlayNowButton } from "../league/PlayNow";

export function ServerHome() {
  const me = useServer((s) => s.me);
  const inbox = useServer((s) => s.inbox);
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
  return (
    <Phone active="Home" title={club?.name ?? "Home"} sub={club?.city}>
      <Status error={desk ? null : error} loading={loading && !desk} what="your club" onRetry={reload} />
      {error && desk && <div role="alert" style={{ fontSize: 12, color: "var(--ball-t)" }}>{`Couldn't refresh: ${error}`}</div>}
      {desk && (<>
        <NextMatchHero desk={desk} myName={club?.name ?? "Your club"} extra={<div style={{ display: "grid", gap: 8 }}><PlayNowButton /><button className="btn s" onClick={() => navigate("leagues")} style={{ width: "100%" }}>Find a league</button></div>} />
        <Attention items={desk.attention} />
        <TutorialCard />
        <Overview o={desk.overview} />
        <QuickActions items={desk.quick_actions} />
        <Recommendations items={desk.recommendations} />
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
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Money: the purse buys players (L is lakh, 100 L = 1 Cr). Coins are separate and never mix with the purse.</div>
    </Phone>
  );
}
