import { useMemo, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { Phone, Cr } from "../../ui/kit";
import { Portrait, Raise } from "../../ui/game";
import { Ico } from "../../ui/art";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { MAX_SQUAD, inc, nextMin, type BidError } from "../../game/auction";
import { BackBtn, KV, State, fmt, mineOf, spoken, useNow } from "./shared";

type Fail = BidError | null;

export default function Bid() {
  const { l: id } = useLocalSearchParams<{ l: string }>();
  const listing = useGame((s) => s.listings.find((x) => x.id === id));
  const available = useGame((s) => s.cr - s.listings.filter((l) => l.status === "live" && l.leader === "user").reduce((a, l) => a + l.userMax, 0));
  const squadN = useGame((s) => s.squad.length);
  const now = useNow();
  const [text, setText] = useState<string | null>(null);
  const [fail, setFail] = useState<Fail>(null);

  const l = listing;
  const min = l ? nextMin(l) : 0;
  const step = l ? inc(l.current) : 1;
  const maxVal = text === null ? Math.max(min, l?.userMax ?? 0) : Math.floor(Number(text.replace(/[^0-9]/g, "")) || 0);
  const set = (n: number) => { setText(String(Math.max(0, n))); setFail(null); };
  const secLeft = l ? Math.ceil((l.endsAt - now) / 1000) : 0;
  const announce = useMemo(() => (secLeft > 0 && secLeft % 15 === 0 ? spoken(secLeft * 1000) : undefined), [secLeft]);

  if (!l) {
    return (
      <Phone active="Market" title="Auction detail">
        <BackBtn label="market" onClick={() => navigate("market")} />
        <State tone="warn" icon="clock" label="Not found" title="This auction is no longer listed">Closed auctions are kept for a few minutes. Browse the live market for another player.</State>
        <button type="button" className="btn p" style={{ width: "100%" }} onClick={() => navigate("market")}>Browse the market</button>
      </Phone>
    );
  }

  const m = mineOf(l);
  const ended = l.status !== "live" || now >= l.endsAt;
  const sub = `${l.player.role}, age ${l.player.age}, rating ${l.player.ovr}`;
  const head = (chip: React.ReactNode) => (
    <div className="row" style={{ gap: 12 }}>
      <Portrait n={l.player.name} size={64} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{l.player.name}</div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</div>
        <div style={{ marginTop: 6 }}>{chip}</div>
      </div>
    </div>
  );

  if (ended) {
    const won = l.status === "won" || (l.status === "live" && l.leader === "user");
    const price = l.finalPrice ?? l.current;
    return (
      <Phone active="Market" title="Auction detail" sub="Closed, read-only">
        <BackBtn label="market" onClick={() => navigate("market")} />
        <div className="raise" style={{ padding: 14, display: "grid", gap: 10, borderColor: "var(--pitch)" }}>
          {head(<span className="chip gate"><Ico n="lock" size={14} />Closed, read-only</span>)}
          <div className="div" />
          <div className="lbl">{won ? "Won by" : "Sold to"}</div>
          <div className="serif" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>{won ? "You" : "Another club"}</div>
          <div className="num" style={{ fontSize: 14, color: "var(--muted)" }}>Final price CR {price}, {l.bids} bid{l.bids === 1 ? "" : "s"}</div>
        </div>
        {won
          ? <State tone="ok" icon="shield" label="Won" title={`${l.player.name} joined your squad`}>You paid CR {price}, never more than your private maximum. Check the squad tab to place them in your lineup.</State>
          : m === "lost"
            ? <State icon="lock" label="Lost" title="You did not win this auction">Your reserved credits are back in your balance. Nothing was charged.</State>
            : <State icon="lock" label="Bidding closed" title="This auction has ended">No more bids can be placed. Similar players are listed in the market.</State>}
        <div className="card" style={{ padding: "8px 14px" }}><KV k={won ? "Price paid" : "Final price"} v={`CR ${price}`} /><KV k="Total bids" v={l.bids} /></div>
        <button type="button" className="btn s" style={{ width: "100%" }} onClick={() => navigate("market")}>Back to market</button>
      </Phone>
    );
  }

  const final = secLeft <= 60;
  const youLead = m === "leading";
  const extra = maxVal - (youLead ? l.userMax : 0);
  const submit = () => {
    const r = useGame.getState().placeBid(l.id, maxVal);
    if (r === "ok") { setFail(null); setText(null); useGame.getState().say("Bid placed. Your maximum stays private."); }
    else setFail(r);
  };

  return (
    <Phone active="Market" title="Auction detail" sub="Peer auction, live">
      <BackBtn label="market" onClick={() => navigate("market")} />
      <Raise glow style={{ padding: 14, display: "grid", gap: 10 }}>
        {head(<span className="chip live">{final ? "Live, final minute" : "Live auction"}</span>)}
        <div className="div" />
        <div style={{ textAlign: "center" }}>
          <div className="lbl">Ends in</div>
          <div className="serif num" aria-hidden style={{ fontSize: 68, fontWeight: 800, lineHeight: 1, color: final ? "var(--ball-t)" : "var(--ink)" }}>{fmt(l.endsAt - now)}</div>
          <span className="sr-only" role="timer" aria-live="off" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{spoken(l.endsAt - now)} left</span>
          <div aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{announce}</div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>Extends 2 min on late bids</div>
        </div>
        <div className="div" />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div><div className="lbl">{l.bids ? "Current price" : "Reserve price"}</div><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>CR {l.current}</div></div>
          <div style={{ textAlign: "right" }}><div className="lbl">Next minimum</div><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>CR {min}</div></div>
        </div>
      </Raise>

      {youLead && <State tone="warn" icon="shield" label="You are leading" title={l.current >= l.userMax ? "Your proxy is at its limit" : "You are in front"}>
        {l.current >= l.userMax ? `A rival bid above CR ${l.current} would outbid you. ` : ""}Your maximum is private and stays private.</State>}
      {m === "outbid" && <State tone="warn" icon="bell" label="Outbid" title={`A rival bid CR ${l.current} on ${l.player.name}`}>
        Your maximum of CR {l.userMax} was passed. Your reserved credits are back in your balance. Bid CR {min} or more to retake the lead.</State>}

      {fail === "below_min" && <State tone="err" icon="credit" label="Bid not placed" title={`The minimum is CR ${min}`}>Raise your maximum to at least CR {min}. Nothing was held.</State>}
      {fail === "insufficient" && <State tone="err" icon="credit" label="Bid not placed" title={`You need CR ${Math.max(0, extra - available)} more for this bid`}>
        Your maximum of CR {maxVal} is above your spendable CR {available}. Nothing was held and your balance is unchanged.
        <div style={{ marginTop: 8 }}><button type="button" className="btn s num" disabled={available < min} onClick={() => set(Math.min(available + (youLead ? l.userMax : 0), maxVal))}>Bid CR {available + (youLead ? l.userMax : 0)} instead</button></div></State>}
      {fail === "squad_full" && <State tone="err" icon="user" label="Bid not placed" title={`Your squad is full at ${squadN} of ${MAX_SQUAD}`}>A winning bid needs a free squad slot. Nothing was held and your credits are unchanged.
        <div style={{ marginTop: 8 }}><button type="button" className="btn s" onClick={() => navigate("squad")}>Open squad</button></div></State>}
      {fail === "ended" && <State tone="warn" icon="lock" label="Bidding closed" title="This auction has just ended">No bid was placed and nothing was held.</State>}

      <div>
        <div className="row" style={{ justifyContent: "space-between" }}><label htmlFor="max" className="lbl">Your maximum, private</label><span className="row" style={{ gap: 4, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={14} />Rivals never see it</span></div>
        <div className="row" style={{ gap: 8, marginTop: 6 }}>
          <button type="button" className="btn s" aria-label={`Lower maximum by ${step}`} style={{ width: 52, padding: 0 }} onClick={() => set(maxVal - step)}>-</button>
          <div className="card row num" style={{ flex: 1, height: 56, padding: "0 12px", borderWidth: 2, borderColor: "var(--pitch)", gap: 6 }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: "var(--muted)" }}>CR</span>
            <input id="max" inputMode="numeric" pattern="[0-9]*" value={text ?? String(maxVal)} onChange={(e) => { setText(e.target.value.replace(/[^0-9]/g, "")); setFail(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); }} aria-label="Your private maximum in credits"
              style={{ all: "unset", flex: 1, minWidth: 0, fontSize: 30, fontWeight: 800, color: "var(--ink)", fontVariantNumeric: "tabular-nums" }} />
          </div>
          <button type="button" className="btn s" aria-label={`Raise maximum by ${step}`} style={{ width: 52, padding: 0 }} onClick={() => set(maxVal + step)}>+</button>
        </div>
        <div className="row" style={{ gap: 8, marginTop: 8 }}>{[step, step * 2, step * 5].map((x) => <button type="button" key={x} className="btn s num" style={{ flex: 1, minHeight: 44 }} onClick={() => set(maxVal + x)}>+{x}</button>)}</div>
      </div>

      <Raise style={{ padding: 12, display: "grid", gap: 6 }}>
        <div style={{ fontSize: 13 }}>You pay one CR {step} step above the runner-up, never above your maximum.</div>
        <div className="div" />
        <KV k="Held for this bid" v={`CR ${maxVal}`} />
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Available after</span><Cr v={available - extra} /></div>
        <KV k="Squad slots" v={`${squadN} / ${MAX_SQUAD}`} />
        {l.userMax > 0 && <KV k="Your current maximum" v={`CR ${l.userMax}`} />}
      </Raise>
      <button type="button" className="btn p" style={{ width: "100%", minHeight: 56, fontSize: 17 }} onClick={submit}>{youLead || m === "outbid" ? "Raise my maximum" : "Place bid"}</button>
    </Phone>
  );
}
