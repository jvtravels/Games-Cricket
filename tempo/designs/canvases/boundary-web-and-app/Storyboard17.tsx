import type { ReactNode } from "react";
import { Bp, Logo, Cr, Coins } from "./kit";
import { Ico } from "./art";

// Element moodboard 1: type, buttons, inputs, selection controls, chips, tabs. Every control shown in its states.
const Sec = ({ t, note, children }: { t: string; note: string; children: ReactNode }) => (
  <section className="raise" style={{ padding: 22, display: "grid", gap: 16, alignContent: "start" }}>
    <div><div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>{t}</div><div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{note}</div></div>
    {children}
  </section>
);
const Cap = ({ children }: { children: ReactNode }) => <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>{children}</div>;
const spin = <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="3" /><path d="M12 3a9 9 0 019 9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></svg>;
const focus = { outline: "3px solid var(--pitch-t)", outlineOffset: 3 } as const;

const Field = ({ label, value, state }: { label: string; value: string; state?: "focus" | "error" | "disabled" }) => (
  <div>
    <div className="lbl" style={{ marginBottom: 6 }}>{label}</div>
    <div className="row" style={{ minHeight: 48, padding: "0 14px", borderRadius: 6, background: state === "disabled" ? "transparent" : "var(--paper)", border: `1.5px ${state === "disabled" ? "dashed" : "solid"} ${state === "error" ? "var(--ball)" : state === "focus" ? "var(--pitch)" : "var(--line)"}`, color: state === "disabled" ? "var(--muted)" : "var(--ink)", boxShadow: state === "focus" ? "0 0 0 3px rgba(61,99,245,.35)" : "none" }}>{value}</div>
    {state === "error" && <div style={{ fontSize: 12, color: "var(--ball-t)", marginTop: 4 }}>That club name is taken. Try another.</div>}
  </div>
);

const Switch = ({ on, off }: { on?: boolean; off?: boolean }) => (
  <span style={{ width: 52, height: 30, borderRadius: 30, background: on ? "var(--pitch)" : "var(--field)", border: "1.5px solid " + (on ? "var(--pitch)" : "var(--line)"), position: "relative", display: "inline-block", opacity: off ? 0.45 : 1 }}>
    <span style={{ position: "absolute", top: 3, left: on ? 25 : 3, width: 22, height: 22, borderRadius: 22, background: on ? "#fff" : "var(--muted)" }} />
  </span>
);

