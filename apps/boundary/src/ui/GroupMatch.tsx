import { Burst, Portrait, PlayerRow } from "./game";
import { Trophy3, Coin3, Credit3 } from "./art3d";
import type { ReactNode } from "react";
import { Phone, Cr, Coins, Meter } from "./kit";
import { Ico, StumpsFlat } from "./art";

/* Group: Match day and results. Screens S34, S35, S36, S55, S37, S38, S41, S42. Fictional data only. */

const Back = ({ label = "Back" }: { label?: string }) => (
  <div className="row" style={{ gap: 8, paddingTop: 12, minHeight: 48 }}>
    <span className="btn g" style={{ padding: 0, minHeight: 48, minWidth: 48, fontSize: 24 }} aria-label={label}>‹</span>
  </div>
);

const Head = ({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) => (
  <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
    <div>
      <div className="serif" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
      {sub && <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{sub}</div>}
    </div>
    {right}
  </div>
);

const Tick = ({ ok = true }: { ok?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={ok ? "var(--pitch-t)" : "var(--muted)"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {ok ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M6 6l12 12M18 6L6 18" />}
  </svg>
);

const Pair = ({ l, v, strong }: { l: string; v: ReactNode; strong?: boolean }) => (
  <div className="row num" style={{ justifyContent: "space-between", fontSize: 14, fontWeight: strong ? 800 : 500 }}><span>{l}</span><span>{v}</span></div>
);

const Sel = ({ on, off, children }: { on?: boolean; off?: boolean; children: ReactNode }) => (
  <div style={{ borderRadius: 6, outline: on ? "2px solid var(--pitch)" : "none", opacity: off ? 0.55 : 1 }} aria-disabled={off}>{children}</div>
);

const Reason = ({ t }: { t: string }) => (
  <span className="row" style={{ gap: 4, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={12} />{t}</span>
);

const SelChip = () => <span className="chip" style={{ borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>Selected</span>;

/* ---------- S34 Impact substitution ---------- */
export function S34Impact() {
  return (
    <Phone active="" noTabs>
      <Back />
      <Head title="Impact substitution" sub="v Hawks, after over 15" right={<span className="chip gate" style={{ whiteSpace: "nowrap" }}>Once per match</span>} />
      <div style={{ display: "grid", gap: 6 }}>
        <div className="lbl">Player going out</div>
        <Sel on><PlayerRow h={48} n="Ravi Sethi" role="Bowler, not used yet" ovr={66} right={<SelChip />} /></Sel>
        <Sel><PlayerRow h={48} n="Dev Parikh" role="Spinner, 4 of 4 overs bowled" ovr={67} /></Sel>
        <Sel off><PlayerRow h={48} n="Idris Bakr" role="Only keeper, cannot leave" ovr={71} /></Sel>
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        <div className="lbl">Impact nominee coming in</div>
        <Sel on><PlayerRow h={48} n="Tomas Vela" role="Spinner, 4 overs" ovr={70} right={<SelChip />} /></Sel>
        <Sel><PlayerRow h={48} n="Ewan Marsh" role="Fast bowler" ovr={68} /></Sel>
        <Sel><PlayerRow h={48} n="Jun Takeda" role="Batter" ovr={69} /></Sel>
      </div>
      <div className="card" style={{ padding: "8px 12px", display: "grid", gap: 3 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 14 }}>Legality check</b><span className="chip num">4 of 4 pass</span></div>
        {["Impact unused, end of an over", "XI keeps a keeper and 5 bowling options", "Incoming is a named nominee (5 of 5)", "XI stays at 11, Sethi cannot return"].map((t) => (
          <div key={t} className="row" style={{ gap: 8, fontSize: 12 }}><Tick />{t}</div>
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 50 }}>Swap Vela for Sethi now</span>

    </Phone>
  );
}

/* ---------- S35 Innings break ---------- */
export function S35Break() {
  const plans = [["Powerplay, overs 1 to 6", "Balanced"], ["Middle, overs 7 to 15", "Balanced"], ["Death, overs 16 to 20", "Attack"]];
  return (
    <Phone active="" noTabs>
      <Back />
      <Head title="Innings break" sub="Marlow XI v Harbour Hawks, round 7" right={<span className="chip warn num" aria-label="14 seconds left on the server timer"><Ico n="clock" size={14} />0:14</span>} />
      <div className="card" style={{ padding: "4px 12px 12px" }}><Meter v={14} max={20} color="var(--pitch)" /><div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>20 second server timer</div></div>
      <div className="card" style={{ padding: 16, background: "linear-gradient(170deg,#243170,#1B2557 60%,#141B45)", border: 0 }}>
        <div className="num" style={{ fontSize: 13, color: "var(--pitch-x)" }}>Hawks finished 167/7 (20). Marlow XI need</div>
        <div className="serif num" style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.05 }}>168</div>
        <div className="num" style={{ fontSize: 13 }}>from 120 balls, required rate 8.40</div>
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 10 }}>
        <b style={{ fontSize: 15 }}>Second innings batting plan</b>
        {plans.map(([a, b]) => (
          <div key={a} className="row" style={{ justifyContent: "space-between", fontSize: 14 }}>
            <span>{a}</span><span className="chip num" style={{ borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>{b}</span>
          </div>
        )).reduce<ReactNode[]>((acc, el, i) => (i ? [...acc, <div key={`d${i}`} className="div" />, el] : [el]), [])}
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 8 }}>
        <div className="row" style={{ gap: 10 }}><Ico n="lock" size={22} /><div style={{ fontSize: 13 }}><b>XI and Impact are locked.</b> Neither can be reset at the break.</div></div>
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 13 }}><span>Impact</span><span className="chip gate">Used, Vela for Sethi, over 16</span></div>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>The server clock decides the 20 seconds, not your phone. If it runs out, your saved policy plays.</div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 52 }}>Confirm batting plan</span>
    </Phone>
  );
}

/* ---------- S36 Scorecard ---------- */
/* Marlow XI chase: 158 off the bat + extras 10 = 168/4 in 18.4. Bowlers conceded 164 (total less 1 bye, 3 leg byes). */
const bat: [string, string, number, number, number, number][] = [
  ["A. Nandal", "c Lowe b Okafor", 27, 22, 3, 1],
  ["K. Mensah", "b Amin", 18, 20, 2, 0],
  ["R. Tiwari", "c Reyes b Pillai", 22, 18, 2, 1],
  ["M. Salgado", "not out", 64, 36, 5, 4],
  ["I. Bakr", "lbw b Reyes", 9, 8, 1, 0],
  ["L. Brandt", "not out", 18, 9, 1, 2],
];
const bowl: [string, string, number, number, number][] = [
  ["R. Okafor", "3", 0, 31, 1],
  ["D. Pillai", "4", 0, 36, 1],
  ["J. Reyes", "4", 0, 33, 1],
  ["Y. Amin", "4", 0, 38, 1],
  ["T. Lowe", "3.4", 0, 26, 0],
];

const Top = ({ n, big, small }: { n: string; big: string; small: string }) => (
  <div className="card row" style={{ flex: 1, gap: 5, padding: 5, minWidth: 0 }}>
    <Portrait n={n} size={28} round />
    <div style={{ minWidth: 0 }}>
      <div className="num" style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.1, whiteSpace: "nowrap" }}>{big}</div>
      <div style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{small}</div>
    </div>
  </div>
);

