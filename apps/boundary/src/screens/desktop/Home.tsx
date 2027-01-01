import { useEffect, useState } from "react";
import { navigate } from "../../nav";
import { api } from "../../api/client";
import { useServer } from "../../api/server";
import { Coin3, Credit3 } from "../../ui/art3d";
import { Portrait, PlayerRow } from "../../ui/game";
import { lakh } from "../server/squad/shared";
import { fxLink, nrr, ord, stageName, useLoad, when } from "../server/league/shared";
import { Desk, Empty, Err, Loading, Muted, Panel, Seam, Stat } from "./parts";

export function DesktopHome() {
  const me = useServer((s) => s.me);
  const wallet = useServer((s) => s.wallet);
  const calendar = useServer((s) => s.calendar);
  const inbox = useServer((s) => s.inbox);
  const roster = useServer((s) => s.roster);
  const refreshHome = useServer((s) => s.refreshHome);
  const refreshSquad = useServer((s) => s.refreshSquad);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = async () => { setLoading(true); const [a, b] = await Promise.all([refreshHome(), refreshSquad()]); setError(a ?? b); setLoading(false); };
  // First load on mount: state is set only once both requests settle (loading starts true).
  useEffect(() => {
    let live = true;
    void Promise.all([refreshHome(), refreshSquad()]).then(([a, b]) => { if (live) { setError(a ?? b); setLoading(false); } });
    return () => { live = false; };
  }, [refreshHome, refreshSquad]);

  const market = useLoad(() => api.auctions({ limit: 6 }), [], 15000);
  const leagues = useLoad(() => api.myLeagues(), []);
  const season = leagues.data?.find((s) => s.status === "active" || s.status === "playoffs") ?? leagues.data?.[0] ?? null;
  const table = useLoad(async () => (season ? api.standings(season.id) : []), [season?.id]);

  const club = me?.club;
  const ready = !!(calendar && inbox);
  const next = calendar?.find((c) => c.status === "live") ?? calendar?.[0];
  const mine = table.data?.find((r) => r.club_id === club?.id);
  const top = [...(roster?.players ?? [])].sort((a, b) => b.rating - a.rating).slice(0, 8);
  const open = (market.data?.items ?? []).filter((a) => a.status === "open").slice(0, 4);
  const live = next?.status === "live";

  return (
    <Desk active="Home">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", gap: 24, alignItems: "start" }}>
        <div style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
          <div className="row" style={{ justifyContent: "space-between", gap: 16 }}>
            <div><div className="lbl">{club?.city ?? ""}</div><h1 className="serif" style={{ fontSize: 40, margin: 0, lineHeight: 1.1 }}>{club?.name ?? "Home"}</h1></div>
            {next && <button type="button" className="btn p" onClick={() => navigate(`${live ? "live" : "s29"}?${fxLink(next.id, next.season_id)}`)}>{live ? "Open live match" : "Open fixture lobby"}</button>}
          </div>
          {loading && !ready && <Loading what="your club" />}
          {error && !ready && <Err message={error} onRetry={reload} />}
          {error && ready && <div role="alert" style={{ fontSize: 12, color: "var(--ball-t)" }}>Couldn&apos;t refresh: {error}</div>}
          {ready && (next && club ? (
            <section className="raise glow" aria-label="Next fixture" style={{ padding: 28, background: "#1B2557" }}>
              <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <span className={live ? "chip live" : "chip"}>{live ? "Live now" : `${next.league_name}, ${stageName(next.stage)} round ${next.round}`}</span>
                <span className="num" style={{ fontSize: 14, opacity: 0.85 }}>{when(next.scheduled_at)}</span>
              </div>
              <div className="row" style={{ justifyContent: "space-between", margin: "22px 0 4px", gap: 16 }}>
                <div className="row" style={{ gap: 16, minWidth: 0 }}><Portrait n={next.home_name} size={64} /><div className="serif" style={{ fontSize: 36, fontWeight: 800, overflowWrap: "anywhere" }}>{next.home_name}</div></div>
                <div className="serif" style={{ fontSize: 24, opacity: 0.7 }}>v</div>
                <div className="row" style={{ gap: 16, minWidth: 0 }}><div className="serif" style={{ fontSize: 36, fontWeight: 800, textAlign: "right", overflowWrap: "anywhere" }}>{next.away_name}</div><Portrait n={next.away_name} size={64} /></div>
              </div>
            </section>
          ) : (
            <Empty title="No fixture scheduled" text="Join a league to get fixtures. Every fixture is played by real clubs." cta={{ label: "Find a league", to: "leagues" }} />
          ))}
          <Panel title="Squad strength" action={{ label: "Open squad", to: "squad" }}>
            {!roster && <Loading what="your squad" />}
            {roster && top.length === 0 && <Muted>Your squad is empty.</Muted>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {top.map((p) => <PlayerRow key={p.id} n={p.name} role={`${p.role}, age ${p.age}`} ovr={p.rating} h={68} sub={<span style={{ fontSize: 12, color: "var(--muted)" }}>Potential {p.potential}</span>} />)}
            </div>
          </Panel>
          <Panel title="Market watch" action={{ label: "Open market", to: "market" }}>
            {market.loading && !market.data && <Loading what="the market" />}
            {market.error && !market.data && <Err message={market.error} onRetry={market.reload} />}
            {market.data && open.length === 0 && <Muted>No live auctions right now. New players are listed regularly.</Muted>}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {open.map((a) => (
                <button type="button" key={a.id} onClick={() => navigate(`bid?l=${a.id}`)} aria-label={`${a.player.name}, ${a.player.role}, ${lakh(a.current_price_lakh)}`} style={{ all: "unset", cursor: "pointer", display: "block" }}>
                  <PlayerRow n={a.player.name} role={`${a.player.role}, ${a.player.age}`} ovr={a.player.rating} h={68}
                    right={<div className="num" style={{ textAlign: "right", fontWeight: 800 }}>{lakh(a.current_price_lakh)}<div style={{ fontSize: 11, fontWeight: 400, color: "var(--muted)" }}>{a.bid_count ? `${a.bid_count} bid${a.bid_count === 1 ? "" : "s"}` : "reserve"}</div></div>} />
                </button>
              ))}
            </div>
          </Panel>
        </div>
        <aside style={{ display: "grid", gap: 20, alignContent: "start", minWidth: 0 }}>
          <Panel raised title="Your wallet" action={{ label: "Open wallet", to: "s41" }}>
            {!wallet ? <Loading what="your wallet" /> : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div className="card row" style={{ padding: 12, gap: 8 }}><Credit3 size={44} /><Stat l="Purse" v={lakh(wallet.purse_available)} s={wallet.purse_reserved > 0 ? `Reserved ${lakh(wallet.purse_reserved)}` : undefined} /></div>
                <div className="card row" style={{ padding: 12, gap: 8 }}><Coin3 size={44} /><Stat l="Coins" v={wallet.coins_available} s={wallet.coins_reserved > 0 ? `Reserved ${wallet.coins_reserved}` : undefined} color="var(--bail)" /></div>
              </div>
            )}
            <Muted>Purse and Coins never convert.</Muted>
          </Panel>
          <Panel title={inbox && inbox.unread > 0 ? `Inbox, ${inbox.unread} unread` : "Inbox"}>
            {!inbox && <Loading what="your inbox" />}
            {inbox && inbox.items.length === 0 && <Muted>Nothing new yet. Outbids, wins and league news appear here.</Muted>}
            {inbox?.items.slice(0, 5).map((it, i) => (
              <div key={it.seq}>
                {i > 0 && <Seam />}
                <div style={{ padding: "8px 0" }}><div style={{ fontSize: 14, fontWeight: it.seq > inbox.last_read_seq ? 800 : 600 }}>{it.title}</div><div style={{ fontSize: 13, color: "var(--muted)" }}>{it.body}</div></div>
              </div>
            ))}
          </Panel>
          <Panel title={season?.league_name ?? "League"} action={season ? { label: "Open table", to: `s27?s=${season.id}` } : null}>
            {leagues.loading && !leagues.data && <Loading what="your league" />}
            {leagues.error && <Err message={leagues.error} onRetry={leagues.reload} />}
            {leagues.data && !season && <Empty title="No league yet" text="Join a public league or start your own." cta={{ label: "Find a league", to: "leagues" }} />}
            {season && mine && <div><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>{ord(mine.rank)} of {table.data?.length}</div><div className="num" style={{ fontSize: 14, color: "var(--muted)" }}>{mine.points} points, {mine.wins} won, {mine.losses} lost, NRR {nrr(mine.nrr)}</div></div>}
            {season && !mine && !table.loading && <Muted>{season.status === "recruiting" ? `Recruiting, ${season.member_count} of ${season.capacity} clubs joined.` : "No table yet."}</Muted>}
          </Panel>
        </aside>
      </div>
    </Desk>
  );
}
