import { Bp, Logo, Cr, Coins } from "./kit";

// Style guide for "Floodlight", second pass.
export default function StyleGuide() {
  const sw = [["Ink", "#0B0C12"], ["Panel", "#14161F"], ["Text", "#F2F4FA"], ["Cobalt (primary)", "#3D63F5"], ["Cobalt text", "#8FB0FF"], ["Amber (Coins, seams)", "#FFB020"], ["Coral (live only)", "#D93A26"], ["Hero blue", "#1B2557"]];
  return (
    <Bp style={{ width: 900, padding: 40, display: "grid", gap: 28 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><Logo /><span className="chip gate">Candidate, pending approval</span></div>
      <div>
        <div className="lbl">Colour, eight values</div>
        <div className="row" style={{ gap: 10, marginTop: 8, flexWrap: "wrap" }}>{sw.map(([n, c]) => <div key={n} style={{ width: 112 }}><div style={{ height: 64, borderRadius: 12, background: c, border: "1px solid var(--line)" }} /><div style={{ fontSize: 12, fontWeight: 700, marginTop: 4 }}>{n}</div><div className="num" style={{ fontSize: 11, color: "var(--muted)" }}>{c}</div></div>)}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28 }}>
        <div><div className="lbl">Type</div><div className="serif" style={{ fontSize: 56, fontWeight: 800 }}>112/4 after 14.3</div><div className="serif" style={{ fontSize: 22, fontWeight: 800 }}>Section title</div><div style={{ fontSize: 15 }}>Body text in system sans, 15 px minimum. Scores and headings use a condensed grotesque.</div><div className="div" style={{ margin: "10px 0" }} /><div className="num" style={{ fontSize: 15 }}>Figures use tabular numerals: 112/4, 10.18</div></div>
        <div style={{ display: "grid", gap: 10, alignContent: "start" }}><div className="lbl">Actions</div><span className="btn p">Primary action</span><span className="btn s">Secondary</span><span className="btn g">Text action</span><div className="row" style={{ gap: 8 }}><span className="chip live">Live</span><span className="chip warn">Locks 0:14</span><span className="chip gate">Pilot</span></div></div>
      </div>
      <div><div className="lbl" style={{ marginBottom: 8 }}>Two currencies, never mixed</div><div className="row" style={{ gap: 10 }}><Cr v="400" big /><Coins v="250" big /></div></div>
      <div style={{ fontSize: 13, color: "var(--muted)" }}>Rules: every state has a text label, not colour alone, targets at least 48 px, contrast at least 4.5:1, motion respects reduced-motion, original artwork only.</div>
    </Bp>
  );
}
