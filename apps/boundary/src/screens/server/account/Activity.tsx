import { useEffect, useRef, useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { accountApi } from "../../../api/account";
import { useServer } from "../../../api/server";
import { BackBtn, State, lakh, useFetched } from "../market/shared";
import { Row } from "../../extra/parts";

// Only kinds the backend inbox emits (backend/app/domains/clubs/inbox.py). Others fall back to the server title.
const LABEL: Record<string, string> = {
  "bid.outbid": "Auction", "bid.leading": "Auction", "auction.ending": "Auction", "auction.extended": "Auction", "auction.ended": "Auction", "auction.won": "Auction", "auction.sold": "Auction", "auction.updated": "Auction", "auction.closed": "Auction", "auction.cancelled": "Auction", "auction.withdrawn": "Auction",
  "trade.offered": "Trade", "trade.accepted": "Trade", "trade.declined": "Trade", "trade.expired": "Trade",
  "season.full": "League", "season.started": "League", "season.completed": "League", "season.cancelled": "League",
};
const DEST: Record<string, string> = { Auction: "s11", Trade: "s14", League: "leagues" };
const when = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? "" : new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };

export function ServerActivity() {
  const { data, error, loading, reload } = useFetched(accountApi.inbox, []);
  const marked = useRef(0);
  const unread = data?.unread ?? 0;
  const lastRead = data?.last_read_seq ?? 0;
  const top = data?.items[0]?.seq ?? 0;
  // Mark read once the list is on screen; the unread markers stay for this visit.
  const [seen, setSeen] = useState<number | null>(null);
  if (data && seen === null) setSeen(lastRead);
  useEffect(() => {
    if (!data || top <= 0 || top <= lastRead || marked.current >= top) return;
    marked.current = top;
    accountApi.markRead(top).then(() => useServer.getState().refreshHome()).catch(() => { marked.current = 0; });
  }, [data, top, lastRead]);

  return (
    <Phone active="Club" title="Activity" sub={data ? (unread ? `${unread} new` : "All read") : "Auctions, trades and leagues"}>
      <BackBtn label="club" onClick={() => navigate("club")} />
      {loading && !data && <State icon="clock" label="Loading" title="Loading your activity" />}
      {error && <State tone="err" icon="lock" label="Not loaded" title={error}><button type="button" className="btn s" onClick={() => void reload()} style={{ minHeight: 48 }}>Try again</button></State>}
      {data && data.items.length === 0 && <State icon="bell" label="Nothing yet" title="No activity yet">Auction results, trade offers and league updates appear here.</State>}
      {data?.items.map((i) => {
        const group = LABEL[i.kind];
        const fresh = i.seq > (seen ?? lastRead);
        const price = typeof i.data.price_lakh === "number" ? ` Price ${lakh(i.data.price_lakh)}.` : "";
        const fee = typeof i.data.fee_lakh === "number" && i.data.fee_lakh > 0 ? ` Fee ${lakh(i.data.fee_lakh)}.` : "";
        const aid = typeof i.data.auction_id === "string" ? i.data.auction_id : null;
        const dest = group === "Auction" && aid ? `bid?l=${aid}` : group ? DEST[group] : undefined;
        const body = (
          <span style={{ display: "grid", gap: 2 }}>
            <span><b>{i.title}</b>{fresh && <span className="chip" style={{ height: 20, fontSize: 11, marginLeft: 8 }}>New</span>}</span>
            <span style={{ fontSize: 13 }}>{i.body}{price}{fee}</span>
            <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{group ? `${group}, ` : ""}{when(i.created_at)}</span>
          </span>
        );
        return <Row key={i.seq} onClick={dest ? () => navigate(dest) : undefined} label={dest ? `${i.title}. Open ${group?.toLowerCase()}` : undefined}>{body}{dest && <span style={{ color: "var(--pitch-t)" }}>›</span>}</Row>;
      })}
      {data && data.items.length >= 50 && <div style={{ fontSize: 12, color: "var(--muted)" }}>Showing the latest 50.</div>}
    </Phone>
  );
}
