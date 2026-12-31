import type { CSSProperties, ReactNode } from "react";
import { Phone, Cr, Meter } from "./kit";
import { Ico } from "./art";
import { Portrait, PlayerCard, PlayerRow, Seg, Raise, Form } from "./game";
import { Credit3, Bat3 } from "./art3d";

/* Group "Market and players": S09, S11, S12, S13, S14, S16, S17. UI-only, fictional data. */

function Back({ to, right }: { to: string; right?: ReactNode }) {
  return (
    <div className="row" style={{ justifyContent: "space-between", minHeight: 40 }}>
      <span className="row" role="button" aria-label={`Back to ${to}`} style={{ gap: 4, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15, minHeight: 40 }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
        Back to {to}
      </span>
      {right}
    </div>
  );
}

function Notice({ icon, children, tone = "gate" }: { icon: string; children: ReactNode; tone?: "gate" | "warn" }) {
  return (
    <div className="row" style={{ gap: 10, padding: "10px 12px", borderRadius: 6, border: `1.5px dashed ${tone === "warn" ? "var(--bail)" : "var(--line)"}`, alignItems: "flex-start", fontSize: 13, color: "var(--ink)" }}>
      <span style={{ color: tone === "warn" ? "var(--bail)" : "var(--muted)", flex: "none", marginTop: 1 }}><Ico n={icon} size={20} /></span>
      <div>{children}</div>
    </div>
  );
}

function Tabs({ items, active }: { items: readonly (readonly [string, string])[]; active: number }) {
  return (
    <div className="row" role="tablist" style={{ gap: 6 }}>
      {items.map(([l, c], i) => (
        <span key={l} role="tab" aria-selected={i === active} className="row" style={{ flex: 1, justifyContent: "center", gap: 6, minHeight: 40, borderRadius: 6, fontSize: 13, fontWeight: 700, background: i === active ? "var(--pitch)" : "var(--card)", color: i === active ? "var(--on-pitch)" : "var(--ink)", border: `1px solid ${i === active ? "var(--pitch)" : "var(--line)"}` }}>
          {l}<span className="num" style={{ fontWeight: 600, opacity: 0.85 }}>{c}</span>
        </span>
      ))}
    </div>
  );
}

function Skill({ l, v, d }: { l: string; v: number; d?: string }) {
  return (
    <div className="row" style={{ gap: 10, minHeight: 26 }}>
      <span style={{ width: 92, fontSize: 13 }}>{l}</span>
      <Seg v={v} />
      <span className="num" style={{ width: 28, textAlign: "right", fontWeight: 800, fontSize: 15 }}>{v}</span>
      {d && <span className="num" style={{ width: 28, textAlign: "right", fontSize: 12, color: "var(--pitch-t)" }}>{d}</span>}
    </div>
  );
}

const KV = ({ k, v, style }: { k: string; v: ReactNode; style?: CSSProperties }) => (
  <div className="row" style={{ justifyContent: "space-between", minHeight: 28, ...style }}>
    <span style={{ fontSize: 13, color: "var(--muted)" }}>{k}</span>
    <span className="num" style={{ fontWeight: 700, fontSize: 14 }}>{v}</span>
  </div>
);

/* ---------- S09 Auction detail ---------- */
export function S09AuctionDetail() {
  return (
    <Phone active="Market" title="Auction detail" sub="Peer auction, updated 4 seconds ago">
      <Back to="market" right={<span className="chip gate"><Ico n="lock" size={14} />Read-only when sold</span>} />
      <div className="row" style={{ gap: 12, alignItems: "stretch" }}>
        <PlayerCard n="Sami Karlsen" role="Fast bowler" ovr={77} age={26} form="up" icon="ball" w={124} />
        <Raise glow style={{ flex: 1, padding: 12, display: "grid", alignContent: "space-between", minWidth: 0 }}>
          <div className="row" style={{ justifyContent: "space-between" }}><span className="chip live">Live</span><span style={{ fontSize: 12, color: "var(--muted)" }}>Potential 83</span></div>
          <div>
            <div className="lbl">Ends in</div>
            <div className="serif num" style={{ fontSize: 42, fontWeight: 800, lineHeight: 1 }}>1:12:44</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Extends 2 min on late bids</div>
          </div>
          <div className="div" />
          <div>
            <div className="lbl">Current price, 9 bids</div>
            <div className="serif num" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>CR 58</div>
            <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Reserve CR 40</div>
          </div>
        </Raise>
      </div>
      <Raise style={{ padding: "8px 14px" }}>
        <div className="lbl" style={{ marginBottom: 2 }}>Key skills, rating 77</div>
        <Skill l="Pace" v={81} />
        <Skill l="Accuracy" v={76} />
        <Skill l="Stamina" v={72} />
        <Skill l="Batting" v={34} />
      </Raise>
      <Raise glow style={{ padding: 12 }}>
        <div className="row" style={{ gap: 12 }}>
          <Credit3 size={40} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>You are leading</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Your maximum stays private. Rivals see only the price.</div>
          </div>
          <Cr v="58" />
        </div>
      </Raise>
      <KV k="Next minimum bid, steps of 5" v="CR 63" style={{ padding: "0 2px" }} />
      <button className="btn p" style={{ width: "100%" }}>Raise my maximum</button>
    </Phone>
  );
}

/* ---------- S11 My bids ---------- */
export function S11MyBids() {
  const rows = [
    { n: "Sami Karlsen", r: "Fast bowler", ovr: 77, st: "Leading", p: "58", note: "Reserved CR 70", tone: "" },
    { n: "Dara Okonjo", r: "Spinner", ovr: 71, st: "Leading", p: "44", note: "Ends in 3h 40m", tone: "" },
    { n: "Nico Valdés", r: "Opener", ovr: 76, st: "Outbid", p: "66", note: "CR 60 released", tone: "warn" },
  ];
  return (
    <Phone active="Market" title="My bids" sub="Updated 12 seconds ago">
      <Back to="market" />
      <Tabs items={[["Leading", "2"], ["Outbid", "1"], ["History", "14"]] as const} active={0} />
      <Raise glow style={{ padding: 14 }}>
        <div className="row" style={{ gap: 12 }}>
          <Credit3 size={52} />
          <div style={{ flex: 1 }}>
            <div className="lbl">Reserved for open bids</div>
            <div className="serif num" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>CR 125</div>
          </div>
          <div style={{ textAlign: "right" }}><div className="lbl">Spendable</div><div className="num" style={{ fontWeight: 800, fontSize: 18 }}>CR 275</div></div>
        </div>
        <div className="div" style={{ margin: "10px 0 8px" }} />
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Coins are never reserved for bids. Reserved credits return when you are outbid.</div>
      </Raise>
      {rows.map((x) => (
        <PlayerRow key={x.n} n={x.n} role={x.r} ovr={x.ovr} h={72}
          sub={<span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{x.note}</span>}
          right={<div style={{ display: "grid", gap: 4, justifyItems: "end" }}><span className={`chip ${x.tone}`} style={{ height: 22 }}>{x.st}</span><span className="num" style={{ fontWeight: 800, fontSize: 15 }}>CR {x.p}</span></div>} />
      ))}
      <Notice icon="lock">Your earlier maximums are hidden once an auction closes. Only final prices are kept.</Notice>
    </Phone>
  );
}

/* ---------- S12 Sell or release ---------- */
export function S12SellRelease() {
  return (
    <Phone active="" noTabs title="Sell or release" sub="Mateo Salgado, finisher, age 27">
      <Back to="player" />
      <PlayerRow n="Mateo Salgado" role="Finisher, age 27, in your XI" ovr={74} h={64} />
      <Notice icon="shield" tone="warn">
        <b>Starter in your XI.</b> Listing removes him from your XI once an auction starts. Squad stays at 18, above the minimum of 16.
      </Notice>
      <Raise style={{ padding: 14, display: "grid", gap: 2 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span style={{ fontWeight: 800 }}>Option 1, sell to other managers</span><Credit3 size={34} /></div>
        <KV k="Reserve price, 2 hour peer auction" v={<span className="chip num" style={{ height: 30, fontSize: 14 }}>CR 45</span>} />
        <KV k="Seller fee, 5%, rounded down" v="−CR 2" />
        <div className="div" style={{ margin: "4px 0" }} />
        <KV k="You receive at least" v={<span className="serif" style={{ fontSize: 22, fontWeight: 800 }}>CR 43</span>} />
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Unsold players stay with you at no cost.</div>
      </Raise>
      <div className="card" style={{ padding: 12, borderStyle: "dashed", borderColor: "var(--ball-t)" }}>
        <div className="row" style={{ gap: 10 }}>
          <span style={{ color: "var(--ball-t)" }}><Ico n="swap" size={20} /></span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700 }}>Option 2, release him</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Pays nothing. He leaves your club permanently, no undo.</div>
          </div>
        </div>
      </div>
      <label className="row" style={{ gap: 12, minHeight: 44, fontSize: 13 }}>
        <span aria-hidden style={{ width: 22, height: 22, borderRadius: 4, border: "2px solid var(--pitch-t)", background: "var(--pitch)", color: "var(--on-pitch)", display: "grid", placeItems: "center", flex: "none", fontWeight: 800, fontSize: 14 }}>✓</span>
        I understand a listing locks him once the first bid lands.
      </label>
      <button className="btn p" style={{ width: "100%" }}>List for auction at CR 45</button>
      <button className="btn s" style={{ width: "100%", color: "var(--ball-t)" }}>Release for no payment</button>
    </Phone>
  );
}

/* ---------- S13 My listings ---------- */
export function S13MyListings() {
  const rows = [
    { n: "Tomas Vela", d: "Spinner, reserve CR 30", st: "Open", c: "warn", p: "CR 36", t: "Ends in 0h 48m", act: "Locked, first bid placed", lock: true },
    { n: "Eli Sarkar", d: "Wicketkeeper, reserve CR 40", st: "Open", c: "", p: "No bids", t: "Ends in 1h 31m", act: "Cancel listing", lock: false },
    { n: "Bram Voss", d: "All-rounder, reserve CR 50", st: "Pending", c: "gate", p: "CR 54", t: "Settling, 2 min", act: "Transfer in progress", lock: true },
    { n: "Idris Bakr", d: "Wicketkeeper, reserve CR 38", st: "Sold", c: "", p: "CR 61", t: "You received CR 58", act: "After 5% fee", lock: false },
  ];
  return (
    <Phone active="Market" title="My listings" sub="4 of 9 shown, newest first">
      <Back to="market" />
      <div className="row" style={{ gap: 6, overflow: "hidden" }}>
        {["Open 2", "Pending 1", "Sold 3", "Expired 2", "Canceled 1"].map((f, i) => (
          <span key={f} className="chip" style={{ height: 32, flex: "none", background: i === 0 ? "var(--pitch)" : "var(--card)", color: i === 0 ? "var(--on-pitch)" : "var(--ink)", borderColor: i === 0 ? "var(--pitch)" : "var(--line)" }}>{f}</span>
        ))}
      </div>
      {rows.map((x) => (
        <Raise key={x.n} style={{ padding: "10px 12px", display: "grid", gap: 6 }}>
          <div className="row" style={{ gap: 10 }}>
            <Portrait n={x.n} size={48} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="serif" style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.1 }}>{x.n}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{x.d}</div>
            </div>
            <div style={{ textAlign: "right", display: "grid", justifyItems: "end", gap: 2 }}>
              <span className={`chip ${x.c}`} style={{ height: 22 }}>{x.st}</span>
              <span className="num row" style={{ fontWeight: 800, gap: 4 }}>{x.st === "Sold" && <Credit3 size={20} />}{x.p}</span>
            </div>
          </div>
          <div className="div" />
          <div className="row" style={{ justifyContent: "space-between", fontSize: 12 }}>
            <span className="num" style={{ color: "var(--muted)" }}>{x.t}</span>
            <span className="row" style={{ gap: 4, color: x.lock ? "var(--muted)" : "var(--pitch-t)", fontWeight: 700 }}>
              {x.lock && <Ico n="lock" size={14} />}{x.act}
            </span>
          </div>
        </Raise>
      ))}
    </Phone>
  );
}

