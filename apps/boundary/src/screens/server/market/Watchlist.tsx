import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { qk, useApiQuery } from "../../../api/queries";
import { AuctionRow } from "./AuctionRow";
import { ReminderSwitch } from "./Watch";
import { BackBtn, State, useServerClock } from "./shared";

// Auctions this club is following. Live ones first; finished ones stay for 7 days so the result can be seen.
export function ServerWatchlist() {
  const clock = useServerClock();
  const r = useApiQuery(qk.watchlist, api.watchlist, { pollMs: 5000, onData: (d) => { if (d[0]) clock.sync(d[0].server_time); } });
  const now = clock.now();
  const list = r.data ?? [];
  const live = list.filter((a) => a.status === "open" && Date.parse(a.end_at) > now);
  const done = list.filter((a) => !live.includes(a));
  return (
    <Phone active="Market" title="Watchlist" sub={r.data ? `${live.length} live, up to 100` : ""}>
      <BackBtn label="market" onClick={() => navigate("market")} />
      {r.loading && !r.data && <div style={{ color: "var(--muted)" }}>Loading your watchlist…</div>}
      {r.error && !r.data && <State tone="err" icon="clock" label="Couldn't load" title="Your watchlist didn't load">{r.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void r.reload()}>Try again</button></div></State>}
      {r.data && list.length === 0 && <State icon="bell" label="Nothing watched" title="You aren&apos;t watching any auctions">Tap the star on any auction to follow it. You&apos;ll get a notice when time is added and when it finishes, plus a reminder before it ends that you can switch off.<div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("market")}>Browse the market</button></div></State>}
      {live.length > 0 && <div role="list" aria-label="Live auctions you watch" style={{ display: "grid", gap: 12 }}>{live.map((a) => <div role="listitem" key={a.id} style={{ display: "grid", gap: 6 }}><AuctionRow a={a} now={now} onWatch={() => void r.reload()} /><ReminderSwitch id={a.id} on={a.ending_alert} name={a.player.name} /></div>)}</div>}
      {done.length > 0 && <>
        <div className="div" /><h2 className="serif" style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Finished</h2>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Results stay here for 7 days.</div>
        <div role="list" aria-label="Finished auctions you watched" style={{ display: "grid", gap: 12 }}>{done.map((a) => <div role="listitem" key={a.id}><AuctionRow a={a} now={now} onWatch={() => void r.reload()} /></div>)}</div>
      </>}
    </Phone>
  );
}