export function S36Scorecard() {
  const cell = { padding: "5px 5px", fontSize: 12 } as const;
  return (
    <Phone active="" noTabs>
      <Back />
      <Head title="Scorecard" sub="Round 7, Harbour Premier" right={<span className="chip gate"><Ico n="lock" size={14} />Final</span>} />
      <div className="card row num" style={{ padding: "8px 12px", justifyContent: "space-between", fontSize: 13 }}>
        <span>Hawks <b>167/7</b> (20)</span><span>Marlow XI <b>168/4</b> (18.4)</span>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="btn s" style={{ flex: 1, minHeight: 36, fontSize: 13 }}>Hawks 1st</span>
        <span className="btn p" style={{ flex: 1, minHeight: 36, fontSize: 13 }}>Marlow XI chase</span>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <Top n="Mateo Salgado" big="64* (36)" small="Salgado" />
        <Top n="Tomas Vela" big="2/29 (4)" small="Vela" />
        <Top n="Theo Ashby" big="58 (41)" small="Ashby" />
      </div>
      <div className="card" style={{ overflow: "hidden" }}>
        <table className="num" aria-label="Marlow XI batting">
          <thead><tr><th style={cell}>Batter</th><th style={cell}>How out</th><th style={cell}>R</th><th style={cell}>B</th><th style={cell}>4s</th><th style={cell}>6s</th></tr></thead>
          <tbody>
            {bat.map((r) => (
              <tr key={r[0]}>
                <td style={{ ...cell, fontWeight: 700, whiteSpace: "nowrap" }}>{r[0]}</td>
                <td style={{ ...cell, color: "var(--muted)", fontSize: 11, whiteSpace: "nowrap" }}>{r[1]}</td>
                <td style={{ ...cell, fontWeight: 800 }}>{r[2]}</td><td style={cell}>{r[3]}</td><td style={cell}>{r[4]}</td><td style={cell}>{r[5]}</td>
              </tr>
            ))}
            <tr><td style={cell} colSpan={2}>Extras (b 1, lb 3, w 5, nb 1)</td><td style={{ ...cell, fontWeight: 800 }}>10</td><td style={cell} colSpan={3} /></tr>
            <tr style={{ background: "var(--field)" }}><td style={{ ...cell, fontWeight: 800 }} colSpan={2}>Total, 4 wickets, 18.4 overs</td><td style={{ ...cell, fontWeight: 800 }} colSpan={4}>168</td></tr>
          </tbody>
        </table>
      </div>
      <div className="card" style={{ overflow: "hidden" }}>
        <table className="num" aria-label="Hawks bowling">
          <thead><tr><th style={cell}>Hawks bowling</th><th style={cell} /><th style={cell}>O</th><th style={cell}>M</th><th style={cell}>R</th><th style={cell}>W</th></tr></thead>
          <tbody>
            {bowl.map((r) => (
              <tr key={r[0]}><td style={{ ...cell, fontWeight: 700 }}>{r[0]}</td><td style={cell} /><td style={cell}>{r[1]}</td><td style={cell}>{r[2]}</td><td style={cell}>{r[3]}</td><td style={{ ...cell, fontWeight: 800 }}>{r[4]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 11, color: "var(--muted)" }} className="num">158 off the bat + 10 extras = 168. Bowlers 164 (168 less 1 bye and 3 leg byes). Fall: 1-38 (5.1), 2-71 (9.3), 3-99 (12.4), 4-104 (13.2). Hawks innings: Karlsen 2/33, Vela 2/29, Brandt 1/36, Quill 1/31, Parikh 1/35, extras 7.</div>
    </Phone>
  );
}

/* ---------- S55 Queue next over ---------- */
export function S55Queue() {
  return (
    <Phone active="" noTabs>
      <div className="card" style={{ padding: 12, background: "linear-gradient(170deg,#243170,#1B2557 60%,#141B45)", border: 0, marginTop: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span className="chip live"><span style={{ width: 6, height: 6, borderRadius: 6, background: "#fff" }} />Live 15.2</span><span style={{ fontSize: 12 }}>Marlow XI bowling v Hawks</span></div>
        <div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15 }}>126/4</div>
        <div className="num" style={{ fontSize: 12 }}>Run rate 8.22, 28 balls left</div>
      </div>
      <Head title="Queue over 16" sub="Set it now, edit until the over starts" right={<span className="chip warn"><Ico n="clock" size={14} />Editable</span>} />
      <div style={{ display: "grid", gap: 6 }}>
        <div className="lbl">Bowler</div>
        <Sel on><PlayerRow h={48} n="Tomas Vela" role="Spinner, 4 overs left" ovr={70} right={<span className="chip" style={{ borderColor: "var(--pitch)", color: "var(--pitch-t)" }}>Queued</span>} /></Sel>
        <Sel><PlayerRow h={48} n="Lukas Brandt" role="All-rounder, 1 over left" ovr={73} /></Sel>
        <Sel off><PlayerRow h={48} n="Sami Karlsen" role="Fast bowler" ovr={69} sub={<Reason t="Bowled over 15, quota used" />} /></Sel>
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        <div className="lbl">Approach</div>
        <div className="row" style={{ gap: 8 }}>{["Contain", "Balanced", "Wickets"].map((x, i) => <span key={x} className="btn" style={{ flex: 1, minHeight: 44, background: i === 2 ? "var(--pitch)" : "var(--card)", color: i === 2 ? "var(--on-pitch)" : "var(--ink)", border: "1.5px solid var(--line)" }}>{x}</span>)}</div>
      </div>
      <div className="card" style={{ padding: 12, fontSize: 12, display: "grid", gap: 4 }}>
        <div>Change it any time until the over starts. The server checks it again when it is applied.</div>
        <div className="row" style={{ gap: 6, color: "var(--muted)" }}><Ico n="shield" size={16} />Missed it? Your saved policy (Balanced) plays.</div>
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 52 }}>Save queued over 16</span>
    </Phone>
  );
}

