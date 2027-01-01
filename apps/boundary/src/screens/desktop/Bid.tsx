import { useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { navigate } from "../../nav";
import { api, ApiError } from "../../api/client";
import { qk, reloadClub, useApiQuery, useWallet } from "../../api/queries";
import { Portrait, PlayerRow } from "../../ui/game";
import { Ico } from "../../ui/art";
import { BackBtn, KV, State, errMsg, fetchAuction, fmt, lakh, spoken, stepFor, useServerClock } from "../server/market/shared";
import { Desk, Err, Loading, Meter, Panel, Seam } from "./parts";
import { ErrText } from "../../ui/kit";

export function DesktopBid() {
  const { l: id } = useLocalSearchParams<{ l: string }>();
  const wallet = useWallet().data;
  const clock = useServerClock();
  const [text, setText] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "err" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const r = useApiQuery(qk.auction(String(id)), () => fetchAuction(String(id)), { pollMs: 3000, active: !ended, onData: (a) => { clock.sync(a.server_time); } });
  const a = r.data;
  const left = a ? Date.parse(a.end_at) - clock.now() : 0;
  const closed = !!a && (a.status !== "open" || left <= 0);
  if (closed && !ended) setEnded(true);
  const similar = useApiQuery(qk.auctions({ limit: 12 }), () => api.auctions({ limit: 12 }));

  const crumb = <BackBtn label="market" onClick={() => navigate("market")} />;
  if (!a) {
    return (
      <Desk active="Market">
        {crumb}
        {r.loading ? <Loading what="the auction" /> : <Err message={r.error ?? "This auction didn't load."} onRetry={() => void r.reload()} />}
      </Desk>
    );
  }
  const p = a.player;
  const skills: [string, number][] = [["Batting", p.batting], ["Bowling", p.bowling], ["Fielding", p.fielding], ["Power", p.power], ["Accuracy", p.accuracy], ["Composure", p.composure], ["Vs pace", p.pace_handling], ["Vs spin", p.spin_handling]];
  const sim = (similar.data?.items ?? []).filter((x) => x.id !== a.id && x.status === "open" && x.player.role === p.role).slice(0, 2);

  const min = a.min_next_bid_lakh;
  const step = stepFor(a.current_price_lakh);
  const mine = a.my_max_lakh ?? 0;
  const parsed = text === null ? Math.max(min, mine + step) : Math.floor(Number(text.replace(/[^0-9]/g, "")) || 0);
  const set = (n: number) => { setText(String(Math.max(0, n))); setMsg(null); };
  const final = left <= 60_000;
  const hasBid = a.my_max_lakh != null;

  const submit = async () => {
    setBusy(true); setMsg(null);
    try {
      const b = await api.bid(a.id, parsed);
      setText(null);
      setMsg({ tone: "ok", text: b.leading ? "Bid placed. You are leading and your maximum stays private." : "Bid placed, but a rival's maximum is higher. Raise it to retake the lead." });
      await Promise.all([r.reload(), reloadClub()]);
    } catch (e) {
      setMsg({ tone: "err", text: errMsg(e) });
      if (e instanceof ApiError && e.status === 409) void r.reload();
    } finally { setBusy(false); }
  };
  const buyNow = async () => {
    setBusy(true); setMsg(null);
    try { await api.buyNow(a.id); await Promise.all([r.reload(), reloadClub()]); setMsg({ tone: "ok", text: `Bought ${p.name}.` }); }
    catch (e) { setMsg({ tone: "err", text: errMsg(e) }); }
    finally { setBusy(false); }
  };

  const won = closed && a.i_am_leading && a.my_max_lakh != null;
  return (
    <Desk active="Market">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1fr)", gap: 24, alignItems: "start" }}>
        <section style={{ display: "grid", gap: 18, alignContent: "start", minWidth: 0 }}>
          {crumb}
          <div className="raise row" style={{ padding: 22, gap: 24, alignItems: "flex-start" }}>
            <Portrait n={p.name} size={160} />
            <div style={{ flex: 1, display: "grid", gap: 12, minWidth: 0 }}>
              <h1 className="serif" style={{ margin: 0, fontSize: 44, lineHeight: 1 }}>{p.name}</h1>
              <div style={{ color: "var(--muted)", fontSize: 16 }}>{p.role}, age {p.age}{a.seller_name ? `, listed by ${a.seller_name}` : ""}</div>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><span className="chip num">Rating {p.rating}</span><span className="chip num">Potential {p.potential}</span><span className="chip">{a.kind === "peer" ? "Peer auction" : a.kind}</span></div>
              <Seam />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 28px" }}>
                {skills.map(([k, v]) => <div key={k}><div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>{k}</span><b>{v}</b></div><Meter v={v} /></div>)}
              </div>
            </div>
          </div>
          {sim.length > 0 && (
            <Panel title="Similar lots">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {sim.map((x) => (
                  <button type="button" key={x.id} onClick={() => navigate(`bid?l=${x.id}`)} style={{ all: "unset", cursor: "pointer", display: "block" }}>
                    <PlayerRow n={x.player.name} role={`${x.player.role}, ${x.player.age}`} ovr={x.player.rating} h={68} right={<span className="num" style={{ fontWeight: 800 }}>{lakh(x.current_price_lakh)}</span>} />
                  </button>
                ))}
              </div>
            </Panel>
          )}
        </section>
        <aside className={closed ? "raise" : "raise glow"} style={{ position: "relative", padding: 26, display: "grid", gap: 14, alignContent: "start", minWidth: 0 }}>
          {closed ? (
            <>
              <span className="chip gate" style={{ justifySelf: "start" }}><Ico n="lock" size={14} />Closed, read-only</span>
              <div><div className="lbl">Final price</div><div className="serif num" style={{ fontSize: 56, fontWeight: 800, lineHeight: 1 }}>{lakh(a.current_price_lakh)}</div><div style={{ fontSize: 14, color: "var(--muted)" }}>{a.status === "open" ? "Settling" : `Status: ${a.status}`}, {a.bid_count} bid{a.bid_count === 1 ? "" : "s"}</div></div>
              {won && <State tone="ok" icon="shield" label="Won" title={`${p.name} is yours`}>You paid {lakh(a.current_price_lakh)}, never more than your private maximum. Place them in your lineup from the squad tab.</State>}
              {!won && hasBid && <State icon="lock" label="Lost" title="You did not win this auction">Your reserved purse is released. Nothing was charged.</State>}
              {a.i_am_seller && <State icon="lock" label="Your listing" title="This listing has ended">Check My listings for the outcome.</State>}
              <button type="button" className="btn s" onClick={() => { void reloadClub(); navigate("market"); }}>Back to market</button>
            </>
          ) : (
            <>
              <div className="row" style={{ justifyContent: "space-between" }}><span className="lbl">Time left</span><span className={final ? "chip live" : "chip"}>{final ? "Final minute" : "Live auction"}</span></div>
              <div className="serif num" aria-hidden style={{ fontSize: 56, fontWeight: 800, lineHeight: 1, color: final ? "var(--ball-t)" : "var(--ink)" }}>{fmt(left)}</div>
              <span role="timer" aria-live="off" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{spoken(left)} left</span>
              <div style={{ fontSize: 13, color: "var(--muted)" }}>Late bids extend the end time</div>
              <Seam />
              <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
                <div><div className="lbl">{a.bid_count ? "Current price" : "Reserve price"}</div><div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>{lakh(a.current_price_lakh)}</div></div>
                <div style={{ textAlign: "right" }}><div className="lbl">Next minimum</div><div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>{lakh(min)}</div></div>
              </div>
              {a.i_am_seller && <State icon="lock" label="Your listing" title="You can't bid on your own player">{a.bid_count === 0 ? "No bids yet. You can cancel from My listings while there are none." : "Bids are in. The sale completes when the timer ends."}<div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => navigate("s13")}>My listings</button></div></State>}
              {!a.i_am_seller && a.i_am_leading && <State tone="warn" icon="shield" label="You are leading" title="You are in front">Your maximum of {lakh(mine)} is private. If a rival goes past it, your held purse is released.</State>}
              {!a.i_am_seller && hasBid && !a.i_am_leading && <State tone="warn" icon="bell" label="Outbid" title={`A rival is ahead at ${lakh(a.current_price_lakh)}`}>Your maximum of {lakh(mine)} was passed. Bid {lakh(min)} or more to retake the lead.</State>}
              {msg && <State tone={msg.tone} icon={msg.tone === "ok" ? "shield" : "credit"} label={msg.tone === "ok" ? "Done" : "Bid not placed"} title={msg.text} />}
              {r.error && <ErrText size={13}>{r.error} Retrying.</ErrText>}
              {!a.i_am_seller && (
                <>
                  <Seam />
                  <div>
                    <div className="row" style={{ justifyContent: "space-between" }}><label htmlFor="dmax" className="lbl">Your maximum, private (₹ lakh)</label><span className="row" style={{ gap: 4, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={14} />Rivals never see it</span></div>
                    <div className="row" style={{ gap: 8, marginTop: 6 }}>
                      <button type="button" className="btn s" aria-label={`Lower maximum by ${step} lakh`} style={{ width: 52, padding: 0 }} onClick={() => set(parsed - step)}>-</button>
                      <div className="card row num" style={{ flex: 1, height: 64, padding: "0 16px", borderWidth: 2, borderColor: "var(--pitch)", gap: 6 }}>
                        <span style={{ fontSize: 22, fontWeight: 800, color: "var(--muted)" }}>₹</span>
                        <input id="dmax" inputMode="numeric" pattern="[0-9]*" value={text ?? String(parsed)} onChange={(e) => { setText(e.target.value.replace(/[^0-9]/g, "")); setMsg(null); }}
                          onKeyDown={(e) => { if (e.key === "Enter" && !busy) void submit(); }} aria-label="Your private maximum in lakh"
                          style={{ all: "unset", flex: 1, minWidth: 0, fontSize: 30, fontWeight: 800, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }} />
                        <span style={{ fontSize: 14, color: "var(--muted)" }}>L</span>
                      </div>
                      <button type="button" className="btn s" aria-label={`Raise maximum by ${step} lakh`} style={{ width: 52, padding: 0 }} onClick={() => set(parsed + step)}>+</button>
                    </div>
                    <div className="row" style={{ gap: 8, marginTop: 8 }}>{[step, step * 2, step * 5].map((x) => <button type="button" key={x} className="btn s num" style={{ flex: 1, minHeight: 44 }} onClick={() => set(parsed + x)}>+{x} L</button>)}</div>
                  </div>
                  <div style={{ background: "var(--field)", borderRadius: 6, padding: 14, fontSize: 14 }}><b>How you pay:</b> one step above the runner-up, never above your maximum. The server holds your maximum until the auction ends.</div>
                  <div style={{ display: "grid", gap: 2 }}>
                    <KV k="Your maximum" v={lakh(parsed)} />
                    <KV k="Available purse" v={wallet ? lakh(wallet.purse_available) : "…"} />
                    {hasBid && <KV k="Currently held" v={lakh(mine)} />}
                  </div>
                  <button type="button" className="btn p" disabled={busy || parsed <= 0} style={{ minHeight: 58, fontSize: 17 }} onClick={() => void submit()}>{busy ? "Placing…" : hasBid ? "Raise my maximum" : "Place maximum bid"}</button>
                  {a.buy_now_lakh != null && <button type="button" className="btn s num" disabled={busy} onClick={() => void buyNow()}>Buy now for {lakh(a.buy_now_lakh)}</button>}
                  <div className="row" style={{ gap: 8, fontSize: 12, color: "var(--muted)", justifyContent: "center" }}><Ico n="lock" size={16} />Retrying after a timeout never bids twice.</div>
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </Desk>
  );
}
