import type { CSSProperties, ReactNode } from "react";
import { Phone, Bp, Cr, Coins, Meter, Icon } from "./kit";
import { PlayerRow, Comm, OverStrip } from "./game";
import { Coin3, Stumps3, Trophy3, Credit3 } from "./art3d";
import { Ico } from "./art";

/* Group "Edge cases and states": E01 to E20. UI-only, fictional data.
   Every state says what happened in plain words and offers one clear next action. Errors never apologise or blame. */

type Tone = "err" | "warn" | "info" | "ok";

const toneStyle = (t: Tone): CSSProperties =>
  t === "err" ? { border: "1.5px solid var(--ball)", background: "rgba(217,58,38,.08)" }
  : t === "warn" ? { border: "1.5px dashed var(--bail)", background: "transparent" }
  : t === "ok" ? { border: "1px solid var(--pitch)", background: "var(--pitch-d)" }
  : { border: "1px solid var(--line)", background: "var(--card)" };

const toneText = (t: Tone) => (t === "err" ? "var(--ball-t)" : t === "warn" ? "var(--bail)" : "var(--pitch-t)");

/* Statement card: icon, headline with a text state label, then plain explanation. */
function State({ tone = "info", icon, label, title, children, style }: { tone?: Tone; icon: string; label: string; title: string; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div role={tone === "err" ? "alert" : "status"} style={{ borderRadius: 6, padding: 14, display: "grid", gap: 8, ...toneStyle(tone), ...style }}>
      <div className="row" style={{ gap: 8, color: toneText(tone) }}>
        <Ico n={icon} size={20} />
        <span style={{ fontSize: 12, fontWeight: 700 }}>{label}</span>
      </div>
      <div className="serif" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.15 }}>{title}</div>
      {children && <div style={{ fontSize: 15, lineHeight: 1.4, color: "var(--ink)" }}>{children}</div>}
    </div>
  );
}

const KV = ({ k, v, style }: { k: string; v: ReactNode; style?: CSSProperties }) => (
  <div className="row" style={{ justifyContent: "space-between", minHeight: 30, gap: 12, ...style }}>
    <span style={{ fontSize: 14, color: "var(--muted)" }}>{k}</span>
    <span className="num" style={{ fontWeight: 700, fontSize: 15, textAlign: "right" }}>{v}</span>
  </div>
);