/* ---------- S37 Fixture result ---------- */
export function S37Result() {
  return (
    <Phone active="" noTabs>
      <Back />
      <div className="card" style={{ padding: "6px 16px 14px", background: "linear-gradient(170deg,#243170,#1B2557 60%,#141B45)", border: 0, display: "grid", justifyItems: "center", textAlign: "center" }}>
        <Burst size={116}><Trophy3 size={68} /></Burst>
        <div className="lbl" style={{ color: "var(--pitch-x)", marginTop: -6 }}>Full time, round 7</div>
        <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI won</div>
        <div className="num" style={{ fontSize: 14 }}>by 6 wickets with 8 balls left</div>
      </div>
      <div className="card row num" style={{ padding: 12, justifyContent: "space-between", fontSize: 14 }}>
        <div><b>Marlow XI</b> 168/4 (18.4)</div><div><b>Hawks</b> 167/7 (20)</div>
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 8 }}>
        <b style={{ fontSize: 14 }}>Tactical summary</b>
        <Pair l="Wickets plan, over 16" v="Worked" />
        <Pair l="Impact: Vela in at over 16" v="2 wickets" />
        <Pair l="Plans missed, saved policy played" v="1 over" />
      </div>
      <div className="card" style={{ padding: 14, display: "grid", gap: 8 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 14 }}>Rewards</b><span className="chip gate">Paid once</span></div>
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>Win reward</span><span className="row" style={{ gap: 8 }}><Coin3 size={30} /><Coins v="+30" /></span></div>
        <div className="row num" style={{ justifyContent: "space-between", fontSize: 14 }}><span>League points</span><b>+2</b></div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Rewarded matches are capped at 2 per rolling 24 hours and 10 per rolling 7 days. This is 1 of 2 today. Win 30, tie 20, loss 15 Coins. A tie or no result is 1 point. A replay is read-only with no second reward.</div>
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 52 }}>Prepare v Eastside Comets, Sat 20:30</span>
    </Phone>
  );
}