export default function ElementsOne() {
  return (
    <Bp style={{ width: 1280, padding: 40, display: "grid", gap: 20 }}>
      <div className="row" style={{ justifyContent: "space-between" }}><Logo /><span className="chip gate">Moodboard, candidate</span></div>
      <div className="serif" style={{ fontSize: 38, fontWeight: 800 }}>Elements: type, buttons, inputs, chips</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <Sec t="Type scale" note="Condensed grotesque for scores and headings, system sans for reading, tabular numerals for every figure.">
          <div className="serif num" style={{ fontSize: 64, fontWeight: 800, lineHeight: 1 }}>112/4</div>
          <div className="serif" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>Marlow XI won by 6 wickets</div>
          <div className="serif" style={{ fontSize: 24, fontWeight: 800 }}>Plan over 15</div>
          <div className="serif" style={{ fontSize: 19, fontWeight: 800 }}>Sami Karlsen, fast bowler</div>
          <div style={{ fontSize: 15, maxWidth: 520 }}>Body text at 15 px. Auctions close two hours after the first bid. If you miss an over decision, your saved policy plays.</div>
          <div style={{ fontSize: 13, color: "var(--muted)" }}>Secondary text at 13 px for hints and timestamps.</div>
          <div className="row" style={{ gap: 18 }}><span className="num" style={{ fontSize: 15 }}>10.18  168/4  CR 1,250</span><span style={{ color: "var(--pitch-t)", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>Text link</span></div>
          <Cap>Minimum 15 px body, 12 px only for captions, scales with the system font setting.</Cap>
        </Sec>
        <Sec t="Buttons" note="One primary per screen. Every state has a visible change that does not rely on colour alone.">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            <div><span className="btn p" style={{ width: "100%" }}>Place bid</span><Cap>Default</Cap></div>
            <div><span className="btn p" style={{ width: "100%", background: "#2C47B8", transform: "scale(.98)" }}>Place bid</span><Cap>Pressed</Cap></div>
            <div><span className="btn p" style={{ width: "100%", ...focus }}>Place bid</span><Cap>Keyboard focus</Cap></div>
            <div><span className="btn p" style={{ width: "100%", opacity: .45 }}>Place bid</span><Cap>Disabled, with a reason below</Cap></div>
            <div><span className="btn p" style={{ width: "100%" }}>{spin}Sending</span><Cap>Loading, blocks double tap</Cap></div>
            <div><span className="btn p" style={{ width: "100%", minHeight: 56, fontSize: 17 }}>Confirm plan</span><Cap>Large, live decisions</Cap></div>
            <div><span className="btn s" style={{ width: "100%" }}>Save for later</span><Cap>Secondary</Cap></div>
            <div><span className="btn g" style={{ width: "100%" }}>Cancel</span><Cap>Text action</Cap></div>
            <div><span className="btn" style={{ width: "100%", background: "var(--bail)", color: "#2A1C00" }}><Ico n="coin" size={18} />Spend Coins</span><Cap>Amber, Coins spend only</Cap></div>
            <div><span className="btn s" style={{ width: "100%", borderColor: "var(--ball)", color: "var(--ball-t)" }}>Release player</span><Cap>Destructive, outlined, asks twice</Cap></div>
            <div><span className="btn s" style={{ width: "100%", borderStyle: "dashed", color: "var(--muted)" }}><Ico n="lock" size={18} />Pilot only</span><Cap>Feature flag off</Cap></div>
            <div><span className="btn s" style={{ width: 48, padding: 0 }} aria-label="Notifications"><Ico n="bell" size={22} /></span><Cap>Icon, 48 px target</Cap></div>
          </div>
        </Sec>
        <Sec t="Inputs" note="Label above, 48 px field, error text says how to fix it.">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <Field label="Club name" value="Marlow XI" />
            <Field label="Club name, focused" value="Marlow X" state="focus" />
            <Field label="Club name, error" value="Harbour Hawks" state="error" />
            <Field label="Club name, locked" value="Marlow XI" state="disabled" />
          </div>
          <div>
            <div className="lbl" style={{ marginBottom: 6 }}>Your maximum bid (stays private)</div>
            <div className="row" style={{ gap: 10 }}>
              <span className="btn s" style={{ width: 48, padding: 0 }} aria-label="Lower by 5">−5</span>
              <div className="serif num" style={{ flex: 1, textAlign: "center", fontSize: 34, fontWeight: 800 }}>CR 63</div>
              <span className="btn s" style={{ width: 48, padding: 0 }} aria-label="Raise by 5">+5</span>
            </div>
            <Cap>Stepper for bids: increments of 5, never typed blind.</Cap>
          </div>
        </Sec>
        <Sec t="Selection and tabs" note="Segmented controls, toggles, checks and the five tabs.">
          <div className="row" style={{ gap: 0, borderRadius: 6, border: "1.5px solid var(--line)", overflow: "hidden", width: "fit-content" }}>{["Defend", "Balanced", "Attack"].map((x, i) => <span key={x} className="row" style={{ minHeight: 48, padding: "0 24px", fontWeight: 700, background: i === 2 ? "var(--pitch)" : "transparent", color: i === 2 ? "var(--on-pitch)" : "var(--ink)", borderLeft: i ? "1.5px solid var(--line)" : 0 }}>{x}</span>)}</div>
          <div className="row" style={{ gap: 26 }}>
            <div className="row" style={{ gap: 10 }}><Switch on /><span>Match alerts on</span></div>
            <div className="row" style={{ gap: 10 }}><Switch /><span>Off</span></div>
            <div className="row" style={{ gap: 10 }}><Switch off /><span style={{ color: "var(--muted)" }}>Locked</span></div>
          </div>
          <div className="row" style={{ gap: 26 }}>
            {[["Selected", true], ["Not selected", false]].map(([l, on]) => <div key={String(l)} className="row" style={{ gap: 10 }}><span style={{ width: 24, height: 24, borderRadius: 6, border: "1.5px solid " + (on ? "var(--pitch)" : "var(--line)"), background: on ? "var(--pitch)" : "transparent", display: "grid", placeItems: "center", color: "#fff" }}>{on && <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M2 7l3.5 3.500L12 3.500" fill="none" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>{l}</div>)}
          </div>
          <nav className="row" style={{ justifyContent: "space-around", background: "var(--card)", border: "1px solid var(--line)", borderRadius: 6, height: 68 }} aria-label="Tab bar sample">
            {[["Home", "ball"], ["Market", "gavel"], ["Squad", "bat"], ["Leagues", "trophy"], ["Club", "shield"]].map(([t, ic], i) => <div key={t} style={{ display: "grid", justifyItems: "center", gap: 2, fontSize: 11, fontWeight: 700, color: i === 2 ? "var(--pitch-t)" : "var(--muted)" }}><div style={{ padding: "3px 14px", borderRadius: 6, background: i === 2 ? "var(--field)" : "transparent" }}><Ico n={ic} size={22} /></div>{t}</div>)}
          </nav>
          <Cap>Active tab is shown by a filled pill and brighter label, not only colour.</Cap>
        </Sec>
        <Sec t="Chips and status" note="Short, plain words. Dashed border means unavailable or pilot.">
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <span className="chip live">Live, over 14.3</span><span className="chip warn num">Locks 0:14</span><span className="chip gate">Pilot</span>
            <span className="chip" style={{ background: "var(--pitch)", borderColor: "var(--pitch)", color: "#fff" }}>You are winning</span>
            <span className="chip" style={{ background: "#3B1D18", borderColor: "transparent", color: "var(--ball-t)" }}>You were outbid</span>
            <span className="chip">Closing soon</span><span className="chip">Elite</span>
          </div>
          <div className="row" style={{ gap: 10 }}><Cr v="400" big /><Coins v="250" big /></div>
          <Cap>Two currencies never share a chip: cobalt square for CR, amber round for Coins.</Cap>
        </Sec>
        <Sec t="Icons" note="24 grid, 1.75 stroke, round caps. Always paired with a label unless inside a 48 px target with an aria-label.">
          <div className="row" style={{ gap: 18, flexWrap: "wrap" }}>{["ball", "stumps", "bat", "gavel", "clock", "swap", "coin", "credit", "shield", "trophy", "chart", "bell", "lock", "user", "train", "scout"].map((n) => <div key={n} style={{ display: "grid", justifyItems: "center", gap: 4, width: 62 }}><span style={{ width: 48, height: 48, borderRadius: 6, background: "var(--paper)", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: "var(--pitch-x)" }}><Ico n={n} size={26} /></span><span style={{ fontSize: 11, color: "var(--muted)" }}>{n}</span></div>)}</div>
        </Sec>
      </div>
    </Bp>
  );
}
