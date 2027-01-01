import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api, type Auction } from "../../../api/client";
import { qk, useApiQuery } from "../../../api/queries";
import { AuctionRow } from "./AuctionRow";
import { BackBtn, State, useServerClock } from "./shared";

// Every auction this club bid on, grouped by where it stands. The server decides each state.
const GROUPS: [string, string, string][] = [
  ["leading", "Leading", "Your private maximum is the highest so far."],
  ["outbid", "Outbid", "A rival went above your maximum. Raise it to get back in front."],
  ["awaiting_settlement", "Awaiting settlement", "Time is up. The result is being confirmed."],
  ["won", "Won", "These players joined your squad."],
  ["lost", "Lost", "Someone else won. Your held purse was released."],
  ["cancelled", "Cancelled", "The seller's listing was withdrawn. Nothing was charged."],
  ["expired", "Expired", "Closed without a sale. Nothing was charged."],
];

export function ServerMyBids() {
  const clock = useServerClock();
  const r = useApiQuery(qk.myBids, api.myBids, { pollMs: 5000, onData: (d) => { if (d[0]) clock.sync(d[0].server_time); } });
  const now = clock.now();
  const list = r.data ?? [];
  const by = (k: string) => list.filter((a: Auction) => (a.my_state ?? (a.status === "open" ? (a.i_am_leading ? "leading" : "outbid") : a.i_am_leading ? "won" : "lost")) === k);
  const live = by("leading").length + by("outbid").length;
  return (
    <Phone active="Market" title="My bids" sub={r.data ? `${live} live` : ""}>
      <BackBtn label="market" onClick={() => navigate("market")} />
      {r.loading && !r.data && <div style={{ color: "var(--muted)" }}>Loading your bids…</div>}
      {r.error && !r.data && <State tone="err" icon="clock" label="Couldn't load" title="Your bids didn't load">{r.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void r.reload()}>Try again</button></div></State>}
      {r.data && list.length === 0 && <State icon="credit" label="No bids" title="You haven't bid on anyone yet">Open the market, pick a player and set a private maximum.<div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("market")}>Browse the market</button></div></State>}
      {GROUPS.map(([k, title, note], i) => {
        const g = by(k);
        if (!g.length) return null;
        return (
          <section key={k} aria-label={`${title}, ${g.length}`} style={{ display: "grid", gap: 8 }}>
            {i > 0 && <div className="div" />}
            <div className="row" style={{ gap: 8, alignItems: "baseline" }}><h2 className="serif" style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>{title}</h2><span className="num" style={{ color: "var(--muted)", fontSize: 14 }}>{g.length}</span></div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{note}</div>
            <div role="list" style={{ display: "grid", gap: 12 }}>{g.map((a) => <div role="listitem" key={a.id}><AuctionRow a={a} now={now} watch={false} /></div>)}</div>
          </section>
        );
      })}
    </Phone>
  );
}