function Back({ to }: { to: string }) {
  return (
    <span className="row" role="button" aria-label={`Back to ${to}`} style={{ gap: 4, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15, minHeight: 44, display: "inline-flex", alignItems: "center" }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
      Back to {to}
    </span>
  );
}

function PlayerHead({ name, sub, chip }: { name: string; sub: string; chip?: ReactNode }) {
  return (
    <div className="row" style={{ gap: 12 }}>
      <div style={{ width: 44, height: 44, borderRadius: 44, background: "var(--field)", color: "var(--pitch-x)", display: "grid", placeItems: "center", fontWeight: 800, flex: "none" }} aria-hidden>
        {name.split(" ").map((x) => x[0]).join("")}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{name}</div>
        <div style={{ fontSize: 13, color: "var(--muted)" }}>{sub}</div>
      </div>
      {chip}
    </div>
  );
}

const Btn = ({ k = "p", children, disabled, style }: { k?: "p" | "s" | "g"; children: ReactNode; disabled?: boolean; style?: CSSProperties }) => (
  <button className={`btn ${k}`} disabled={disabled} aria-disabled={disabled} style={{ width: "100%", ...(disabled ? { opacity: 0.45, cursor: "not-allowed" } : {}), ...style }}>{children}</button>
);

/* ---------- E01 Auction last minute ---------- */
export function E01AuctionLastMinute() {
  return (
    <Phone active="Market" title="Auction detail" sub="Peer auction, updated 1 second ago">
      <Back to="market" />
      <div className="raise glow" style={{ padding: 14, display: "grid", gap: 10 }}>
        <PlayerHead name="Sami Karlsen" sub="Fast bowler, age 26, rating 77" chip={<span className="chip live">Live, final minute</span>} />
        <div className="div" />
        <div style={{ textAlign: "center" }}>
          <div className="lbl">Ends in</div>
          <div className="serif num" style={{ fontSize: 68, fontWeight: 800, lineHeight: 1, color: "var(--ball-t)" }}>00:48</div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>Extends 2 min on late bids</div>
        </div>
        <div className="div" />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div><div className="lbl">Current price</div><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>CR 88</div></div>
          <div style={{ textAlign: "right" }}><div className="lbl">Next minimum</div><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>CR 93</div></div>
        </div>
      </div>
      <State tone="warn" icon="shield" label="You are leading" title="Your proxy is at its limit">
        A rival bid above CR 88 would outbid you. Your maximum is private and stays private.
      </State>
      <KV k="Your reserved credits" v="CR 90" />
      <Btn>Raise my maximum</Btn>
    </Phone>
  );
}

/* ---------- E02 Auction outbid ---------- */
export function E02AuctionOutbid() {
  return (
    <Phone active="Market" title="Auction detail" sub="Peer auction, updated 3 seconds ago">
      <Back to="my bids" />
      <State tone="warn" icon="bell" label="Outbid" title="A rival bid CR 71 on Mateo Salgado">
        Your bid of CR 65 was passed. Your reserved CR 65 is back in your balance.
      </State>
      <div className="card" style={{ padding: 14, display: "grid", gap: 4 }}>
        <PlayerHead name="Mateo Salgado" sub="Opening batter, age 24, rating 74" chip={<span className="chip live">Live</span>} />
        <div className="div" style={{ margin: "8px 0" }} />
        <KV k="Current price" v="CR 71" />
        <KV k="Ends in" v="00:41:20" />
        <KV k="Released to you" v="CR 65" />
        <KV k="Spendable now" v="CR 400" />
      </div>
      <div className="row" style={{ gap: 10, padding: "0 2px", alignItems: "flex-start" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="lock" size={20} /></span>
        <div style={{ fontSize: 13, color: "var(--muted)" }}>Your earlier maximum stays private. Rivals only ever see the price.</div>
      </div>
      <Btn>Bid CR 76 or more</Btn>
      <Btn k="s">Back to my bids</Btn>
    </Phone>
  );
}

/* ---------- E03 Auction sold, read only ---------- */
export function E03AuctionSold() {
  return (
    <Phone active="Market" title="Auction detail" sub="Closed, read-only">
      <Back to="market" />
      <div className="raise" style={{ padding: 14, display: "grid", gap: 10, borderColor: "var(--pitch)" }}>
        <div className="row" style={{ gap: 8 }}>
          <span className="chip gate"><Ico n="lock" size={14} />Closed, read-only</span>
        </div>
        <PlayerHead name="Dara Okonjo" sub="Spinner, age 29, rating 75" />
        <div className="div" />
        <div className="lbl">Sold to</div>
        <div className="serif" style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.05 }}>Harbour Hawks</div>
        <div className="num" style={{ fontSize: 14, color: "var(--muted)" }}>Final price CR 100, 14 bids, closed 9:12</div>
      </div>
      <div className="card" style={{ padding: "8px 14px" }}>
        <div className="lbl" style={{ marginTop: 4 }}>Receipt</div>
        <KV k="Sale price" v="CR 100" />
        <KV k="Seller fee, 5%" v="CR 5" />
        <KV k="Seller received" v="CR 95" />
        <KV k="Receipt" v="RC-20931" />
      </div>
      <State icon="lock" label="Bidding closed" title="This auction has ended">
        No more bids can be placed. Similar spinners are listed in the market.
      </State>
      <Btn k="s">Browse similar spinners</Btn>
    </Phone>
  );
}

/* ---------- E04 Bid rejected, insufficient CR ---------- */
export function E04BidInsufficient() {
  return (
    <Phone active="Market" title="Place bid" sub="Sami Karlsen, current price CR 58">
      <Back to="auction" />
      <State tone="err" icon="credit" label="Bid not placed" title="You need CR 35 more for this bid">
        Your maximum of CR 120 is above your spendable CR 85. Nothing was held and your balance is unchanged.
      </State>
      <div className="card" style={{ padding: "8px 14px" }}>
        <KV k="Your maximum" v="CR 120" />
        <KV k="Spendable credits" v="CR 85" />
        <KV k="Short by" v={<span style={{ color: "var(--ball-t)" }}>CR 35</span>} />
        <KV k="Held for this bid" v="CR 0" />
      </div>
      <div className="card row" style={{ padding: 12, gap: 12, alignItems: "flex-start", borderStyle: "dashed" }}>
        <span style={{ color: "var(--bail)", flex: "none" }}><Ico n="clock" size={22} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Your next grant is 75 CR</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Grants arrive every 28 days. The next one lands in 12 days. Credits are earned in play, never sold.</div>
        </div>
      </div>
      <Btn>Bid CR 85 instead</Btn>
      <Btn k="s">See my grant schedule</Btn>
    </Phone>
  );
}

/* ---------- E05 Bid rejected, roster full ---------- */
export function E05BidRosterFull() {
  return (
    <Phone active="Market" title="Place bid" sub="Mateo Salgado, current price CR 71">
      <Back to="auction" />
      <State tone="err" icon="user" label="Bid not placed" title="Your squad is full at 22 of 22">
        A winning bid needs a free squad slot. Nothing was held and your credits are unchanged.
      </State>
      <div className="card" style={{ padding: "8px 14px", display: "grid", gap: 6 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span style={{ fontSize: 14, color: "var(--muted)" }}>Squad slots used</span>
          <span className="num" style={{ fontWeight: 800 }}>22 of 22</span>
        </div>
        <Meter v={22} max={22} color="var(--ball)" />
        <KV k="Held for this bid" v="CR 0" />
      </div>
      <div style={{ fontSize: 14, color: "var(--muted)", padding: "0 2px" }}>Free a slot, then come back. The auction ends in 00:41:20.</div>
      <Btn>Release a player</Btn>
      <Btn k="s">List a player for sale</Btn>
      <Btn k="g">Back to auction</Btn>
    </Phone>
  );
}

/* ---------- E06 Bid timed out, retry safe ---------- */
export function E06BidTimeout() {
  return (
    <Phone active="Market" title="Place bid" sub="Sami Karlsen, current price CR 58">
      <Back to="auction" />
      <State tone="warn" icon="clock" label="Not confirmed yet" title="We did not get a reply">
        Retrying uses the same request, you will not be charged twice.
      </State>
      <div className="card" style={{ padding: "8px 14px" }}>
        <KV k="Bid" v="CR 63 maximum" />
        <KV k="Status" v="Waiting for the server" />
        <KV k="Credits held" v="Checked when you retry" />
        <KV k="Auction ends in" v="00:12:08" />
      </div>
      <div className="row" style={{ gap: 10, alignItems: "flex-start", padding: "0 2px" }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="shield" size={20} /></span>
        <div style={{ fontSize: 13, color: "var(--muted)" }}>The server remembers this request. If the first one did arrive, you will see that result instead of a second bid.</div>
      </div>
      <Btn>Retry the same bid</Btn>
      <Btn k="s">Check my bids first</Btn>
    </Phone>
  );
}

const StaleRow = ({ slot, mine, newer }: { slot: string; mine: string; newer: string }) => (
  <div style={{ display: "grid", gap: 2, padding: "8px 0", borderTop: "1px solid var(--line)" }}>
    <div className="lbl">{slot}</div>
    <div className="row" style={{ justifyContent: "space-between", fontSize: 14, gap: 8 }}>
      <span style={{ color: "var(--muted)", textDecoration: "line-through" }}>{mine}</span>
      <span style={{ fontWeight: 700 }}>{newer}</span>
    </div>
  </div>
);

/* ---------- E07 Lineup stale, 409 ---------- */
export function E07LineupStale() {
  return (
    <Phone active="Squad" title="Lineup" sub="Next fixture: Harbour Hawks, Sat 7:30 pm">
      <State tone="warn" icon="swap" label="Newer lineup found" title="Another device saved a newer lineup">
        Your tablet saved a lineup at 9:38. This phone was editing the 9:31 version, so your save was not applied.
      </State>
      <div className="card" style={{ padding: "8px 14px" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="lbl">What changed</span>
          <span className="lbl">Your edit, then newer</span>
        </div>
        <StaleRow slot="Opener 2" mine="Ilya Brandt" newer="Mateo Salgado" />
        <StaleRow slot="Wicketkeeper" mine="Noor Hadley" newer="Wren Castell" />
        <StaleRow slot="Bowler 5" mine="Dara Okonjo" newer="Sami Karlsen" />
        <StaleRow slot="Captain" mine="Mateo Salgado" newer="Mateo Salgado" />
      </div>
      <div style={{ fontSize: 13, color: "var(--muted)", padding: "0 2px" }}>Nothing was lost. Your unsaved edits stay on screen until you reload.</div>
      <Btn>Reload the newer lineup</Btn>
      <Btn k="s">Review my edits again</Btn>
    </Phone>
  );
}

const CheckRow = ({ ok, t, d }: { ok: boolean; t: string; d: string }) => (
  <div className="row" style={{ gap: 10, alignItems: "flex-start", padding: "9px 0", borderTop: "1px solid var(--line)" }}>
    <span style={{ color: ok ? "var(--pitch-t)" : "var(--ball-t)", flex: "none", marginTop: 1 }}><Ico n={ok ? "shield" : "bell"} size={20} /></span>
    <div style={{ flex: 1 }}>
      <div style={{ fontWeight: 700, fontSize: 15 }}>{t}</div>
      <div style={{ fontSize: 13, color: ok ? "var(--muted)" : "var(--ball-t)" }}>{d}</div>
    </div>
    <span className="chip" style={{ borderColor: ok ? "var(--line)" : "var(--ball)", color: ok ? "var(--ink)" : "var(--ball-t)" }}>{ok ? "Ready" : "Needs a fix"}</span>
  </div>
);

/* ---------- E08 Lineup invalid ---------- */
export function E08LineupInvalid() {
  return (
    <Phone active="Squad" title="Lineup" sub="Next fixture: Harbour Hawks, Sat 7:30 pm">
      <State tone="err" icon="bell" label="Lineup not saved" title="Two things need fixing before you can save">
        A valid lineup has 11 players, 1 wicketkeeper and at least 5 bowling options.
      </State>
      <div className="card" style={{ padding: "4px 14px 6px" }}>
        <CheckRow ok t="Eleven players picked" d="11 of 11" />
        <CheckRow ok={false} t="Wicketkeeper" d="0 of 1. Pick a keeper from your squad." />
        <CheckRow ok={false} t="Bowling options" d="3 of 5 listed. Add 2 more who can bowl." />
        <CheckRow ok t="Captain chosen" d="Mateo Salgado" />
      </div>
      <Btn>Pick a wicketkeeper</Btn>
      <Btn k="s">Add 2 bowlers</Btn>
      <Btn disabled>Save lineup</Btn>
      <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}>Save unlocks when both checks show Ready.</div>
    </Phone>
  );
}

/* ---------- E09 Home with no league ---------- */
export function E09HomeNoLeague() {
  return (
    <Phone active="Home" title="Home" sub="Marlow XI">
      <div className="raise" style={{ padding: 16, display: "grid", gap: 10, justifyItems: "center", textAlign: "center", background: "linear-gradient(180deg,var(--pitch-d),var(--card))" }}>
        <Stumps3 size={96} />
        <span className="chip gate">No league yet</span>
        <div className="serif" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI is ready to play</div>
        <div style={{ fontSize: 15, color: "var(--ink)" }}>Join a public league or start your own with friends. Fixtures appear here once you are in.</div>
      </div>
      <Btn>Find a league</Btn>
      <Btn k="s">Create a private league</Btn>
      <div className="card" style={{ padding: "6px 14px" }}>
        <div className="lbl" style={{ marginTop: 6 }}>Your club starts with</div>
        <div className="row" style={{ gap: 8, padding: "6px 0 8px" }}><Cr v="400" big /><Coins v="250" big /></div>
        <div style={{ fontSize: 12, color: "var(--muted)", paddingBottom: 8 }}>Credits and Coins are separate and never convert. Leagues are free to join.</div>
      </div>
    </Phone>
  );
}

const HintRow = ({ icon, t, d }: { icon: string; t: string; d: string }) => (
  <div className="card row" style={{ gap: 12, padding: 12, minHeight: 64 }}>
    <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n={icon} size={24} /></span>
    <div style={{ flex: 1 }}>
      <div style={{ fontWeight: 700, fontSize: 15 }}>{t}</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{d}</div>
    </div>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M9 5l7 7-7 7" /></svg>
  </div>
);

/* ---------- E10 Home with no fixture ---------- */
export function E10HomeNoFixture() {
  return (
    <Phone active="Home" title="Home" sub="Marlow XI, Harbour Premier">
      <State icon="clock" label="Quiet week" title="No fixture until Mon 6 Jan">
        Round 7 has finished and round 8 opens Monday. Your lineup is saved and will carry over.
      </State>
      <div className="lbl" style={{ padding: "2px 2px 0" }}>Good ways to use the break</div>
      <HintRow icon="train" t="Train a player" d="2 of 3 weekly sessions used, next in 3h 20m" />
      <HintRow icon="scout" t="Browse the market" d="6 auctions end today" />
      <HintRow icon="bat" t="Replay the tutorial" d="5 minutes, no cost, no rewards at stake" />
      <Btn k="s">View league table</Btn>
    </Phone>
  );
}

const OfflineAction = ({ label, reason }: { label: string; reason: string }) => (
  <div style={{ display: "grid", gap: 4 }}>
    <Btn k="s" disabled>{label}</Btn>
    <div className="row" style={{ gap: 6, fontSize: 12, color: "var(--muted)", justifyContent: "center" }}><Ico n="lock" size={14} />{reason}</div>
  </div>
);

/* ---------- E11 Offline read only ---------- */
export function E11OfflineSquad() {
  return (
    <Phone active="Squad" title="Squad" sub="22 players, saved copy">
      <div role="status" className="row" style={{ gap: 10, padding: "10px 12px", borderRadius: 6, border: "1.5px dashed var(--bail)", alignItems: "flex-start" }}>
        <span style={{ color: "var(--bail)", flex: "none" }}><Ico n="bell" size={20} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Offline. Showing saved data from 9:41</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>You can read your squad. Changes need a connection.</div>
        </div>
      </div>
      <PlayerRow n="Mateo Salgado" role="Opening batter" ovr={74} form="up" h={56} />
      <PlayerRow n="Sami Karlsen" role="Fast bowler" ovr={77} form="flat" h={56} />
      <PlayerRow n="Wren Castell" role="Wicketkeeper" ovr={71} form="down" h={56} />
      <PlayerRow n="Dara Okonjo" role="Spinner" ovr={75} form="up" h={56} />
      <OfflineAction label="Save lineup" reason="Needs a connection to save" />
      <OfflineAction label="Release player" reason="Needs a connection to confirm" />
    </Phone>
  );
}

/* ---------- E12 Match reconnecting with a gap ---------- */
export function E12MatchReconnecting() {
  return (
    <Phone active="" noTabs>
      <div className="row" style={{ justifyContent: "space-between", padding: "10px 0 0" }}>
        <div>
          <div className="serif" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI v Harbour Hawks</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Harbour Premier, round 7</div>
        </div>
        <span className="chip warn">Reconnecting</span>
      </div>
      <State tone="warn" icon="swap" label="Connection lost" title="Reconnecting, 2 balls missed">
        Catching up from the server. Your screen shows only confirmed balls.
      </State>
      <div className="raise" style={{ padding: 14, display: "grid", gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
          <div>
            <div className="lbl">Marlow XI, last confirmed</div>
            <div className="serif num" style={{ fontSize: 36, fontWeight: 800, lineHeight: 1 }}>118/4</div>
          </div>
          <div className="num" style={{ textAlign: "right", fontSize: 14, color: "var(--muted)" }}>After 15.2 overs</div>
        </div>
        <OverStrip balls={["1", "4"]} label="Over 15" />
        <div className="row" style={{ gap: 8, fontSize: 13, color: "var(--muted)" }}><Ico n="clock" size={16} />Balls 15.3 and 15.4 are loading</div>
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
        <Comm ov="15.2" r="4" text="Salgado drives through cover, four." />
        <Comm ov="15.1" r="1" text="Single pushed to long on." />
        <div className="row" style={{ gap: 10, borderTop: "1.5px dashed var(--line)", paddingTop: 8, fontSize: 13, color: "var(--muted)" }}>Waiting for the server to confirm the next balls.</div>
      </div>
      <Meter v={40} />
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: -6 }}>Catching up, 2 of 5 steps</div>
      <Btn disabled>Decisions open when you are caught up</Btn>
    </Phone>
  );
}

/* ---------- E13 Missed decision, saved policy played ---------- */
export function E13MissedDecision() {
  return (
    <Phone active="" noTabs>
      <div className="row" style={{ justifyContent: "space-between", padding: "10px 0 0" }}>
        <div>
          <div className="serif" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI v Harbour Hawks</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Harbour Premier, round 7</div>
        </div>
        <span className="chip live">Live</span>
      </div>
      <State tone="info" icon="shield" label="Saved policy played" title="You missed over 15. Your saved policy Adaptive played.">
        The server used your saved policy, exactly as it was when the decision window closed.
      </State>
      <div className="raise" style={{ padding: 14, display: "grid", gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="lbl">Over 15 result</span>
          <span className="chip gate">Policy: Adaptive</span>
        </div>
        <OverStrip balls={["1", "0", "4", "W", "1", "2"]} label="Over 15" />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>8 runs, 1 wicket</span>
          <span className="num" style={{ fontSize: 14, color: "var(--muted)" }}>Score 142/5</span>
        </div>
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
        <Comm ov="15.4" r="W" text="Brandt is bowled by a full ball, a wicket." />
        <Comm ov="15.3" r="4" text="Short and wide, cut away for four." />
      </div>
      <div className="row" style={{ justifyContent: "space-between", padding: "0 2px" }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>Over 16 decision</span>
        <span className="serif num" style={{ fontSize: 24, fontWeight: 800, color: "var(--ball-t)" }}>0:24</span>
      </div>
      <Btn>Choose over 16 tactics</Btn>
      <Btn k="g">Review policy Adaptive</Btn>
    </Phone>
  );
}

/* ---------- E14 Toss, not your turn ---------- */
export function E14TossWaiting() {
  return (
    <Phone active="" noTabs>
      <div style={{ padding: "10px 0 0" }}>
        <div className="serif" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI v Harbour Hawks</div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Harbour Premier, round 7, toss</div>
      </div>
      <div className="raise" style={{ padding: 18, display: "grid", gap: 10, justifyItems: "center", textAlign: "center" }}>
        <Coin3 size={110} />
        <span className="chip gate">Waiting for opponent</span>
        <div className="serif" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>Harbour Hawks won the toss</div>
        <div style={{ fontSize: 15 }}>They are choosing whether to bat or bowl first. No action is needed from you.</div>
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 6, justifyItems: "center" }}>
        <div className="lbl">Automatic choice in</div>
        <div className="serif num" style={{ fontSize: 48, fontWeight: 800, lineHeight: 1 }}>0:15</div>
        <div style={{ fontSize: 13, color: "var(--muted)", textAlign: "center" }}>If they do not choose, the default applies and they bat first.</div>
      </div>
      <KV k="Your lineup" v="Locked, 11 players" />
      <Btn disabled>Nothing to choose right now</Btn>
    </Phone>
  );
}

/* ---------- E15 Fixture no contest ---------- */
export function E15NoContest() {
  return (
    <Phone active="Leagues" title="Fixture result" sub="Harbour Premier, round 7">
      <State tone="warn" icon="shield" label="No contest" title="This match was abandoned and does not count">
        The match engine stopped at over 3.4 because of a platform fault. Fewer than 5 overs were bowled, so no result can be given.
      </State>
      <div className="card" style={{ padding: "8px 14px" }}>
        <KV k="Marlow XI" v="31/1, 3.4 overs" />
        <KV k="Harbour Hawks" v="Did not bat" />
        <KV k="League points" v="None awarded" />
        <KV k="Rewards" v="None paid" />
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 6, borderColor: "var(--pitch)" }}>
        <div className="row" style={{ gap: 8, color: "var(--pitch-t)" }}><Ico n="clock" size={18} /><span style={{ fontSize: 12, fontWeight: 700 }}>Rescheduled</span></div>
        <div className="serif num" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>Sat 4 Jan, 7:30 pm</div>
        <div style={{ fontSize: 13, color: "var(--muted)" }}>Both lineups carry over. You can edit yours until the toss.</div>
      </div>
      <Btn>Check my lineup</Btn>
      <Btn k="s">View league table</Btn>
    </Phone>
  );
}

/* ---------- E16 Fixture tie, super over ---------- */
export function E16TieSuperOver() {
  return (
    <Phone active="Leagues" title="Fixture result" sub="Harbour Premier, round 7">
      <div className="raise" style={{ padding: 14, display: "grid", gap: 10, justifyItems: "center", textAlign: "center" }}>
        <Trophy3 size={84} />
        <span className="chip gate">Tied, super over decided it</span>
        <div className="serif" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI win the super over</div>
      </div>
      <div className="card" style={{ padding: "6px 14px" }}>
        <div className="lbl" style={{ marginTop: 4 }}>Main match, tied</div>
        <KV k="Marlow XI" v="164/7, 20 overs" />
        <KV k="Harbour Hawks" v="164/6, 20 overs" />
        <div className="div" style={{ margin: "4px 0" }} />
        <div className="lbl">Super over</div>
        <KV k="Marlow XI" v="12/0" />
        <KV k="Harbour Hawks" v="9/1" />
      </div>
      <div className="card row" style={{ padding: 12, gap: 12, borderColor: "var(--pitch)" }}>
        <Credit3 size={44} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Reward paid once</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>2 league points and CR 10, added to your ledger at 9:58.</div>
        </div>
      </div>
      <Btn>View scorecard</Btn>
      <Btn k="s">Back to league</Btn>
    </Phone>
  );
}

/* ---------- E17 Session expired ---------- */
export function E17SessionExpired() {
  return (
    <Phone active="" noTabs>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        <div style={{ display: "grid", justifyItems: "center", gap: 10, textAlign: "center" }}>
          <div style={{ width: 72, height: 72, borderRadius: 72, background: "var(--field)", color: "var(--pitch-t)", display: "grid", placeItems: "center" }}><Ico n="lock" size={34} /></div>
          <span className="chip gate">Signed out</span>
          <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>Your session has ended</div>
          <div style={{ fontSize: 15, color: "var(--ink)" }}>For your safety, Boundary signs you out after a while. Sign in again to carry on.</div>
        </div>
        <div className="card" style={{ padding: 14, display: "grid", gap: 8 }}>
          <div className="row" style={{ gap: 10, fontSize: 14 }}><span style={{ color: "var(--pitch-t)" }}><Ico n="shield" size={18} /></span>Your club, squad and lineup are safe</div>
          <div className="row" style={{ gap: 10, fontSize: 14 }}><span style={{ color: "var(--pitch-t)" }}><Ico n="gavel" size={18} /></span>Bids you placed are still active</div>
          <div className="row" style={{ gap: 10, fontSize: 14 }}><span style={{ color: "var(--pitch-t)" }}><Ico n="ball" size={18} /></span>Saved policies play any live match</div>
        </div>
        <Btn>Sign in again</Btn>
        <Btn k="g">Use a different account</Btn>
      </div>
    </Phone>
  );
}

/* ---------- E18 Update required / maintenance ---------- */
export function E18Maintenance() {
  return (
    <Phone active="Club" title="Boundary" sub="Service notice">
      <State tone="warn" icon="clock" label="Planned maintenance" title="Boundary is being updated">
        The servers are paused while we upgrade the match engine. Expected back at 10:30, in about 45 minutes.
      </State>
      <div className="card" style={{ padding: "8px 14px" }}>
        <div className="lbl" style={{ marginTop: 4 }}>While you wait</div>
        <KV k="Squad, history, tables" v="Read-only" />
        <KV k="Bids and lineups" v="Paused" />
        <KV k="Live matches" v="Saved policy plays" />
        <KV k="Your balances" v="Safe" />
      </div>
      <Btn>Open my saved squad</Btn>
      <Btn k="s">Check status again</Btn>
      <div className="div" style={{ margin: "2px 0" }} />
      <div className="card" style={{ padding: 14, display: "grid", gap: 8, borderStyle: "dashed" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="lbl">If an app update is needed</span>
          <span className="chip gate">Version 1.3 of 1.4</span>
        </div>
        <div style={{ fontSize: 14 }}>This version can no longer play live matches. Update to keep playing; your data stays as it is.</div>
        <Btn k="s" disabled>Update app</Btn>
      </div>
    </Phone>
  );
}

const TabsBig = () => (
  <nav className="row" style={{ height: 84, background: "var(--card)", borderTop: "1px solid var(--line)", justifyContent: "space-around", paddingBottom: 10 }} aria-label="Primary, labels shown for the active tab only at this text size">
    {(["Home", "Market", "Squad", "Leagues", "Club"] as const).map((t, i) => (
      <div key={t} style={{ display: "grid", justifyItems: "center", gap: 2, minWidth: 52, minHeight: 52, color: i === 0 ? "var(--pitch-t)" : "var(--muted)", fontSize: 14, fontWeight: 700, alignContent: "center" }} aria-label={t}>
        <Icon n={t} />{i === 0 ? t : ""}
      </div>
    ))}
  </nav>
);

/* ---------- E19 Large system text (200%) ---------- */
export function E19LargeText() {
  return (
    <Bp style={{ width: 390, height: 844, display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: 36, border: "8px solid #000" }}>
      <div className="row num" style={{ justifyContent: "space-between", padding: "10px 24px 0", fontSize: 13, fontWeight: 700 }}><span>9:41</span><span>5G ▮▮▮</span></div>
      <div style={{ flex: 1, overflow: "hidden", padding: "10px 20px 12px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 6 }}>
          <div className="serif" style={{ fontSize: 52, fontWeight: 800, lineHeight: 1 }}>Home</div>
          <span className="chip gate" style={{ height: "auto", minHeight: 26, fontSize: 12, padding: "4px 10px" }}>Text size 200%</span>
        </div>
        <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2 }}>Marlow XI</div>
        <div className="raise" style={{ padding: 16, display: "grid", gap: 8 }}>
          <div style={{ fontSize: 24, color: "var(--muted)", fontWeight: 600 }}>Next fixture</div>
          <div className="serif" style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.1, overflowWrap: "anywhere" }}>Marlow XI v Harbour Hawks</div>
          <div className="num" style={{ fontSize: 30, lineHeight: 1.2 }}>Sat 7:30 pm</div>
          <div className="row" style={{ gap: 8, fontSize: 24, color: "var(--pitch-t)", fontWeight: 700 }}><Ico n="shield" size={30} />Lineup saved</div>
        </div>
        <button className="btn p" style={{ width: "100%", minHeight: 88, fontSize: 30, textAlign: "center", lineHeight: 1.15 }}>Check lineup</button>
        <div className="card" style={{ padding: 16, fontSize: 28, lineHeight: 1.25 }}>
          <span style={{ fontWeight: 700 }}>6 auctions</span> end today. Spendable <span className="num" style={{ fontWeight: 700 }}>CR 400</span>.
        </div>
      </div>
      <TabsBig />
    </Bp>
  );
}

const DeleteList = ({ title, items, tone }: { title: string; items: string[]; tone: "ball" | "line" }) => (
  <div className="card" style={{ padding: 12, flex: 1, borderColor: tone === "ball" ? "var(--ball)" : "var(--line)", minWidth: 0 }}>
    <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 6, color: tone === "ball" ? "var(--ball-t)" : "var(--ink)" }}>{title}</div>
    <div style={{ display: "grid", gap: 4 }}>
      {items.map((x) => <div key={x} style={{ fontSize: 13, lineHeight: 1.3 }}>{x}</div>)}
    </div>
  </div>
);

/* ---------- E20 Delete account confirm ---------- */
export function E20DeleteAccount() {
  return (
    <Phone active="" noTabs title="Delete account" sub="Club, then profile">
      <State tone="err" icon="bell" label="Cannot be undone" title="Deleting is permanent">
        Once deleted, your club and balances cannot be restored.
      </State>
      <div className="card row" style={{ gap: 12, padding: 12 }}>
        <span style={{ color: "var(--pitch-t)", flex: "none" }}><Ico n="chart" size={22} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>1. Export your data</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>Download your club, squad and match history.</div>
        </div>
        <button className="btn s" style={{ minHeight: 40, padding: "0 12px" }}>Export</button>
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>2. Sign in again to confirm</div>
        <div className="row" style={{ minHeight: 44, borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", padding: "0 12px", fontSize: 14, color: "var(--muted)" }}>Password</div>
      </div>
      <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
        <DeleteList title="Removed" tone="ball" items={["Email and sign-in", "Credits and Coins", "Private bids, tactics and policies"]} />
        <DeleteList title="Kept" tone="line" items={["Public match history, shown as Former manager", "League tables stay accurate"]} />
      </div>
      <button className="btn s" disabled aria-disabled style={{ width: "100%", borderColor: "var(--ball)", color: "var(--ball-t)", opacity: 0.55, cursor: "not-allowed" }}>Delete my account</button>
      <div style={{ fontSize: 12, color: "var(--muted)", textAlign: "center" }}>Unlocks after you re-enter your password.</div>
      <Btn k="g">Keep my account</Btn>
    </Phone>
  );
}

const G = "Edge cases and states";
export const screens = [
  { id: "E01", name: "Auction last minute", group: G, w: 390, h: 844, component: E01AuctionLastMinute },
  { id: "E02", name: "Auction outbid", group: G, w: 390, h: 844, component: E02AuctionOutbid },
  { id: "E03", name: "Auction sold, read-only", group: G, w: 390, h: 844, component: E03AuctionSold },
  { id: "E04", name: "Bid rejected, not enough CR", group: G, w: 390, h: 844, component: E04BidInsufficient },
  { id: "E05", name: "Bid rejected, squad full", group: G, w: 390, h: 844, component: E05BidRosterFull },
  { id: "E06", name: "Bid timed out, retry safe", group: G, w: 390, h: 844, component: E06BidTimeout },
  { id: "E07", name: "Lineup stale, newer saved", group: G, w: 390, h: 844, component: E07LineupStale },
  { id: "E08", name: "Lineup invalid", group: G, w: 390, h: 844, component: E08LineupInvalid },
  { id: "E09", name: "Home with no league", group: G, w: 390, h: 844, component: E09HomeNoLeague },
  { id: "E10", name: "Home with no fixture", group: G, w: 390, h: 844, component: E10HomeNoFixture },
  { id: "E11", name: "Offline read-only squad", group: G, w: 390, h: 844, component: E11OfflineSquad },
  { id: "E12", name: "Match reconnecting with a gap", group: G, w: 390, h: 844, component: E12MatchReconnecting },
  { id: "E13", name: "Missed decision, saved policy played", group: G, w: 390, h: 844, component: E13MissedDecision },
  { id: "E14", name: "Toss, not your turn", group: G, w: 390, h: 844, component: E14TossWaiting },
  { id: "E15", name: "Fixture no-contest", group: G, w: 390, h: 844, component: E15NoContest },
  { id: "E16", name: "Fixture tie, super over", group: G, w: 390, h: 844, component: E16TieSuperOver },
  { id: "E17", name: "Session expired", group: G, w: 390, h: 844, component: E17SessionExpired },
  { id: "E18", name: "Maintenance or update required", group: G, w: 390, h: 844, component: E18Maintenance },
  { id: "E19", name: "Home at 200% system text", group: G, w: 390, h: 844, component: E19LargeText },
  { id: "E20", name: "Delete account confirm", group: G, w: 390, h: 844, component: E20DeleteAccount },
];
