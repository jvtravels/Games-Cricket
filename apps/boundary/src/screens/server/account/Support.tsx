import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { usePrefs } from "../../../prefs";
import { useSession } from "../../../session";
import { ActBtn as Btn, Back, Row } from "../../../ui/parts";

const when = (t: number) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const FAQ: [string, string][] = [
  ["Who decides a match?", "You choose lineup, captain and an approach for each phase. You never control single deliveries. The result comes from the match engine."],
  ["How do auctions end?", "The highest maximum bid wins at the close. Your maximum stays private and is held from your balance while you lead."],
  ["Are CR and Coins linked?", "No. They are separate and cannot be converted or bought."],
  ["Is anything paid?", "No. Boundary is free. Nothing here gives a paid advantage."],
];
export const CATS = ["Bug", "Abuse or cheating", "Other"];

/** s48. Help and problem reports. There is no report endpoint yet, so reports stay on this device and the
 *  screen says so; nothing here pretends to have sent anything. */
export function ServerSupport() {
  const { reports, addReport } = usePrefs();
  const [cat, setCat] = useState(CATS[0]); const [text, setText] = useState(""); const [open, setOpen] = useState<number | null>(null);
  const ok = text.trim().length >= 10;
  return (
    <Phone active="Club" title="Support" sub="Help and reports">
      <Back to="s47" label="Back to settings" />
      {FAQ.map(([q, a], i) => (
        <button key={q} type="button" className="raise" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} style={{ appearance: "none", font: "inherit", color: "inherit", textAlign: "left", boxSizing: "border-box", width: "100%", cursor: "pointer", padding: "12px", display: "grid", gap: 6, minHeight: 48 }}>
          <span style={{ fontWeight: 700 }}>{q}</span>{open === i && <span style={{ fontSize: 13, color: "var(--muted)" }}>{a}</span>}
        </button>
      ))}
      <div className="lbl">Report a problem</div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{CATS.map((c) => <button key={c} type="button" className="chip" aria-pressed={c === cat} onClick={() => setCat(c)} style={{ height: 44, cursor: "pointer", background: c === cat ? "var(--pitch)" : undefined, color: c === cat ? "var(--on-pitch)" : undefined }}>{c}</button>)}</div>
      <label htmlFor="rep" style={{ fontSize: 13, color: "var(--muted)" }}>What happened? (10 characters or more)</label>
      <textarea id="rep" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} rows={4} style={{ width: "100%", boxSizing: "border-box", borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", color: "var(--ink)", padding: 10, fontSize: 16, fontFamily: "inherit" }} />
      <Btn label="Save report" disabled={!ok} onClick={() => { addReport({ t: Date.now(), cat, text: text.trim() }); setText(""); useSession.getState().say("Report saved on this device"); }}>Save report</Btn>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Sending reports is not built yet. Reports are kept on this device only. Do not include passwords.</div>
      {reports.map((r) => <Row key={r.t}><span><b>{r.cat}</b><br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{when(r.t)}, kept on this device</span></span></Row>)}
    </Phone>
  );
}
