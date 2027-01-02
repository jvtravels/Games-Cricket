import { useRef, useState } from "react";
import { back, navigate } from "../../nav";
import { accountApi } from "../../api/account";
import { useServer } from "../../api/server";
import { errMsg, useFetched } from "../server/market/shared";
import { NotificationsView } from "./NotificationsView";
import type { Note, Prefs } from "./model";

/** Live screen: reads the server inbox and preferences. Opening it marks everything seen; "New" markers stay for this visit. */
export function ServerNotifications() {
  const { data, error, loading, reload } = useFetched(accountApi.inbox, []);
  const { data: serverPrefs } = useFetched(accountApi.notificationPrefs, []);
  const [local, setPrefs] = useState<Prefs | null>(null);
  const [prefError, setPrefError] = useState<string | null>(null);
  const [seen, setSeen] = useState<number | null>(null);
  const marked = useRef(0);
  const lastRead = data?.last_read_seq ?? 0;
  const top = data?.items[0]?.seq ?? 0;
  if (data && seen === null) setSeen(lastRead);
  const prefs = local ?? serverPrefs ?? null; // the player's change wins over the loaded copy
  const markAll = () => {
    if (top <= 0 || marked.current >= top) return;
    marked.current = top;
    accountApi.markRead(top).then(() => useServer.getState().refreshHome()).catch(() => { marked.current = 0; });
  };
  const onPref = (k: keyof Prefs, v: boolean) => {
    const prev = prefs;
    if (!prev) return;
    setPrefs({ ...prev, [k]: v });
    setPrefError(null);
    accountApi.setNotificationPref({ [k]: v }).then(setPrefs).catch((e) => { setPrefs(prev); setPrefError(errMsg(e)); });
  };
  return (
    <NotificationsView items={data ? (data.items as Note[]) : null} lastRead={seen ?? lastRead} unread={data?.unread ?? 0}
      prefs={prefs} loading={loading} error={error} prefError={prefError}
      onOpen={navigate} onMarkAll={markAll} onPref={onPref} onRetry={() => void reload()} onBack={back} />
  );
}

const T = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();
const SAMPLE: Note[] = [
  { seq: 9, kind: "bid.outbid", title: "You were outbid", body: "Another manager went above your maximum bid.", group: "needs_you", data: { auction_id: "a1", price_lakh: 420, end_at: new Date(Date.now() + 25 * 60000 + 32000).toISOString() }, created_at: T(6) },
  { seq: 8, kind: "fixture.reminder", title: "Match starting soon", body: "Your next fixture starts within the hour. Check your line-up.", group: "needs_you", data: { starts_at: new Date(Date.now() + 42 * 60000).toISOString() }, created_at: T(18) },
  { seq: 7, kind: "trade.offered", title: "New trade offer", body: "A manager sent you a trade offer.", group: "needs_you", data: {}, created_at: T(55) },
  { seq: 6, kind: "match.result", title: "You won", body: "Your fixture finished in your favour.", group: "news", data: { result: "won" }, created_at: T(190) },
  { seq: 5, kind: "auction.won", title: "You won an auction", body: "The player has joined your squad.", group: "news", data: { price_lakh: 310 }, created_at: T(260) },
  { seq: 4, kind: "auction.closed", title: "Auction closed", body: "An auction you took part in has ended.", group: "news", data: {}, created_at: T(1500) },
  { seq: 3, kind: "auction.closed", title: "Auction closed", body: "An auction you took part in has ended.", group: "news", data: {}, created_at: T(1520) },
];
const SAMPLE_PREFS: Prefs = { match_reminder: true, match_result: true, lineup: true, social: true, support_reply: true };

/** Prototype screen (no backend): fixed sample items, so the design can be reviewed on the canvas. */
export function OfflineNotifications() {
  const [prefs, setPrefs] = useState(SAMPLE_PREFS);
  const [read, setRead] = useState(5); // shows both unread and read cards on the canvas
  const unread = SAMPLE.filter((n) => n.seq > read).length;
  return (
    <NotificationsView items={SAMPLE} lastRead={read} unread={unread} prefs={prefs}
      onOpen={navigate} onMarkAll={() => setRead(9)} onPref={(k, v) => setPrefs((p) => ({ ...p, [k]: v }))} onBack={back} />
  );
}
