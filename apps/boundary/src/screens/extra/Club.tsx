import { useState } from "react";
import { Phone } from "../../ui/kit";
import { navigate } from "../../nav";
import { useGame, standings } from "../../store";
import { usePrefs } from "../../prefs";
import { Btn, Empty, MAX_ROUND, USER_ID, clubName } from "../match/common";
import { Back, Row, Switch } from "./parts";

const when = (t: number) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const sgn = (n: number) => (n > 0 ? "+" : "") + n;

export function Activity() {
  const { ledger, fixtures, clubs, listings } = useGame();
  const mine = fixtures.filter((f) => f.result && (f.home === USER_ID || f.away === USER_ID)).reverse();
  const auctions = listings.filter((l) => l.status !== "live" || l.outbid);
  const empty = !ledger.length && !mine.length && !auctions.length;
  return (
    <Phone active="Club" title="Activity" sub="Wallet, matches and auctions">
      <Back to="club" />
      {empty && <Empty title="Nothing yet" text="Results, auction outcomes and wallet changes appear here." />}
      {mine.length > 0 && <><div className="lbl">Matches</div>{mine.map((f) => {
        const w = f.result!.winner; const res = w === "tie" ? "Tied" : w === USER_ID ? "Won" : "Lost";
        return <Row key={f.round} onClick={() => navigate("s37")} label={`Round ${f.round}, ${res}. Open result`}><span><b>Round {f.round}</b>, {res} vs {clubName(clubs, f.home === USER_ID ? f.away : f.home)}</span><span style={{ color: "var(--pitch-t)" }}>›</span></Row>;
      })}</>}
      {auctions.length > 0 && <><div className="lbl">Auctions</div>{auctions.slice(0, 8).map((l) => (
        <Row key={l.id}><span><b>{l.player.name}</b>, {l.status === "won" ? `won for CR ${l.finalPrice}` : l.status === "live" ? "you were outbid" : l.status === "lost" ? "lost" : "unsold"}</span></Row>
      ))}</>}
      <div className="lbl">Wallet</div>
      {[...ledger].reverse().slice(0, 12).map((e) => (
        <Row key={e.id}><span><b>{e.memo}</b><br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{when(e.t)}</span></span><span className="num" style={{ fontWeight: 800 }}>{e.cur === "CR" ? "CR" : "Coins"} {sgn(e.delta)}</span></Row>
      ))}
    </Phone>
  );
}

export function History() {
  const { fixtures, clubs, round, squad } = useGame();
  const done = fixtures.filter((f) => f.result && (f.home === USER_ID || f.away === USER_ID));
  const w = done.filter((f) => f.result!.winner === USER_ID).length, t = done.filter((f) => f.result!.winner === "tie").length;
  const table = standings(clubs, fixtures); const pos = table.findIndex((r) => r.user) + 1;
  const best = [...squad].sort((a, b) => b.ovr - a.ovr)[0];
  const over = round > MAX_ROUND;
  return (
    <Phone active="Club" title="Club history" sub="Seasons and records">
      <Back to="club" />
      <div className="raise" style={{ padding: 14, display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, textAlign: "center" }}>
        {[["Played", done.length], ["Won", w], ["Lost", done.length - w - t]].map(([l, v]) => <div key={l}><div className="serif num" style={{ fontSize: 30, fontWeight: 800 }}>{v}</div><div style={{ fontSize: 12, color: "var(--muted)" }}>{l}</div></div>)}
      </div>
      <div className="lbl">Seasons</div>
      {over
        ? <Row onClick={() => navigate("s38")} label="Open season result"><span><b>Season 1</b>, finished {pos}{pos === 1 ? "st" : pos === 2 ? "nd" : pos === 3 ? "rd" : "th"}</span><span style={{ color: "var(--pitch-t)" }}>›</span></Row>
        : <Empty title="No finished seasons" text={`Season 1 is in progress, round ${Math.min(round, MAX_ROUND)} of ${MAX_ROUND}.`} />}
      <div className="lbl">Best player</div>
      <Row><span><b>{best.name}</b>, {best.role}</span><span className="num" style={{ fontWeight: 800 }}>{best.ovr}</span></Row>
    </Phone>
  );
}