/* ---------- S14 Transfers ---------- */
export function S14Transfers() {
  const rows = [
    { d: "30 Dec, 18:42", n: "Idris Bakr", k: "Sold", price: "CR 61", fee: "−CR 3", net: "CR 58" },
    { d: "29 Dec, 21:05", n: "Sami Karlsen", k: "Bought", price: "CR 58", fee: "CR 0", net: "−CR 58" },
    { d: "27 Dec, 09:30", n: "Eli Sarkar", k: "Listing canceled", price: "CR 0", fee: "CR 0", net: "CR 0" },
    { d: "24 Dec, 14:12", n: "Joss Harlan", k: "Released", price: "CR 0", fee: "CR 0", net: "CR 0" },
  ];
  return (
    <Phone active="Market" title="Transfers" sub="Exact receipts, credits only">
      <Back to="market" />
      <div className="row" style={{ gap: 8 }}>
        {["All", "Bought", "Sold", "Released"].map((f, i) => (
          <span key={f} className="chip" style={{ height: 32, background: i === 0 ? "var(--pitch)" : "var(--card)", color: i === 0 ? "var(--on-pitch)" : "var(--ink)", borderColor: i === 0 ? "var(--pitch)" : "var(--line)" }}>{f}</span>
        ))}
      </div>
      {rows.map((x) => (
        <Raise key={x.n + x.d} style={{ padding: "10px 12px" }}>
          <div className="row" style={{ gap: 10, marginBottom: 8 }}>
            <Portrait n={x.n} size={40} />
            <div style={{ flex: 1 }}>
              <div className="serif" style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.1 }}>{x.n}</div>
              <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>{x.d}</div>
            </div>
            <span className={`chip ${x.k === "Released" || x.k.startsWith("Listing") ? "gate" : ""}`} style={{ height: 24 }}>{x.k}</span>
          </div>
          <div className="row num" style={{ gap: 0, fontSize: 14 }}>
            {[["Price", x.price], ["Fee", x.fee], ["Net receipt", x.net]].map(([l, v], i) => (
              <div key={l} style={{ flex: 1, textAlign: i === 0 ? "left" : "right" }}>
                <div className="lbl">{l}</div>
                <div style={{ fontWeight: 800 }}>{v}</div>
              </div>
            ))}
          </div>
        </Raise>
      ))}
      <Notice icon="user">
        Released and canceled entries pay nothing. Tapping a player opens an archived profile if he has left your club.
      </Notice>
    </Phone>
  );
}

