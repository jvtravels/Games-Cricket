import { useState } from "react";
import { useParams } from "../../../nav";
import { Phone, ErrText } from "../../../ui/kit";
import { Portrait, Raise } from "../../../ui/game";
import { Ico } from "../../../ui/art";
import { navigate } from "../../../nav";
import { api, ApiError } from "../../../api/client";
import { useServer } from "../../../api/server";
import { moneyUnit } from "../../../money";
import { WatchBtn } from "./Watch";
import { styleText } from "./Filters";
import { SpecChips } from "../Specialisations";
import { PriceGuide, TransferHistory } from "./PlayerHistory";
import { BidIntel } from "./Intel";
import { natText } from "../../../ui/overseas";
import { BackBtn, KV, State, endsAt, errMsg, fetchAuction, lakh, spoken, stepFor, timeLeft, useFetched, useServerClock } from "./shared";

export function ServerBid() {
  const { l: id } = useParams<{ l: string }>();
  const wallet = useServer((s) => s.wallet);
  const country = useServer((s) => s.me?.club?.country ?? null);
  const clock = useServerClock();
  const [text, setText] = useState<string | null>(null);
  const [askBuy, setAskBuy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "err" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const r = useFetched(() => fetchAuction(String(id)), [id], 3000, !ended, (a) => { clock.sync(a.server_time); });
  const a = r.data;
  const left = a ? Date.parse(a.end_at) - clock.now() : 0;
  const closed = !!a && (a.status !== "open" || left <= 0);
  if (closed && !ended) setEnded(true);

  const back = <BackBtn label="market" onClick={() => navigate("market")} />;
  if (!a) {
    return (
      <Phone active="Market" title="Auction detail">
        {back}
        {r.loading ? <div style={{ color: "var(--muted)" }}>Loading the auction…</div>
          : !id ? <State icon="gavel" label="No auction" title="Pick an auction from Market"><div style={{ marginTop: 8 }}><button type="button" className="btn p" onClick={() => navigate("market")}>Open Market</button></div></State>
          : <State tone="err" icon="clock" label="Not available" title="This auction didn't load">{r.error}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => void r.reload()}>Try again</button></div></State>}
      </Phone>
    );
  }
  const p = a.player;
  const head = (chip: React.ReactNode) => (
    <div className="row" style={{ gap: 12 }}>
      <Portrait n={p.name} size={64} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{p.name}</div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.role}, age {p.age}, rating {p.rating}, potential {p.potential}</div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>{styleText(p)}</div>
        {p.nationality && <div style={{ fontSize: 12, color: "var(--muted)" }}>{natText(p.nationality, country)}</div>}
        <SpecChips codes={p.specialisations} />
        <div style={{ marginTop: 6 }}>{chip}</div>
      </div>
    </div>
  );

  if (closed) {
    const won = a.my_state ? a.my_state === "won" : a.i_am_leading && a.my_max_lakh != null;
    const settling = a.my_state === "awaiting_settlement";
    return (
      <Phone active="Market" title="Auction detail" sub="Closed, read-only">
        {back}
        <div className="raise" style={{ padding: 14, display: "grid", gap: 10 }}>
          {head(<span className="chip gate"><Ico n="lock" size={14} />Closed, read-only</span>)}
          <div className="div" />
          <div className="serif num" style={{ fontSize: 28, fontWeight: 800 }}>{lakh(a.current_price_lakh)}</div>
          <div style={{ fontSize: 14, color: "var(--muted)" }}>{a.status === "open" ? "Settling" : a.status === "settled" || a.status === "sold" ? "Final price" : `Status: ${a.status}`}, {a.bid_count} bid{a.bid_count === 1 ? "" : "s"}</div>
        </div>
        {won && <State tone="ok" icon="shield" label="Won" title={`${p.name} is yours`}>You paid {lakh(a.current_price_lakh)}, never more than your private maximum. Place them in your lineup from the squad tab.</State>}
        {settling && <State icon="clock" label="Settling" title="Time is up, the result is being confirmed">If you were leading, the player joins your squad shortly. Check My bids.</State>}
        {!won && !settling && a.my_max_lakh != null && <State icon="lock" label="Lost" title="You did not win this auction">Your reserved purse is released. Nothing was charged.</State>}
        {a.i_am_seller && <State icon="lock" label="Your listing" title="This listing has ended">Check My listings for the outcome.</State>}
        <TransferHistory playerId={p.id} />
        <button type="button" className="btn s" style={{ width: "100%" }} onClick={() => { void useServer.getState().load(); navigate("market"); }}>Back to market</button>
      </Phone>
    );
  }

  const min = a.min_next_bid_lakh;
  const step = stepFor(a.current_price_lakh);
  const mine = a.my_max_lakh ?? 0;
  const u = moneyUnit();
  const parsed = text === null ? Math.max(min, mine + step) : (u.parse(text) || 0);
  const set = (n: number) => { setText(u.text(Math.max(0, n))); setMsg(null); };
  const final = left <= 60_000;
  const hasBid = a.my_max_lakh != null;

  const submit = async () => {
    setBusy(true); setMsg(null);
    try {
      const b = await api.bid(a.id, parsed);
      setText(null);
      setMsg({ tone: "ok", text: b.leading ? "Bid placed. You are leading and your maximum stays private." : "Bid placed, but a rival's maximum is higher. Raise it to retake the lead." });
      await Promise.all([r.reload(), useServer.getState().load()]);
    } catch (e) {
      setMsg({ tone: "err", text: errMsg(e) });
      if (e instanceof ApiError && e.status === 409) void r.reload();
    } finally { setBusy(false); }
  };
  const buyNow = async () => {
    setBusy(true); setMsg(null); setAskBuy(false);
    try { await api.buyNow(a.id); await Promise.all([r.reload(), useServer.getState().load()]); setMsg({ tone: "ok", text: `Bought ${p.name}.` }); }
    catch (e) { setMsg({ tone: "err", text: errMsg(e) }); }
    finally { setBusy(false); }
  };

  return (
    <Phone active="Market" title="Auction detail" sub={a.is_system ? "New talent, live" : "Player sale, live"}>
      {back}
      <Raise glow style={{ padding: 14, display: "grid", gap: 10 }}>
        {head(<span className="row" style={{ gap: 6, flexWrap: "wrap" }}><span className="chip live">{final ? "Live, final minute" : "Live auction"}</span>{a.is_system && <span className="chip" style={{ borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>New talent</span>}</span>)}
        <div className="div" />
        <div style={{ textAlign: "center" }}>
          <div className="lbl">Ends in</div>
          <div className="serif num" aria-hidden style={{ fontSize: left >= 86_400_000 ? 40 : left >= 3_600_000 ? 48 : 56, fontWeight: 800, lineHeight: 1, color: final ? "var(--ball-t)" : "var(--ink)" }}>{timeLeft(left)}</div>
          {a.listed_at && (() => {
            const total = Date.parse(a.end_at) - Date.parse(a.listed_at);
            const gone = total > 0 ? Math.min(1, Math.max(0, 1 - left / total)) : 1;
            return (
              <div aria-hidden style={{ height: 6, borderRadius: 3, background: "var(--line)", margin: "10px 0 0", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${gone * 100}%`, background: final ? "var(--ball-t)" : "#3D63F5" }} />
              </div>
            );
          })()}
          <div className="num" style={{ fontSize: 13, marginTop: 6 }}>Ends {endsAt(a.end_at, clock.now())}</div>
          <span role="timer" aria-live="off" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{spoken(left)} left</span>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>Late bids extend the end time</div>
        </div>
        <div className="div" />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div><div className="lbl">{a.bid_count ? "Current price" : "Reserve price"}</div><div className="serif num" style={{ fontSize: 28, fontWeight: 800 }}>{lakh(a.current_price_lakh)}</div></div>
          <div style={{ textAlign: "right" }}><div className="lbl">Next minimum</div><div className="serif num" style={{ fontSize: 28, fontWeight: 800 }}>{lakh(min)}</div></div>
        </div>
        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{a.is_system ? "New talent from BOUNDARY, no previous club" : a.seller_name ? `Listed by ${a.seller_name}` : ""}</div>
          {!a.i_am_seller && <WatchBtn id={a.id} watched={a.watched} name={p.name} big onChange={() => void r.reload()} />}
        </div>
      </Raise>

      {a.i_am_seller && <State icon="lock" label="Your listing" title="You can't bid on your own player">{a.bid_count === 0 ? "No bids yet. You can cancel from My listings while there are none." : "Bids are in. The sale completes when the timer ends."}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => navigate("s13")}>My listings</button></div></State>}
      {!a.i_am_seller && a.i_am_leading && <State tone="warn" icon="shield" label="You are leading" title="You are in front">Your maximum of {lakh(mine)} is private. If a rival goes past it, your held purse is released.</State>}
      {!a.i_am_seller && hasBid && !a.i_am_leading && <State tone="warn" icon="bell" label="Outbid" title={`A rival is ahead at ${lakh(a.current_price_lakh)}`}>Your maximum of {lakh(mine)} was passed. Bid {lakh(min)} or more to retake the lead.</State>}
      {msg && <State tone={msg.tone} icon={msg.tone === "ok" ? "shield" : "credit"} label={msg.tone === "ok" ? "Done" : "Bid not placed"} title={msg.text} />}
      {r.error && <ErrText size={13}>{r.error} Retrying.</ErrText>}

      {!a.i_am_seller && <>
        <div>
          <div className="row" style={{ justifyContent: "space-between" }}><label htmlFor="max" className="lbl">Your maximum, private ({u.symbol}, {u.name})</label><span className="row" style={{ gap: 4, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={14} />Rivals never see it</span></div>
          <div className="row" style={{ gap: 8, marginTop: 6 }}>
            <button type="button" className="btn s" aria-label={`Lower maximum by ${lakh(step)}`} style={{ width: 52, flex: "none", padding: 0 }} onClick={() => set(parsed - step)}>-</button>
            <div className="card row num" style={{ flex: 1, minWidth: 0, height: 56, padding: "0 12px", borderWidth: 2, borderColor: "var(--pitch)", gap: 6 }}>
              <span style={{ fontSize: 22, fontWeight: 800, color: "var(--muted)" }}>{u.symbol}</span>
              <input id="max" inputMode={u.inputMode} value={text ?? u.text(parsed)} onChange={(e) => { setText(u.clean(e.target.value)); setMsg(null); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !busy) void submit(); }} aria-label={`Your private maximum in ${u.name}`}
                size={1} style={{ all: "unset", flex: 1, minWidth: 0, width: "100%", fontSize: 30, fontWeight: 800, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }} />
              <span style={{ fontSize: 14, color: "var(--muted)" }}>{u.short}</span>
            </div>
            <button type="button" className="btn s" aria-label={`Raise maximum by ${lakh(step)}`} style={{ width: 52, flex: "none", padding: 0 }} onClick={() => set(parsed + step)}>+</button>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 8 }}>{[step, step * 2, step * 5].map((x) => <button type="button" key={x} className="btn s num" style={{ flex: 1, minHeight: 44 }} onClick={() => set(parsed + x)}>+{lakh(x)}</button>)}</div>
        </div>
        <Raise style={{ padding: 12, display: "grid", gap: 6 }}>
          <div style={{ fontSize: 13 }}>You pay one step above the runner-up, never above your maximum. The server holds your maximum until the auction ends.</div>
          <div className="div" />
          <KV k="Your maximum" v={lakh(parsed)} />
          <KV k="Available purse" v={wallet ? lakh(wallet.purse_available) : "…"} />
          {hasBid && <KV k="Currently held" v={lakh(mine)} />}
        </Raise>
        <button type="button" className="btn p" disabled={busy || parsed <= 0} style={{ width: "100%", minHeight: 56, fontSize: 17 }} onClick={() => void submit()}>{busy ? "Placing…" : hasBid ? "Raise my maximum" : "Place bid"}</button>
        {a.buy_now_lakh != null && !askBuy && <button type="button" className="btn s num" disabled={busy} style={{ width: "100%" }} onClick={() => setAskBuy(true)}>Buy now for {lakh(a.buy_now_lakh)}</button>}
        {a.buy_now_lakh != null && askBuy && (
          <State tone="warn" icon="lock" label="Confirm" title={`Buy ${p.name} for ${lakh(a.buy_now_lakh)}?`}>
            The auction ends now and the price leaves your purse. This cannot be undone.
            <div className="row" style={{ gap: 8, marginTop: 8 }}>
              <button type="button" className="btn p num" style={{ flex: 1 }} disabled={busy} onClick={() => void buyNow()}>{busy ? "Buying…" : "Yes, buy now"}</button>
              <button type="button" className="btn s" style={{ flex: 1 }} disabled={busy} onClick={() => setAskBuy(false)}>Go back</button>
            </div>
          </State>
        )}
        <BidIntel auctionId={a.id} max={parsed} version={a.bid_count} />
      </>}
      <div className="card" style={{ padding: "6px 14px" }}><PriceGuide playerId={p.id} /></div>
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn s" style={{ flex: 1, minHeight: 44 }} onClick={() => navigate(`player?p=${p.id}`)}>Full player profile</button>
        <button type="button" className="btn s" style={{ flex: 1, minHeight: 44 }} onClick={() => navigate("trends")}>Market trends</button>
      </div>
      <TransferHistory playerId={p.id} />
    </Phone>
  );
}