/* ---------- S38 Season result ---------- */
export function S38Season() {
  const top = [["1", "Marlow XI", "22", "Your club"], ["2", "Harbour Hawks", "20", ""], ["3", "Northgate Rovers", "16", ""]];
  return (
    <Phone active="" noTabs>
      <Back />
      <div className="card" style={{ padding: "4px 16px 14px", background: "linear-gradient(170deg,#243170,#1B2557 60%,#141B45)", border: 0, display: "grid", justifyItems: "center", textAlign: "center" }}>
        <Burst size={130}><Trophy3 size={78} /></Burst>
        <div className="lbl" style={{ color: "var(--pitch-x)", marginTop: -10 }}>Harbour Premier, season 4</div>
        <div className="serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI, champions</div>
        <div style={{ fontSize: 13 }}>Final rank 1st of 6</div>
      </div>
      <div className="card row" style={{ padding: 12, gap: 12 }}>
        <Coin3 size={44} />
        <div style={{ flex: 1 }}><b style={{ fontSize: 14 }}>Season payout</b><div style={{ fontSize: 12, color: "var(--muted)" }}>A configurable payout from the economy policy. Example amount shown.</div></div>
        <Coins v="+120" />
      </div>
      <div className="card" style={{ padding: "2px 12px" }}>
        {top.map(([p, n, pts, t], i) => (
          <div key={n}>
            {i > 0 && <div className="div" />}
            <div className="row num" style={{ minHeight: 36, gap: 10, fontSize: 14, fontWeight: t ? 800 : 500, color: t ? "var(--pitch-t)" : "var(--ink)" }}>
              <span style={{ width: 16 }}>{p}</span><span style={{ flex: 1 }}>{n}</span>{t && <span className="chip" style={{ height: 22 }}>{t}</span>}<span style={{ width: 28, textAlign: "right" }}>{pts}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="card row" style={{ padding: 10, gap: 10, borderStyle: "dashed" }}>
        <span style={{ flex: "none", display: "flex" }}><Ico n="trophy" size={22} /></span>
        <div style={{ fontSize: 12 }}><b>Not the champion?</b> You see your honest final rank, for example 2nd of 6, with no trophy and no burst. The payout follows the same policy.</div>
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 4 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 14 }}>Season 5, opt in</b><span className="chip gate">No entry fee</span></div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Joining is optional. Your squad, ownership and history carry over, and nothing resets.</div>
      </div>
      <div style={{ flex: 1 }} />
      <span className="btn p" style={{ minHeight: 52 }}>Join season 5</span>
    </Phone>
  );
}

/* ---------- S41 Wallet ---------- */
const ledger = [
  { t: "Win reward, v Hawks", d: "Today", a: "+30", c: "coins", s: "Ledger 20418" },
  { t: "Bid held, Sami Karlsen", d: "Today", a: "−90", c: "cr", s: "Reserved" },
  { t: "Loss reward, v Kestrel Park", d: "Yesterday", a: "+15", c: "coins", s: "Ledger 20396" },
  { t: "Sale, Pavel Soren (5% fee)", d: "Mon", a: "+57", c: "cr", s: "Ledger 20377" },
  { t: "Cosmetic, kit trim", d: "Sun", a: "−250", c: "coins", s: "Ledger 20351" },
] as const;

export function S41Wallet() {
  return (
    <Phone active="Club" title="Wallet" sub="Two currencies, kept apart">
      <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
        <div className="card" style={{ flex: 1, padding: 12, display: "grid", gap: 2, borderTop: "3px solid var(--pitch)", justifyItems: "start" }}>
          <div className="row" style={{ gap: 8 }}><Credit3 size={44} /><span className="lbl">Credits (CR)</span></div>
          <div className="serif num" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1 }}>310</div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Available. Reserved 90, total 400</div>
        </div>
        <div className="card" style={{ flex: 1, padding: 12, display: "grid", gap: 2, borderTop: "3px solid var(--bail)", justifyItems: "start" }}>
          <div className="row" style={{ gap: 8 }}><Coin3 size={44} /><span className="lbl" style={{ color: "var(--bail)" }}>Coins</span></div>
          <div className="serif num" style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.1 }}>280</div>
          <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>Available. Reserved 0, total 280</div>
        </div>
      </div>
      <div className="row" style={{ gap: 8, fontSize: 12, color: "var(--muted)" }}><Ico n="lock" size={16} />No conversion between CR and Coins, ever. Reserved CR is held for a live bid and returns if you lose it.</div>
      <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 15 }}>Ledger</b><span className="chip">All entries</span></div>
      <div className="card" style={{ padding: "0 12px" }}>
        {ledger.map((e, i) => (
          <div key={e.t}>
            {i > 0 && <div style={{ borderTop: "1px solid var(--line)" }} />}
            <div className="row" style={{ minHeight: 54, gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.t}</div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>{e.s === "Reserved" ? <span className="chip warn" style={{ height: 20, fontSize: 11 }}>Reserved until the auction ends</span> : `${e.d}, ${e.s}`}</div>
              </div>
              <span className="num" style={{ fontWeight: 800, fontSize: 14, color: e.c === "coins" ? "var(--bail)" : "var(--ink)", textAlign: "right", minWidth: 80 }}>{e.c === "coins" ? "Coins" : "CR"} {e.a}</span>
            </div>
          </div>
        ))}
      </div>
    </Phone>
  );
}

