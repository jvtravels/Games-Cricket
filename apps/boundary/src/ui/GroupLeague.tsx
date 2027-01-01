import type { CSSProperties, ReactNode } from "react";
import { Phone, Meter } from "./kit";
import { Portrait, PlayerRow, Raise } from "./game";
import { Ico } from "./art";

/* League and match prep: S25 to S33. UI-only, fictional data. */

const muted: CSSProperties = { color: "var(--muted)" };
const between: CSSProperties = { justifyContent: "space-between" };

const Back = ({ label, right }: { label: string; right?: ReactNode }) => (
  <div className="row" style={{ ...between, minHeight: 40 }}>
    <span className="row" style={{ gap: 6, color: "var(--pitch-t)", fontWeight: 700, fontSize: 14, minHeight: 40 }} aria-label={`Back to ${label}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
      Back
    </span>
    {right}
  </div>
);

const Radio = ({ on, disabled }: { on?: boolean; disabled?: boolean }) => (
  <span aria-hidden style={{ width: 20, height: 20, borderRadius: 20, flex: "none", border: `2px solid ${on ? "var(--pitch)" : "var(--line)"}`, display: "grid", placeItems: "center", opacity: disabled ? 0.5 : 1 }}>
    {on && <span style={{ width: 10, height: 10, borderRadius: 10, background: "var(--pitch)" }} />}
  </span>
);

const Toggle = ({ on, label }: { on: boolean; label: string }) => (
  <span role="switch" aria-checked={on} aria-label={label} style={{ width: 44, height: 26, borderRadius: 26, background: on ? "var(--pitch)" : "var(--field)", border: "1px solid var(--line)", position: "relative", flex: "none" }}>
    <span style={{ position: "absolute", top: 2, left: on ? 20 : 2, width: 20, height: 20, borderRadius: 20, background: on ? "var(--on-pitch)" : "var(--muted)" }} />
  </span>
);

/* ---------- S25 Season ---------- */
export function S25Season() {
  const members: [string, string, string][] = [
    ["Marlow XI", "You", "Won round 7"],
    ["Harbour Hawks", "Commissioner", "Lineup pending"],
    ["Northgate Rovers", "Member", "Policy saved"],
  ];
  return (
    <Phone active="Leagues" title="Harbour Premier" sub="Season 4, public league, 6 clubs">
      <Back label="Leagues" right={<span className="chip">Active</span>} />
      <div className="row" style={{ gap: 4 }} aria-label="Season stage: recruiting, active, completed">
        {["Recruiting", "Active", "Completed"].map((s) => (
          <span key={s} className="chip" style={{ flex: 1, justifyContent: "center", ...(s === "Active" ? { background: "var(--pitch)", borderColor: "var(--pitch)", color: "var(--on-pitch)" } : { color: "var(--muted)" }) }}>{s}</span>
        ))}
      </div>
      <div className="card row" style={{ padding: 14, gap: 16 }}>
        <div><div className="lbl">Your rank</div><div className="serif num" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}>2nd</div></div>
        <div style={{ flex: 1 }} className="num"><div style={{ fontSize: 14, whiteSpace: "nowrap" }}>Won 5, lost 2 of 7</div><div style={{ fontSize: 13, whiteSpace: "nowrap", ...muted }}>10 pts, NRR +0.633</div></div>
        <span className="chip warn" style={{ whiteSpace: "nowrap" }}>Top four</span>
      </div>
      <Raise glow style={{ padding: 14, display: "grid", gap: 8 }}>
        <div className="row" style={between}><b style={{ fontSize: 14 }}>Next fixture</b><span className="chip num"><Ico n="clock" size={14} />Lock in 1:42:10</span></div>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Marlow XI v Eastside Comets</div>
        <div className="num" style={{ fontSize: 13, ...muted }}>Sat 1 Jan, 20:30 SGT, 120-ball T20</div>
      </Raise>
      <div className="card" style={{ padding: 14, display: "grid", gap: 8 }}>
        <div className="row" style={between}><b style={{ fontSize: 14 }}>Rules</b><span className="chip gate"><Ico n="lock" size={14} />Fixed</span></div>
        <div style={{ fontSize: 13 }}>Top four reach playoffs, 15 rounds. Squad 16 to 22. No entry fee in this league.</div>
      </div>
      <div className="card" style={{ padding: "4px 14px" }}>
        {members.map(([n, r, s], i) => (
          <div key={n} className="row" style={{ ...between, minHeight: 36, borderTop: i ? "1px solid var(--line)" : 0, fontSize: 13 }}>
            <span><b>{n}</b> <span style={muted}>{r}</span></span><span style={muted}>{s}</span>
          </div>
        ))}
      </div>
      <span className="btn p" style={{ marginTop: "auto" }}>Open fixture lobby</span>
    </Phone>
  );
}

/* ---------- S26 Calendar ---------- */
export function S26Calendar() {
  const items: { d: string; t: string; utc: string; m: string; l: string; note?: string; on: boolean; chip?: string }[] = [
    { d: "Fri 31 Dec", t: "19:30", utc: "11:30 UTC", m: "Marlow XI v Harbour Hawks", l: "Harbour Premier, round 7, won by 6 wickets", on: false, chip: "Final" },
    { d: "Sat 1 Jan", t: "20:30", utc: "12:30 UTC", m: "Marlow XI v Eastside Comets", l: "Harbour Premier, round 8", on: true, chip: "Rescheduled", note: "Moved from 19:30 because of an overlapping Harbour Cup fixture. A club plays one active fixture at a time." },
    { d: "Mon 3 Jan", t: "19:30", utc: "11:30 UTC", m: "Marlow XI v Dunmore Ironclads", l: "Harbour Premier, round 9", on: false },
    { d: "Wed 5 Jan", t: "21:00", utc: "13:00 UTC", m: "Marlow XI v Kestrel Park", l: "Harbour Cup", on: true },
  ];
  return (
    <Phone active="Leagues" title="Calendar" sub="Times shown in Asia/Singapore, UTC+8">
      <div className="row chip gate" style={{ height: "auto", minHeight: 28, padding: "4px 10px", fontSize: 12 }}><Ico n="clock" size={14} />Server times are UTC and converted to your timezone.</div>
      {items.map((i) => (
        <div key={i.m} className="card" style={{ padding: 12, display: "grid", gap: 6 }}>
          <div className="row" style={between}>
            <span className="num" style={{ fontSize: 13, ...muted }}>{i.d}</span>
            {i.chip && <span className={`chip ${i.chip === "Final" ? "gate" : "warn"}`}>{i.chip}</span>}
          </div>
          <div className="row" style={{ gap: 12 }}>
            <div className="serif num" style={{ fontSize: 24, fontWeight: 800, minWidth: 66 }}>{i.t}<div className="num" style={{ fontSize: 11, fontWeight: 600, ...muted, fontFamily: "inherit" }}>{i.utc}</div></div>
            <div style={{ flex: 1 }}><b style={{ fontSize: 14 }}>{i.m}</b><div style={{ fontSize: 12, ...muted }}>{i.l}</div></div>
            <div style={{ display: "grid", justifyItems: "center", gap: 2 }}><Toggle on={i.on} label={`Reminder for ${i.m}`} /><span style={{ fontSize: 11, ...muted }}>Remind</span></div>
          </div>
          {i.note && <div style={{ fontSize: 12, borderTop: "1.5px dashed var(--bail)", paddingTop: 6 }}>{i.note}</div>}
        </div>
      ))}
    </Phone>
  );
}

/* ---------- S27 Table ---------- */
export function S27Table() {
  const rows: [string, string, number, number, number, number, number, string, number][] = [
    ["1", "Hawks", 7, 5, 2, 0, 0, "+0.912", 10],
    ["2", "Marlow XI", 7, 5, 2, 0, 0, "+0.633", 10],
    ["3", "Rovers", 7, 4, 3, 0, 0, "+0.201", 8],
    ["4", "Comets", 7, 3, 4, 0, 0, "−0.118", 6],
    ["5", "Ironclads", 7, 3, 4, 0, 0, "−0.402", 6],
    ["6", "Kestrel", 7, 1, 6, 0, 0, "−1.456", 2],
  ];
  const grid: CSSProperties = { display: "grid", gridTemplateColumns: "14px 1fr 16px 16px 16px 16px 20px 50px 24px", gap: 4, alignItems: "center", fontSize: 12 };
  return (
    <Phone active="Leagues" title="Table" sub="Harbour Premier, after round 7">
      <Back label="Season" right={<span className="chip">Live standings</span>} />
      <div className="card" style={{ padding: "8px 10px" }}>
        <div className="lbl num" style={{ ...grid, fontSize: 11, paddingBottom: 6 }}>
          <span>#</span><span>Club</span><span style={{ textAlign: "right" }}>P</span><span style={{ textAlign: "right" }}>W</span><span style={{ textAlign: "right" }}>L</span><span style={{ textAlign: "right" }}>T</span><span style={{ textAlign: "right" }}>NR</span><span style={{ textAlign: "right" }}>NRR</span><span style={{ textAlign: "right" }}>Pts</span>
        </div>
        {rows.map((r, i) => {
          const you = r[1] === "Marlow XI";
          return (
            <div key={r[1]}>
              <div className="num" style={{ ...grid, minHeight: 44, borderTop: "1px solid var(--line)", background: you ? "var(--field)" : "transparent", borderLeft: you ? "3px solid var(--pitch)" : "3px solid transparent", marginLeft: -3 }} aria-label={you ? "Your club" : undefined}>
                <b>{r[0]}</b>
                <span style={{ whiteSpace: "nowrap", fontWeight: you ? 800 : 500, color: you ? "var(--pitch-t)" : "var(--ink)" }}>{r[1]}</span>
                {[r[2], r[3], r[4], r[5], r[6]].map((v, k) => <span key={k} style={{ textAlign: "right" }}>{v}</span>)}
                <span style={{ textAlign: "right" }}>{r[7]}</span><b style={{ textAlign: "right" }}>{r[8]}</b>
              </div>
              {i === 3 && <div className="row" style={{ gap: 8, margin: "2px 0" }}><div className="div" style={{ flex: 1 }} /><span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700 }}>Playoff line</span><div className="div" style={{ flex: 1 }} /></div>}
            </div>
          );
        })}
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 4, fontSize: 12 }}>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}><span>P played</span><span>W won</span><span>L lost</span><span>T tied</span><span>NR no result</span></div>
        <div style={muted}>Short club names keep the table readable: Hawks are Harbour Hawks, Rovers are Northgate Rovers, Comets are Eastside Comets, Ironclads are Dunmore Ironclads, Kestrel is Kestrel Park.</div>
        <div style={muted}>NRR is net run rate to 3 decimals. A win is 2 points, a tie or no result 1. Level on points: NRR, then head to head. The bar and bold name mark your club.</div>
      </div>
      <div className="row chip warn" style={{ height: "auto", minHeight: 28, padding: "4px 10px" }}><Ico n="clock" size={14} />Table is final only after all 15 rounds</div>
    </Phone>
  );
}

/* ---------- S28 Bracket ---------- */
const Tie = ({ title, a, b, when, state, mine }: { title: string; a: string; b: string; when: string; state: string; mine?: boolean }) => (
  <div className="card" style={{ padding: "10px 12px", display: "grid", gap: 6, borderColor: mine ? "var(--pitch)" : "var(--line)", borderWidth: mine ? 2 : 1 }}>
    <div className="row" style={between}><b style={{ fontSize: 13 }}>{title}</b><span className="chip gate" style={{ height: 22 }}>{state}</span></div>
    <div className="row" style={{ gap: 8 }}>
      {[a, b].map((x) => <div key={x} className="row" style={{ flex: 1, minHeight: 34, background: "var(--field)", borderRadius: 6, padding: "0 10px", fontSize: 13, fontWeight: 600 }}>{x}</div>)}
    </div>
    <div className="num" style={{ fontSize: 12, ...muted }}>{when}</div>
  </div>
);
export function S28Bracket() {
  return (
    <Phone active="Leagues" title="Playoffs" sub="Harbour Premier, top four">
      <Back label="Season" right={<span className="chip warn"><Ico n="clock" size={14} />Seeds provisional</span>} />
      <div style={{ fontSize: 13, ...muted }}>8 league rounds are left. Seeds follow today&apos;s table and can still change.</div>
      <Tie title="Semifinal 1" a="1 Hawks" b="4 Comets" when="Sat 15 Jan, 19:30 SGT" state="Waiting for seeds" />
      <Tie title="Semifinal 2" a="2 Marlow XI (you)" b="3 Rovers" when="Sun 16 Jan, 19:30 SGT" state="Waiting for seeds" mine />
      <Tie title="Final" a="Winner, semifinal 1" b="Winner, semifinal 2" when="Sat 22 Jan, 20:00 SGT" state="Not scheduled" />
      <div className="card" style={{ padding: 12, display: "grid", gap: 8, fontSize: 12 }}>
        <b style={{ fontSize: 13 }}>Other states shown here</b>
        <div className="row" style={{ gap: 8 }}><span className="chip gate" style={{ minWidth: 92, justifyContent: "center" }}>No playoff</span><span style={muted}>This format has none. The table decides the champion.</span></div>
        <div className="row" style={{ gap: 8 }}><span className="chip warn" style={{ minWidth: 92, justifyContent: "center" }}>Replay</span><span style={muted}>A tied or no-result match is replayed.</span></div>
        <div className="row" style={{ gap: 8 }}><span className="chip warn" style={{ minWidth: 92, justifyContent: "center" }}>Abandoned</span><span style={muted}>Shown with a reason. The table is not reset.</span></div>
      </div>
    </Phone>
  );
}

/* ---------- S29 Lobby ---------- */
export function S29Lobby() {
  const xi: [string, string][] = [
    ["Aarav Nandal", "Opener"], ["Kofi Mensah", "Anchor"], ["Rohan Tiwari", "Middle order"], ["Mateo Salgado", "Finisher"],
    ["Idris Bakr", "Wicketkeeper"], ["Lukas Brandt", "All-rounder"], ["Sami Karlsen", "Fast bowler"], ["Tomas Vela", "Spinner"],
    ["Noah Quill", "Fast bowler"], ["Dev Parikh", "Spinner"], ["Ravi Sethi", "Bowler"],
  ];
  return (
    <Phone active="" noTabs>
      <Back label="Season" right={<span className="chip warn num"><Ico n="clock" size={14} />Locks in 1:42:10</span>} />
      <div>
        <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Fixture lobby</div>
        <div className="num" style={{ fontSize: 13, ...muted }}>Marlow XI v Eastside Comets, Sat 1 Jan, 20:30 SGT</div>
      </div>
      <div className="card row" style={{ padding: 12, gap: 12 }}>
        <Ico n="stumps" size={24} color="var(--pitch-t)" />
        <div style={{ fontSize: 13 }}><b>Pitch report</b><div style={muted}>Dry and slow. Spinners get grip after over 10. Par score about 158.</div></div>
      </div>
      <div className="row" style={between}><b style={{ fontSize: 14 }}>Eligible XI</b><span className="chip">11 of 11, 5 Impact nominees</span></div>
      <div className="card" style={{ padding: "2px 10px", display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 10 }}>
        {xi.map(([n, r], i) => (
          <div key={n} className="row" style={{ gap: 8, minHeight: 44, borderTop: i > 1 ? "1px solid var(--line)" : 0 }}>
            <Portrait n={n} size={30} round />
            <div style={{ minWidth: 0, fontSize: 11 }}>
              <b className="num" style={{ fontSize: 12, display: "block", whiteSpace: "nowrap" }}>{i + 1}. {n}</b><span style={muted}>{r}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="row chip gate" style={{ height: "auto", minHeight: 28, padding: "6px 10px", fontSize: 12, alignItems: "flex-start" }}><Ico n="shield" size={16} />If you do not confirm by lock, your saved lineup plays automatically.</div>
      <div className="row" style={{ gap: 8, fontSize: 12, ...muted }}><Ico n="lock" size={16} /><span className="num">Confirmed lineup saved 18:52:07, version 3.</span></div>
      <span className="btn p" style={{ marginTop: "auto" }}>Confirm this XI</span>
    </Phone>
  );
}

/* ---------- S30 Toss ---------- */
export function S30Toss() {
  return (
    <Phone active="" noTabs>
      <Back label="Lobby" right={<span className="chip warn num"><Ico n="clock" size={14} />0:11 of 0:15</span>} />
      <div>
        <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Toss</div>
        <div style={{ fontSize: 13, ...muted }}>Marlow XI v Eastside Comets</div>
      </div>
      <div className="card" style={{ padding: 20, display: "grid", justifyItems: "center", gap: 10, background: "linear-gradient(170deg,#243170,#1B2557 60%,#141B45)", border: 0 }}>
        <svg width="120" height="120" viewBox="0 0 120 120" aria-label="Toss coin landed heads">
          <defs><radialGradient id="tc" cx="35%" cy="30%"><stop offset="0" stopColor="#F2F4FA" /><stop offset="1" stopColor="#8F98B8" /></radialGradient></defs>
          <circle cx="60" cy="60" r="54" fill="url(#tc)" />
          <circle cx="60" cy="60" r="42" fill="none" stroke="#1B2557" strokeWidth="3" strokeDasharray="5 6" />
          <text x="60" y="71" textAnchor="middle" fontSize="32" fontWeight="800" fill="#1B2557" fontFamily="Arial Narrow, sans-serif">H</text>
        </svg>
        <div className="serif" style={{ fontSize: 26, fontWeight: 800, color: "#fff" }}>Heads, you won the toss</div>
        <div style={{ fontSize: 13, color: "var(--pitch-x)" }}>Called by the server, not by your device.</div>
      </div>
      <div className="lbl">Choose how Marlow XI starts</div>
      <div className="row" style={{ gap: 8 }}>
        {[["bat", "Bat first", true], ["ball", "Bowl first", false]].map(([ic, t, on]) => (
          <div key={String(t)} className="card" style={{ flex: 1, padding: 14, display: "grid", justifyItems: "center", gap: 6, minHeight: 88, borderColor: on ? "var(--pitch)" : "var(--line)", borderWidth: 2 }}>
            <Ico n={String(ic)} size={24} color={on ? "var(--pitch-t)" : "currentColor"} /><b>{String(t)}</b><span style={{ fontSize: 11, ...muted }}>{on ? "Selected, also the auto default" : "Not selected"}</span>
          </div>
        ))}
      </div>
      <div className="row chip gate" style={{ height: "auto", minHeight: 28, padding: "6px 10px", fontSize: 12, alignItems: "flex-start" }}><Ico n="clock" size={16} />15 second server timer. No choice in time means the auto default, bat first.</div>
      <div style={{ fontSize: 12, ...muted }}>Only the toss winner acts. Eastside Comets see a waiting screen with no buttons.</div>
      <span className="btn p" style={{ marginTop: "auto" }}>Confirm bat first</span>
    </Phone>
  );
}

/* ---------- S32 Bat ---------- */
export function S32Bat() {
  const next: [string, string, number][] = [
    ["Idris Bakr", "Wicketkeeper, number 4", 71],
    ["Rohan Tiwari", "Middle order, number 5", 72],
    ["Lukas Brandt", "All-rounder, number 6", 73],
  ];
  return (
    <Phone active="" noTabs>
      <Back label="Live match" right={<span className="chip live num"><Ico n="clock" size={14} />Locks 0:12</span>} />
      <div className="card row" style={{ ...between, padding: 12, background: "var(--pitch-d)", border: 0, color: "#fff" }}>
        <div><div style={{ fontSize: 12, color: "var(--pitch-x)" }}>Marlow XI batting, after over 6</div><div className="serif num" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>52/1</div></div>
        <div className="num" style={{ textAlign: "right", fontSize: 12, color: "var(--pitch-x)" }}>Balls left 84<br />Run rate 8.67</div>
      </div>
      <div>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Plan over 7</div>
        <div style={{ fontSize: 12, ...muted }}>Sets team intent only. Each delivery is played by the engine.</div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        {["Defend", "Balanced", "Attack"].map((x) => <span key={x} className="btn" style={{ flex: 1, minHeight: 48, padding: 0, background: x === "Attack" ? "var(--pitch)" : "var(--card)", color: x === "Attack" ? "var(--on-pitch)" : "var(--ink)", border: "1.5px solid var(--line)" }}>{x}</span>)}
      </div>
      <div className="lbl">If a wicket falls, send in</div>
      <div style={{ display: "grid", gap: 6 }}>
        {next.map(([n, r, o], i) => (
          <div key={n} style={{ borderRadius: 6, outline: i === 1 ? "2px solid var(--pitch)" : "none" }}>
            <PlayerRow h={56} n={n} role={r} ovr={o} right={<Radio on={i === 1} />} />
          </div>
        ))}
      </div>
      <div className="card" style={{ padding: 12, display: "grid", gap: 4, fontSize: 12 }}>
        <div className="row" style={between}><span className="chip warn">Accepted, v15</span><span className="num" style={muted}>18:41:07</span></div>
        <div>Applies from over 7: Attack, then Rohan Tiwari.</div>
        <div style={muted}>Applied now, v14: Balanced, then Idris Bakr (over 6).</div>
      </div>
      <span className="btn p" style={{ marginTop: "auto" }}>Save plan for over 7</span>
      <div style={{ fontSize: 11, textAlign: "center", ...muted }}>Missed the lock? Your saved policy plays.</div>
    </Phone>
  );
}

/* ---------- S33 Bowl ---------- */
export function S33Bowl() {
  const rows: { n: string; r: string; ovr: number; left: number; off?: string }[] = [
    { n: "Tomas Vela", r: "Spinner", ovr: 70, left: 24 },
    { n: "Lukas Brandt", r: "All-rounder", ovr: 73, left: 18 },
    { n: "Sami Karlsen", r: "Fast bowler", ovr: 69, left: 12, off: "Bowled over 9, no back to back" },
    { n: "Noah Quill", r: "Fast bowler", ovr: 68, left: 0, off: "Quota used, 24 of 24 balls" },
  ];
  return (
    <Phone active="" noTabs>
      <Back label="Live match" right={<span className="chip live num"><Ico n="clock" size={14} />Locks 0:12</span>} />
      <div className="card row" style={{ ...between, padding: 12, background: "var(--pitch-d)", border: 0, color: "#fff" }}>
        <div><div style={{ fontSize: 12, color: "var(--pitch-x)" }}>Eastside Comets batting, after over 9</div><div className="serif num" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>71/2</div></div>
        <div className="num" style={{ textAlign: "right", fontSize: 12, color: "var(--pitch-x)" }}>Balls left 66<br />Run rate 7.89</div>
      </div>
      <div>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>Choose bowler for over 10</div>
        <div style={{ fontSize: 12, ...muted }}>Quota: 24 balls (4 overs) per bowler. You never control a delivery.</div>
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {rows.map((x, i) => (
          <div key={x.n} style={{ borderRadius: 6, outline: i === 0 ? "2px solid var(--pitch)" : "none", opacity: x.off ? 0.6 : 1 }} aria-disabled={!!x.off}>
            <PlayerRow h={60} n={x.n} role={x.r} ovr={x.ovr}
              sub={x.off ? <span className="row" style={{ gap: 4, fontSize: 12, ...muted }}><Ico n="lock" size={12} />{x.off}</span> : <div style={{ marginTop: 4 }}><Meter v={24 - x.left} max={24} /></div>}
              right={<span className="num" style={{ fontSize: 12, textAlign: "right", minWidth: 40 }}><b style={{ fontSize: 15 }}>{x.left}</b><div style={muted}>balls left</div></span>} />
          </div>
        ))}
      </div>
      <div className="lbl">Bowling intent</div>
      <div className="row" style={{ gap: 8 }}>
        {["Contain", "Balanced", "Wickets"].map((x) => <span key={x} className="btn" style={{ flex: 1, minHeight: 44, padding: 0, background: x === "Contain" ? "var(--pitch)" : "var(--card)", color: x === "Contain" ? "var(--on-pitch)" : "var(--ink)", border: "1.5px solid var(--line)" }}>{x}</span>)}
      </div>
      <span className="btn p" style={{ marginTop: "auto" }}>Confirm Tomas Vela, Contain</span>
      <div style={{ fontSize: 11, textAlign: "center", ...muted }}>Missed the lock? Your saved policy plays.</div>
    </Phone>
  );
}

export const screens = [
  { id: "S25", name: "Season", group: "League and match prep", w: 390, h: 844, component: S25Season },
  { id: "S26", name: "Calendar", group: "League and match prep", w: 390, h: 844, component: S26Calendar },
  { id: "S27", name: "Table", group: "League and match prep", w: 390, h: 844, component: S27Table },
  { id: "S28", name: "Bracket", group: "League and match prep", w: 390, h: 844, component: S28Bracket },
  { id: "S29", name: "Fixture lobby", group: "League and match prep", w: 390, h: 844, component: S29Lobby },
  { id: "S30", name: "Toss", group: "League and match prep", w: 390, h: 844, component: S30Toss },
  { id: "S32", name: "Batting plan", group: "League and match prep", w: 390, h: 844, component: S32Bat },
  { id: "S33", name: "Bowling plan", group: "League and match prep", w: 390, h: 844, component: S33Bowl },
];
