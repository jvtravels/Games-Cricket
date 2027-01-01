import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { api } from "../../../api/client";
import { qk, reloadClub, useApiQuery } from "../../../api/queries";
import { AuctionRow } from "./AuctionRow";
import { BackBtn, State, errMsg, useServerClock } from "./shared";

export function ServerListings() {
  const clock = useServerClock();
  const r = useApiQuery(qk.myListings, api.myListings, { pollMs: 5000, onData: (d) => { if (d[0]) clock.sync(d[0].server_time); } });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [ask, setAsk] = useState<string | null>(null);
  const cancel = async (id: string) => {
    setBusy(id); setErr(null); setAsk(null);
    try { await api.cancelListing(id); await Promise.all([r.reload(), reloadClub()]); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(null); }
  };
  const now = clock.now();
  const list = r.data ?? [];
  return (
    <Phone active="Market" title="My listings" sub={r.data ? `${list.filter((a) => a.status === "open").length} open` : ""}>
      <BackBtn label="market" onClick={() => navigate("market")} />
      {r.loading && !r.data && <div style={{ color: "var(--muted)" }}>Loading your listings…</div>}
      {r.error && !r.data && <State tone="err" icon="clock" label="Couldn't load" title="Your listings didn't load">{r.error}</State>}
      {err && <State tone="err" icon="lock" label="Not cancelled" title={err} />}
      {r.data && list.length === 0 && <State icon="user" label="No listings" title="You haven't listed anyone">List a player from your squad to start an auction.<div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("s12")}>Sell a player</button></div></State>}
      <div role="list" style={{ display: "grid", gap: 12 }}>
        {list.map((a) => (
          <div role="listitem" key={a.id} style={{ display: "grid", gap: 6 }}>
            <AuctionRow a={a} now={now} />
            {a.status === "open" && a.bid_count === 0 && ask !== a.id && <button type="button" className="btn s" disabled={busy === a.id} onClick={() => setAsk(a.id)}>{busy === a.id ? "Cancelling…" : "Cancel listing"}</button>}
            {ask === a.id && (
              <State tone="warn" icon="lock" label="Confirm" title="Cancel this listing?">
                The auction is removed and the player returns to your squad.
                <div className="row" style={{ gap: 8, marginTop: 8 }}>
                  <button type="button" className="btn p" disabled={busy === a.id} onClick={() => void cancel(a.id)}>Yes, cancel it</button>
                  <button type="button" className="btn s" onClick={() => setAsk(null)}>Go back</button>
                </div>
              </State>
            )}
          </div>
        ))}
      </div>
    </Phone>
  );
}