/* ---------- S42 Shop ---------- */
type Item = { n: string; p: number; k: "owned" | "equipped" | "buy" | "short"; c1: string; c2: string };
const COINS = 280;
const items: Item[] = [
  { n: "Kit trim, seam stripe", p: 250, k: "equipped", c1: "var(--pitch)", c2: "var(--bail)" },
  { n: "Scoreboard banner", p: 200, k: "owned", c1: "var(--pitch-d)", c2: "var(--pitch-t)" },
  { n: "Bat grip, cobalt wrap", p: 150, k: "buy", c1: "var(--field)", c2: "var(--pitch-t)" },
  { n: "Crest frame, bails", p: 400, k: "short", c1: "var(--field)", c2: "var(--pitch-t)" },
  { n: "Night scoreboard skin", p: 500, k: "short", c1: "var(--chip2)", c2: "var(--pitch-t)" },
];

const Swatch = ({ c1, c2, s = 40 }: { c1: string; c2: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 40 40" aria-hidden style={{ flex: "none" }}>
    <rect width="40" height="40" rx="6" fill={c1} />
    <path d="M12 9l5 3h6l5-3 6 6-4 4-3-2v16H11V17l-3 2-4-4z" fill="var(--paper)" opacity=".55" transform="translate(0 0) scale(.9) translate(2 2)" />
    <path d="M15 14l5 3 5-3M20 17v17" stroke={c2} strokeWidth="2.4" strokeDasharray="3 3" fill="none" />
  </svg>
);

export function S42Shop() {
  return (
    <Phone active="Club" title="Shop" sub="Cosmetics only, paid in Coins">
      <div className="card row" style={{ padding: 12, gap: 12 }}>
        <Swatch c1="var(--pitch-d)" c2="var(--bail)" s={72} />
        <div style={{ flex: 1 }}>
          <div className="lbl">Already owned, on your kit</div>
          <b style={{ fontSize: 15 }}>Kit trim, seam stripe</b>
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>Bought Sunday for Coins 250</div>
        </div>
        <span className="chip">Equipped</span>
      </div>
      <div className="card" style={{ padding: "0 12px" }}>
        {items.map((it, i) => (
          <div key={it.n}>
            {i > 0 && <div style={{ borderTop: "1px solid var(--line)" }} />}
            <div className="row" style={{ minHeight: 56, gap: 10 }}>
              <Swatch c1={it.c1} c2={it.c2} s={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{it.n}</div>
                <div className="num" style={{ fontSize: 12, color: it.k === "owned" || it.k === "equipped" ? "var(--muted)" : "var(--pitch-t)" }}>{it.k === "owned" || it.k === "equipped" ? "Owned" : `Coins ${it.p}`}</div>
              </div>
              {it.k === "equipped" && <span className="chip">Equipped</span>}
              {it.k === "owned" && <span className="btn s" style={{ minHeight: 40, padding: "0 12px", fontSize: 13 }}>Equip</span>}
              {it.k === "buy" && <span className="btn p" style={{ minHeight: 40, padding: "0 12px", fontSize: 13 }}>Buy</span>}
              {it.k === "short" && <span className="chip warn num" title="Need more Coins">Need {it.p - COINS}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="card row" style={{ padding: 10, gap: 8, borderStyle: "dashed", fontSize: 12 }}>
        <Ico n="shield" size={20} />Cosmetics give no gameplay advantage. Coins are earned in play and cannot be bought or converted.
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}><span className="row" style={{ gap: 8 }}><Coin3 size={32} /><span className="lbl">Your Coins</span></span><Coins v={COINS} big /></div>
    </Phone>
  );
}

const G = "Match day and results";
export const screens = [
  { id: "S34", name: "Impact substitution", group: G, w: 390, h: 844, component: S34Impact },
  { id: "S35", name: "Innings break", group: G, w: 390, h: 844, component: S35Break },
  { id: "S36", name: "Scorecard", group: G, w: 390, h: 844, component: S36Scorecard },
  { id: "S55", name: "Queue next over", group: G, w: 390, h: 844, component: S55Queue },
  { id: "S37", name: "Fixture result", group: G, w: 390, h: 844, component: S37Result },
  { id: "S38", name: "Season result", group: G, w: 390, h: 844, component: S38Season },
  { id: "S41", name: "Wallet", group: G, w: 390, h: 844, component: S41Wallet },
  { id: "S42", name: "Shop", group: G, w: 390, h: 844, component: S42Shop },
];

void Cr;
void StumpsFlat;