export function Settings() {
  const p = usePrefs(); const reset = useGame((s) => s.reset); const [ask, setAsk] = useState(false);
  return (
    <Phone active="Club" title="Settings" sub="Saved on this device">
      <Back to="club" />
      <Switch label="Sound" on={p.sound} set={(v) => p.set("sound", v)} hint="Match and auction sounds" />
      <Switch label="Reduce motion" on={p.reduceMotion} set={(v) => p.set("reduceMotion", v)} hint="Turns off animations" />
      <Switch label="Larger text" on={p.largeText} set={(v) => p.set("largeText", v)} hint="Scales the whole app on the web. Phones also follow system text size" />
      <Switch label="Match reminders" on={p.notify} set={(v) => p.set("notify", v)} hint="Needs notifications on the online service" />
      <div className="card" style={{ padding: 12, fontSize: 13, color: "var(--muted)" }}>Text size follows your device setting.</div>
      <div className="lbl">Help and data</div>
      <Row onClick={() => navigate("s48")} label="Open support"><span>Support and reports</span><span style={{ color: "var(--pitch-t)" }}>›</span></Row>
      <Row><span>Export or delete account data</span><span style={{ fontSize: 12, color: "var(--muted)" }}>Needs sign-in online</span></Row>
      {ask
        ? <div className="card" style={{ padding: 12, display: "grid", gap: 8, borderColor: "var(--err)" }}>
            <div style={{ fontWeight: 700 }}>Reset this club?</div><div style={{ fontSize: 13, color: "var(--muted)" }}>This clears the local demo club, squad and wallet on this device. It cannot be undone.</div>
            <div className="row" style={{ gap: 8 }}><Btn kind="s" grow label="Keep club" onClick={() => setAsk(false)}>Keep</Btn><Btn grow label="Reset club" onClick={() => { reset(); navigate("s01"); }}>Reset</Btn></div>
          </div>
        : <Btn kind="s" label="Reset local club" onClick={() => setAsk(true)}>Reset local club</Btn>}
    </Phone>
  );
}

export const FAQ: [string, string][] = [
  ["Who decides a match?", "You choose lineup, captain and an approach for each phase. You never control single deliveries. The result comes from the match engine."],
  ["How do auctions end?", "The highest maximum bid wins at the close. Your maximum stays private and is held from your balance while you lead."],
  ["Are CR and Coins linked?", "No. They are separate and cannot be converted or bought."],
  ["Is anything paid?", "No. Boundary is free. Nothing here gives a paid advantage."],
];
const CATS = ["Bug", "Abuse or cheating", "Other"];
export function Support() {
  const { reports, addReport } = usePrefs(); const [cat, setCat] = useState(CATS[0]); const [text, setText] = useState(""); const [open, setOpen] = useState<number | null>(null);
  const ok = text.trim().length >= 10;
  return (
    <Phone active="Club" title="Support" sub="Help and reports">
      <Back to="club" />
      {FAQ.map(([q, a], i) => (
        <button key={q} type="button" className="raise" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} style={{ appearance:"none" as const, font:"inherit", color:"inherit", textAlign:"left" as const, boxSizing:"border-box" as const, width:"100%", cursor:"pointer", padding: "12px", display: "grid", gap: 6, minHeight: 48 }}>
          <span style={{ fontWeight: 700 }}>{q}</span>{open === i && <span style={{ fontSize: 13, color: "var(--muted)" }}>{a}</span>}
        </button>
      ))}
      <div className="lbl">Report a problem</div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{CATS.map((c) => <button key={c} type="button" className="chip" aria-pressed={c === cat} onClick={() => setCat(c)} style={{ height: 44, cursor: "pointer", background: c === cat ? "var(--pitch)" : undefined, color: c === cat ? "var(--on-pitch)" : undefined }}>{c}</button>)}</div>
      <label htmlFor="rep" style={{ fontSize: 13, color: "var(--muted)" }}>What happened? (10 characters or more)</label>
      <textarea id="rep" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} rows={4} style={{ width: "100%", boxSizing: "border-box", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: 10, fontSize: 16, fontFamily: "inherit" }} />
      <Btn label="Save report" disabled={!ok} onClick={() => { addReport({ t: Date.now(), cat, text: text.trim() }); setText(""); useGame.getState().say("Report saved on this device"); }}>Save report</Btn>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Reports are stored on this device and are sent when you sign in to the online service. Do not include passwords.</div>
      {reports.map((r) => <Row key={r.t}><span><b>{r.cat}</b><br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{when(r.t)}, not sent yet</span></span></Row>)}
    </Phone>
  );
}
