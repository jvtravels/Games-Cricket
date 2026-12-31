import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { AuctionRow } from "./AuctionRow";
import { BackBtn, State, useFetched, useServerClock } from "./shared";

export function ServerMyBids() {
  const clock = useServerClock();
  const r = useFetched(() => api.myBids(), [], 5000, true, (d) => { if (d[0]) clock.sync(d[0].server_time); });
  const now = clock.now();
  const list = r.data ?? [];
  const open = list.filter((a) => a.status === "open");
  const done = list.filter((a) => a.status !== "open");
  return (
    <Phone active="Market" title="My bids" sub={r.data ? `${open.length} open` : ""}>
      <BackBtn label="market" onClick={() => navigate("market")} />
      {r.loading && !r.data && <div style={{ color: "var(--muted)" }}>Loading your bids…</div>}
      {r.error && !r.data && <State tone="err" icon="clock" label="Couldn't load" title="Your bids didn't load">{r.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void r.reload()}>Try again</button></div></State>}
      {r.data && list.length === 0 && <State icon="credit" label="No bids" title="You haven't bid on anyone yet">Open the market, pick a player and set a private maximum.<div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("market")}>Browse the market</button></div></State>}
      {open.length > 0 && <div role="list" style={{ display: "grid", gap: 12 }}>{open.map((a) => <div role="listitem" key={a.id}><AuctionRow a={a} now={now} /></div>)}</div>}
      {done.length > 0 && <>
        <div className="div" /><div className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Ended</div>
        <div role="list" style={{ display: "grid", gap: 12 }}>{done.map((a) => <div role="listitem" key={a.id}><AuctionRow a={a} now={now} /></div>)}</div>
      </>}
    </Phone>
  );
}