/* ---------- S16 Player profile ---------- */
export function S16PlayerProfile() {
  return (
    <Phone active="Squad" title="Player profile" sub="Updated 2 minutes ago">
      <Back to="squad" right={<span className="chip gate"><Ico n="lock" size={14} />Read-only if sold</span>} />
      <div className="row" style={{ gap: 12, alignItems: "stretch" }}>
        <PlayerCard n="Aarav Nandal" role="Opener" ovr={78} age={24} form="up" icon="bat" w={140} tag="XI" />
        <Raise style={{ flex: 1, padding: 12, display: "grid", alignContent: "space-between", minWidth: 0 }}>
          <div>
            <div className="lbl">Potential</div>
            <div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>86</div>
            <div className="row" style={{ gap: 6, marginTop: 6 }}><Seg v={78} max={86} n={8} /></div>
            <div className="num" style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>78 now, room for 8</div>
          </div>
          <div className="div" />
          <div style={{ display: "grid", gap: 2 }}>
            <KV k="Age" v="24" style={{ minHeight: 24 }} />
            <KV k="Role" v="Opener" style={{ minHeight: 24 }} />
            <div className="row" style={{ justifyContent: "space-between", minHeight: 24 }}><span style={{ fontSize: 13, color: "var(--muted)" }}>Form</span><Form f="up" /></div>
          </div>
        </Raise>
      </div>
      <Raise style={{ padding: "8px 14px" }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span className="lbl">Skills</span><span className="lbl">Change this season</span></div>
        <Skill l="Timing" v={82} d="+2" />
        <Skill l="Power" v={74} d="+1" />
        <Skill l="Running" v={79} d="0" />
        <Skill l="Temperament" v={71} d="+3" />
        <Skill l="Fielding" v={68} d="0" />
      </Raise>
      <Raise style={{ padding: 10 }}>
        <div className="row" style={{ gap: 12 }}>
          <Bat3 size={44} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Training: Timing</div>
            <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Next session in 3h 20m</div>
          </div>
          <button className="btn s" style={{ minHeight: 44 }}>Train</button>
        </div>
      </Raise>
      <div className="card" style={{ padding: "6px 14px" }}>
        <div className="lbl">Career history</div>
        {[["Marlow XI, this season", "6 matches, 214 runs"], ["Marlow XI, last season", "14 matches, 466 runs"], ["Signed as academy pick", "Age 21"]].map(([a, b]) => (
          <div key={a} className="row" style={{ justifyContent: "space-between", minHeight: 26, fontSize: 13 }}>
            <span>{a}</span><span className="num" style={{ color: "var(--muted)" }}>{b}</span>
          </div>
        ))}
      </div>
    </Phone>
  );
}

/* ---------- S17 Train player ---------- */
export function S17TrainPlayer() {
  const opts = [
    { l: "Timing", v: 82, sel: true, cap: "Cap 88, room to grow" },
    { l: "Power", v: 74, sel: false, cap: "Cap 85, room to grow" },
    { l: "Temperament", v: 71, sel: false, cap: "Cap 73, near limit" },
  ];
  return (
    <Phone active="Squad" title="Train Aarav Nandal" sub="Opener, age 24, potential 86">
      <Back to="profile" />
      <div className="row" style={{ gap: 12 }}>
        <Portrait n="Aarav Nandal" size={56} />
        <div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: 15 }}>Pick one skill for this session</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Rating 78, in form</div></div>
        <Bat3 size={56} />
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {opts.map((o) => (
          <Raise key={o.l} glow={o.sel} style={{ padding: "8px 12px", display: "flex", alignItems: "center", gap: 12, minHeight: 58 }}>
            <span role="radio" aria-checked={o.sel} aria-label={o.sel ? "Selected" : "Not selected"} style={{ width: 20, height: 20, borderRadius: 20, border: "2px solid var(--pitch-t)", display: "grid", placeItems: "center", flex: "none" }}>{o.sel && <span style={{ width: 10, height: 10, borderRadius: 10, background: "var(--pitch-t)" }} />}</span>
            <div style={{ flex: 1, display: "grid", gap: 4 }}>
              <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 15 }}>{o.l}</b><span style={{ fontSize: 12, color: "var(--muted)" }}>{o.cap}</span></div>
              <Seg v={o.v} />
            </div>
            <span className="serif num" style={{ fontSize: 26, fontWeight: 800, width: 34, textAlign: "right" }}>{o.v}</span>
          </Raise>
        ))}
      </div>
      <Raise style={{ padding: 12, display: "grid", gap: 6 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span style={{ fontWeight: 700 }}>Timing XP</span>
          <span className="num" style={{ fontWeight: 800 }}>340 / 400</span>
        </div>
        <Meter v={340} max={400} />
        <div className="row" style={{ justifyContent: "space-between", fontSize: 12, color: "var(--muted)" }}>
          <span>Weekly cap, 2 of 3 sessions used</span>
          <span className="num row" style={{ gap: 4 }}><Ico n="clock" size={14} />Next 3h 20m</span>
        </div>
      </Raise>
      <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
        <Raise glow style={{ flex: 1, padding: 10 }}>
          <div className="row" style={{ gap: 6, color: "var(--pitch-t)", fontWeight: 800, fontSize: 13 }}><Ico n="chart" size={16} />Success</div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>+60 XP, Timing 82</div>
        </Raise>
        <div className="card" style={{ flex: 1, padding: 10, borderStyle: "dashed" }}>
          <div className="row" style={{ gap: 6, color: "var(--muted)", fontWeight: 800, fontSize: 13 }}><Ico n="lock" size={16} />No change</div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Cap reached, no XP</div>
        </div>
      </div>
      <Notice icon="shield">No paid boost. Coins and CR never speed training up.</Notice>
      <button className="btn p" style={{ width: "100%" }}>Start training session</button>
    </Phone>
  );
}

export const screens = [
  { id: "S09", name: "Auction detail", group: "Market and players", w: 390, h: 844, component: S09AuctionDetail },
  { id: "S11", name: "My bids", group: "Market and players", w: 390, h: 844, component: S11MyBids },
  { id: "S12", name: "Sell or release", group: "Market and players", w: 390, h: 844, component: S12SellRelease },
  { id: "S13", name: "My listings", group: "Market and players", w: 390, h: 844, component: S13MyListings },
  { id: "S14", name: "Transfers", group: "Market and players", w: 390, h: 844, component: S14Transfers },
  { id: "S16", name: "Player profile", group: "Market and players", w: 390, h: 844, component: S16PlayerProfile },
  { id: "S17", name: "Train player", group: "Market and players", w: 390, h: 844, component: S17TrainPlayer },
];

