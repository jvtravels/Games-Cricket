import type { CSSProperties, ReactNode } from "react";
import { Phone } from "./kit";
import { Ico } from "./art";
import { Portrait, tierOf } from "./game";
import { Trophy3, Bat3, Ball3 } from "./art3d";

/* Squad and league setup: S18 S19 S20 S54 S22 S23 S24. UI-only, fictional data. */

type P = { n: string; r: string; ovr: number };
const XI: P[] = [
  { n: "Aarav Nandal", r: "Opener", ovr: 78 },
  { n: "Kofi Mensah", r: "Anchor", ovr: 75 },
  { n: "Rohan Tiwari", r: "Middle order", ovr: 72 },
  { n: "Mateo Salgado", r: "Finisher", ovr: 74 },
  { n: "Idris Bakr", r: "Wicketkeeper", ovr: 71 },
  { n: "Lukas Brandt", r: "All-rounder", ovr: 73 },
  { n: "Bram Voss", r: "All-rounder", ovr: 73 },
  { n: "Tomas Vela", r: "Spinner", ovr: 70 },
  { n: "Dara Okonjo", r: "Spinner", ovr: 71 },
  { n: "Sami Karlsen", r: "Fast bowler", ovr: 77 },
  { n: "Ravi Menon", r: "Fast bowler", ovr: 72 },
];
const byName = (n: string) => XI.find((p) => p.n === n)!;
const surname = (n: string) => n.split(" ").slice(1).join(" ");

/* Original shield crest with initials. Cobalt family only. */
export const CREST_PAL: [string, string][] = [["#3D63F5", "#FFFFFF"], ["#233A9E", "#FFFFFF"], ["#F2F4FA", "#14183A"], ["#1B2557", "#8FB0FF"], ["#5B7BFF", "#0B0C12"], ["#2C47B8", "#FFFFFF"]];
export const Crest = ({ n, size = 40, tone = 0 }: { n: string; size?: number; tone?: number }) => {
  const [bg, fg] = CREST_PAL[tone % CREST_PAL.length];
  const ini = n.split(" ").slice(0, 2).map((w) => w[0]).join("");
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 44 48" role="img" aria-label={`${n} crest`} style={{ flex: "none", display: "block" }}>
      <path d="M22 2l18 6v14c0 12-8 20-18 24C12 42 4 34 4 22V8z" fill={bg} stroke="rgba(255,255,255,.35)" strokeWidth="1.2" />
      <path d="M22 6l14 4.600V22c0 9.500-6 16-14 19.500C14 38 8 31.500 8 22V10.600z" fill="none" stroke={fg} strokeOpacity=".45" strokeWidth="1" strokeDasharray="2.500 2.500" />
      <text x="22" y="29" textAnchor="middle" fontSize="17" fontWeight="800" fill={fg} style={{ fontFamily: '"Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif' }}>{ini}</text>
    </svg>
  );
};

const Back = ({ label = "Back" }: { label?: string }) => (
  <div className="row" style={{ minHeight: 44, gap: 6, color: "var(--pitch-t)", fontWeight: 700, fontSize: 15 }} role="button" aria-label={label}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
    {label}
  </div>
);

const Arrow = ({ up, label, off }: { up: boolean; label: string; off?: boolean }) => (
  <span
    role="button"
    aria-label={label}
    aria-disabled={off}
    style={{ width: 38, height: 32, borderRadius: 6, border: "1px solid var(--line)", background: "var(--field)", display: "grid", placeItems: "center", color: off ? "var(--line)" : "var(--ink)", flex: "none" }}
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
    </svg>
  </span>
);

const Notice = ({ icon, tone, title, body }: { icon: string; tone: "warn" | "err" | "info"; title: string; body: string }) => (
  <div
    className="card row"
    style={{
      padding: "10px 12px",
      gap: 10,
      alignItems: "flex-start",
      borderColor: tone === "warn" ? "var(--pitch)" : tone === "err" ? "var(--err)" : "var(--line)",
      borderStyle: tone === "info" ? "dashed" : "solid",
    }}
  >
    <span style={{ color: tone === "err" ? "var(--err)" : "var(--pitch-t)", marginTop: 1, flex: "none" }}><Ico n={icon} size={20} /></span>
    <div style={{ flex: 1 }}>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>{body}</div>
    </div>
  </div>
);

/* Segmented control. Selected segment is cobalt with white text; every option has a text label. */
const SegC = ({ items, on, h = 44 }: { items: readonly string[]; on: number; h?: number }) => (
  <div className="row" role="radiogroup" style={{ gap: 4, padding: 4, background: "var(--field)", borderRadius: 6 }}>
    {items.map((x, i) => (
      <span
        key={x}
        role="radio"
        aria-checked={i === on}
        style={{ flex: 1, height: h - 8, display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 700, fontSize: 14, background: i === on ? "var(--pitch)" : "transparent", color: i === on ? "var(--on-pitch)" : "var(--ink)", whiteSpace: "nowrap" }}
      >
        {x}
      </span>
    ))}
  </div>
);

const Field = ({ l, children }: { l: string; children: ReactNode }) => (
  <div style={{ display: "grid", gap: 6 }}>
    <div className="lbl">{l}</div>
    {children}
  </div>
);

const Toggle = ({ on }: { on: boolean }) => (
  <span className="row" style={{ gap: 8, flex: "none" }}>
    <span style={{ fontSize: 12, fontWeight: 700, color: on ? "var(--pitch-t)" : "var(--muted)" }}>{on ? "On" : "Off"}</span>
    <span aria-hidden style={{ width: 44, height: 26, borderRadius: 26, background: on ? "var(--pitch)" : "var(--chip2)", position: "relative", display: "block" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 20, height: 20, borderRadius: 20, background: "#fff" }} />
    </span>
  </span>
);

const Input = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="card row" style={{ height: 52, padding: "0 14px", justifyContent: "space-between", gap: 10, ...style }}>{children}</div>
);

const OvrBadge = ({ ovr, s = 30 }: { ovr: number; s?: number }) => {
  const t = tierOf(ovr);
  return <span className="serif num" aria-label={`Rating ${ovr}, ${t.name}`} style={{ width: s, height: s, borderRadius: 6, background: t.c, color: t.ink, display: "grid", placeItems: "center", fontSize: s * 0.58, fontWeight: 800, flex: "none" }}>{ovr}</span>;
};

/* ---------- S18 /squad/lineup ---------- */
const Slot = ({ p, empty, label }: { p?: P; empty?: boolean; label?: string }) => (
  <div style={{ width: 78, display: "grid", justifyItems: "center", gap: 3 }} aria-label={empty ? `Empty slot: ${label}` : `${p!.n}, ${p!.r}`}>
    {empty ? (
      <span style={{ width: 52, height: 52, borderRadius: 52, border: "2px dashed var(--pitch-t)", display: "grid", placeItems: "center", color: "var(--pitch-t)", background: "rgba(11,12,18,.5)" }}><Ico n="user" size={24} /></span>
    ) : (
      <span style={{ position: "relative", display: "block", width: 52, height: 52 }}>
        <span style={{ display: "block", borderRadius: 52, overflow: "hidden", border: "2px solid var(--pitch-t)", width: 52, height: 52 }}><Portrait n={p!.n} size={48} /></span>
        <span className="serif num" style={{ position: "absolute", right: -6, bottom: -2, minWidth: 22, height: 20, padding: "0 4px", borderRadius: 6, background: tierOf(p!.ovr).c, color: tierOf(p!.ovr).ink, fontSize: 13, fontWeight: 800, display: "grid", placeItems: "center", border: "1.5px solid #0B0C12" }}>{p!.ovr}</span>
      </span>
    )}
    <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.1, color: empty ? "var(--pitch-t)" : "var(--ink)", whiteSpace: "nowrap" }}>{empty ? label : surname(p!.n)}</span>
  </div>
);

export function S18Lineup() {
  const bench = ["Idris Bakr", "Nico Valdés", "Joel Achebe", "Hugo Marek", "Eli Sarkar"];
  const rowStyle: CSSProperties = { display: "flex", justifyContent: "space-around", position: "relative" };
  return (
    <Phone active="" noTabs title="Lineup" sub="Marlow XI, version 14">
      <Back label="Back to squad" />
      <div className="card row" style={{ padding: "10px 12px", gap: 10, alignItems: "flex-start", borderColor: "var(--err)", background: "var(--err-bg)" }} role="alert">
        <span style={{ color: "var(--err)", flex: "none" }}><Ico n="lock" size={20} /></span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Needs a wicketkeeper</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>The XI needs one keeper and at least 5 bowlers. Bowlers: 6 ready, enough. Keeper: none yet.</div>
        </div>
      </div>
      <div style={{ borderRadius: 6, padding: "12px 6px 10px", display: "grid", gap: 14, background: "radial-gradient(ellipse at 50% 45%, #27377F 0%, #141B45 75%)", border: "1px dashed var(--seam-soft)" }} aria-label="Starting XI, 11 slots, 10 filled">
        <div style={{ ...rowStyle }}>{["Aarav Nandal", "Kofi Mensah", "Rohan Tiwari", "Mateo Salgado"].map((n) => <Slot key={n} p={byName(n)} />)}</div>
        <div style={{ ...rowStyle }}>
          <Slot empty label="Keeper" />
          <Slot p={byName("Lukas Brandt")} />
          <Slot p={byName("Bram Voss")} />
        </div>
        <div style={{ ...rowStyle }}>{["Tomas Vela", "Dara Okonjo", "Sami Karlsen", "Ravi Menon"].map((n) => <Slot key={n} p={byName(n)} />)}</div>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Impact bench, five nominees</span>
        <span className="chip num">5 of 5</span>
      </div>
      <div className="row" style={{ gap: 6, justifyContent: "space-between" }}>
        {bench.map((n) => (
          <div key={n} className="raise" style={{ width: 62, padding: "6px 0 5px", display: "grid", justifyItems: "center", gap: 3 }} aria-label={`Bench: ${n}`}>
            <Portrait n={n} size={40} round />
            <span style={{ fontSize: 12, fontWeight: 700 }}>{surname(n)}</span>
          </div>
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <div className="row" style={{ gap: 8, fontSize: 12, fontWeight: 700, color: "var(--ink)", justifyContent: "center" }}>
        <Ico n="lock" size={16} />Save is off: add a wicketkeeper to the XI
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="btn s" style={{ flex: 1 }}>Reload latest</span>
        <span className="btn p" style={{ flex: 1.3, opacity: 0.45 }} role="button" aria-disabled="true">Save lineup</span>
      </div>
    </Phone>
  );
}

/* ---------- S19 /squad/order ---------- */
export function S19Order() {
  const order = ["Aarav Nandal", "Kofi Mensah", "Rohan Tiwari", "Mateo Salgado", "Lukas Brandt", "Idris Bakr", "Bram Voss", "Tomas Vela", "Sami Karlsen", "Dara Okonjo", "Ravi Menon"].map(byName);
  return (
    <Phone active="" noTabs title="Batting order" sub="Edits kept on this device until saved">
      <Back label="Back to squad" />
      <div className="card row" style={{ padding: "8px 12px", gap: 10, borderColor: "var(--err)", alignItems: "flex-start" }} role="alert">
        <span style={{ color: "var(--err)", flex: "none" }}><Ico n="lock" size={20} /></span>
        <div style={{ fontSize: 12, color: "var(--muted)" }}><b style={{ fontSize: 14, color: "var(--ink)" }}>Server refused the order</b><br />Each of the 11 must appear once. Your edits are still here.</div>
      </div>
      <div className="raise" style={{ padding: "0 8px" }}>
        {order.map((p, i) => {
          const moved = p.n === "Lukas Brandt";
          return (
            <div key={p.n} className="row" style={{ height: 43, gap: 8, borderTop: i ? "1px solid var(--line)" : "none" }}>
              <span className="serif num" style={{ width: 22, fontSize: 18, fontWeight: 800, color: moved ? "var(--pitch-x)" : "var(--pitch-t)", textAlign: "center" }}>{i + 1}</span>
              <Portrait n={p.n} size={32} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="serif" style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.n}</div>
                <div style={{ fontSize: 12, fontWeight: moved ? 700 : 400, color: moved ? "var(--ink)" : "var(--muted)", lineHeight: 1.1 }}>{moved ? "Moved up 1" : p.r}</div>
              </div>
              <OvrBadge ovr={p.ovr} s={28} />
              <Arrow up label={`Move ${p.n} up`} off={i === 0} />
              <Arrow up={false} label={`Move ${p.n} down`} off={i === 10} />
            </div>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="chip warn">Unsaved, 2 moves</span>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>Buttons move one place at a time</span>
      </div>
      <div className="row" style={{ gap: 8, marginTop: "auto" }}>
        <span className="btn s" style={{ flex: 1 }}>Reset</span>
        <span className="btn p" style={{ flex: 2 }}>Save order</span>
      </div>
    </Phone>
  );
}

const PlanBlock = ({ art, title, items, on, desc }: { art: ReactNode; title: string; items: readonly string[]; on: number; desc: string }) => (
  <div className="raise" style={{ padding: 12, display: "grid", gap: 10 }}>
    <div className="row" style={{ gap: 10 }}>
      {art}
      <div style={{ flex: 1 }}>
        <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>Chosen: {items[on]}</div>
      </div>
    </div>
    <SegC items={items} on={on} />
    <div style={{ fontSize: 13, color: "var(--ink)" }}>{desc}</div>
  </div>
);

/* ---------- S20 /squad/plan ---------- */
export function S20Plan() {
  return (
    <Phone active="" noTabs title="Match plan" sub="Saved policy for every match">
      <Back label="Back to squad" />
      <PlanBlock art={<Bat3 size={48} />} title="Batting mode" items={["Build", "Balanced", "Attack"]} on={0} desc="Anchor to over 12, then attack." />
      <PlanBlock art={<Ball3 size={48} />} title="Bowling mode" items={["Spin first", "Balanced", "Pace first"]} on={0} desc="Spinners take overs 7 to 15 first." />
      <div className="raise" style={{ padding: 12, display: "grid", gap: 10 }}>
        <div className="row" style={{ gap: 10 }}>
          <span style={{ width: 48, height: 48, borderRadius: 6, background: "var(--pitch-d)", display: "grid", placeItems: "center", color: "var(--pitch-x)", flex: "none" }}><Ico n="swap" size={26} /></span>
          <div style={{ flex: 1 }}>
            <div className="serif" style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>Impact substitute</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>One swap from your five nominees</div>
          </div>
        </div>
        <SegC items={["Auto", "Manual"]} on={0} />
        <div style={{ fontSize: 13 }}>Auto swaps at an over boundary. Manual waits for you.</div>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>If you miss a decision, the saved plan plays at the over boundary. You never control single deliveries.</div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="chip num">Saved 18:42, version 9</span>
        <span className="chip gate">Server time</span>
      </div>
      <span className="btn p" style={{ marginTop: "auto" }}>Save plan</span>
    </Phone>
  );
}

const CaptainRole = ({ role, p, glow }: { role: string; p: P; glow?: boolean }) => (
  <div className={glow ? "raise glow" : "raise"} style={{ flex: 1, padding: 10, display: "flex", gap: 10, alignItems: "center", minWidth: 0 }} aria-label={`${role}: ${p.n}`}>
    <span style={{ position: "relative", display: "block", width: 46, height: 46, flex: "none" }}>
      <Portrait n={p.n} size={46} round />
      <span className="serif" style={{ position: "absolute", right: -6, bottom: -4, minWidth: 26, height: 22, padding: "0 5px", borderRadius: 6, background: "var(--pitch)", color: "#fff", fontSize: 14, fontWeight: 800, display: "grid", placeItems: "center", border: "1.5px solid #0B0C12" }}>{role === "Captain" ? "C" : "VC"}</span>
    </span>
    <div style={{ minWidth: 0 }}>
      <div className="lbl">{role}</div>
      <div className="serif" style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.1 }}>{p.n}</div>
    </div>
  </div>
);

const CaptainPick = ({ p, on, role, dis }: { p: P; on: boolean; role: string; dis: boolean }) => (
  <span
    role="radio"
    aria-checked={on}
    aria-disabled={dis}
    aria-label={`${role}: ${p.n}${dis ? " unavailable" : ""}`}
    style={{ width: 48, height: 30, borderRadius: 6, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, background: on ? "var(--pitch)" : "transparent", color: on ? "var(--on-pitch)" : dis ? "var(--muted)" : "var(--pitch-t)", border: on ? "1px solid var(--pitch)" : `1px ${dis ? "dashed" : "solid"} var(--line)` }}
  >
    {role === "Captain" ? "C" : "VC"}
  </span>
);

/* ---------- S54 /squad/captain ---------- */
export function S54Captain() {
  const cap = "Kofi Mensah";
  const vice = "Lukas Brandt";
  const out = "Tomas Vela";
  return (
    <Phone active="" noTabs title="Captaincy" sub="Choose from your XI">
      <Back label="Back to squad" />
      <div className="row" style={{ gap: 8 }}>
        <CaptainRole role="Captain" p={byName(cap)} glow />
        <CaptainRole role="Vice-captain" p={byName(vice)} />
      </div>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span className="chip warn"><Ico n="lock" size={14} />Locks at first ball</span>
        <span className="chip gate">Proposed for engine v4</span>
      </div>
      <div className="raise" style={{ padding: "0 8px" }}>
        {XI.map((p, i) => (
          <div key={p.n} className="row" style={{ height: 39, gap: 8, borderTop: i ? "1px solid var(--line)" : "none" }}>
            <Portrait n={p.n} size={28} round />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.1, whiteSpace: "nowrap" }}>{p.n}</div>
              <div style={{ fontSize: 12, lineHeight: 1.1, fontWeight: p.n === out ? 700 : 400, color: p.n === out ? "var(--ink)" : "var(--muted)" }}>{p.n === out ? "Impact out, cannot lead" : p.r}</div>
            </div>
            <CaptainPick p={p} on={p.n === cap} role="Captain" dis={p.n === out || p.n === vice} />
            <CaptainPick p={p} on={p.n === vice} role="Vice-captain" dis={p.n === out || p.n === cap} />
          </div>
        ))}
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)" }}>Captain and vice must differ. Edits stay open until the first ball.</div>
      <span className="btn p" style={{ marginTop: "auto" }}>Save captaincy</span>
    </Phone>
  );
}

/* ---------- S22 /leagues/discover ---------- */
type Room = { n: string; cap: number; of: number; cad: string; state: "open" | "full" | "gate"; clubs: string[] };
const ROOMS: Room[] = [
  { n: "Harbour Sunday Cup", cap: 8, of: 6, cad: "One fixture a day, 19:00, Singapore", state: "open", clubs: ["Harbour Hawks", "Eastside Comets", "Kestrel Park"] },
  { n: "Northgate Open", cap: 10, of: 10, cad: "Two fixtures a day, 18:00, London", state: "full", clubs: ["Northgate Rovers", "Dunmore Ironclads", "Marlow Bay"] },
  { n: "Kestrel Weekend Six", cap: 6, of: 3, cad: "One fixture a day, 20:30, Kolkata", state: "open", clubs: ["Kestrel Park", "Tidewater Kings", "Ashgrove XI"] },
  { n: "Dunmore Veterans", cap: 4, of: 2, cad: "One fixture a day, 21:00, Nairobi", state: "gate", clubs: ["Dunmore Ironclads", "Veldt Lions"] },
];
const CrestStack = ({ clubs }: { clubs: string[] }) => (
  <span className="row" style={{ flex: "none" }} aria-label={`Clubs: ${clubs.join(", ")}`}>
    {clubs.map((c, i) => <span key={c} style={{ marginLeft: i ? -10 : 0, display: "block" }}><Crest n={c} size={30} tone={i + c.length} /></span>)}
  </span>
);
export function S22Discover() {
  return (
    <Phone active="Leagues" title="Find a league" sub="Public rooms, updated 9 seconds ago">
      <div className="row" style={{ gap: 8, overflow: "hidden" }}>
        {["All sizes", "Evening", "Has space", "My zone"].map((f, i) => (
          <span key={f} className="chip" style={{ height: 34, flex: "none", background: i === 2 ? "var(--pitch)" : "var(--card)", color: i === 2 ? "var(--on-pitch)" : "var(--ink)", borderColor: i === 2 ? "var(--pitch)" : "var(--line)" }} role="checkbox" aria-checked={i === 2}>{f}</span>
        ))}
      </div>
      {ROOMS.map((r) => (
        <div key={r.n} className={r.state === "open" && r.n.startsWith("Harbour") ? "raise glow" : "raise"} style={{ padding: 10, display: "grid", gap: 8, opacity: r.state === "full" ? 0.85 : 1 }}>
          <div className="row" style={{ gap: 10 }}>
            <span style={{ flex: "none", opacity: r.state === "open" ? 1 : 0.6 }}><Trophy3 size={44} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="serif" style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.1 }}>{r.n}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{r.cad}</div>
            </div>
            <span className="chip num" style={{ flex: "none" }}>{r.of} of {r.cap}</span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <CrestStack clubs={r.clubs} />
            <div style={{ flex: 1, fontSize: 12, color: r.state === "gate" ? "var(--pitch-t)" : "var(--muted)" }}>
              {r.state === "gate" ? "Needs 16 players, you have 14" : r.state === "full" ? "Free entry, room filled while you looked" : `Free entry, ${r.cap - r.of} places left`}
            </div>
            <span className={r.state === "open" ? "btn p" : "btn s"} style={{ minHeight: 44, padding: "0 16px", flex: "none", opacity: r.state === "open" ? 1 : 0.6 }} aria-disabled={r.state !== "open"}>
              {r.state === "full" ? "Full" : r.state === "gate" ? "Not eligible" : "Join"}
            </span>
          </div>
        </div>
      ))}
      <div className="row" style={{ gap: 6, fontSize: 12, color: "var(--muted)" }}>
        <Ico n="lock" size={16} />Private leagues are hidden. Use an invite code instead.
      </div>
    </Phone>
  );
}

/* ---------- S23 /leagues/create ---------- */
export function S23Create() {
  return (
    <Phone active="" noTabs title="Create a league" sub="You become the commissioner">
      <Back label="Back to leagues" />
      <Field l="League name">
        <Input>
          <Crest n="Marlow Monsoon" size={30} tone={3} />
          <span style={{ fontWeight: 700, flex: 1 }}>Marlow Monsoon League</span>
          <span className="num" style={{ fontSize: 12, color: "var(--muted)" }}>21 of 40</span>
        </Input>
      </Field>
      <Field l="Clubs in the room"><SegC items={["4", "6", "8", "10"]} on={2} /></Field>
      <Field l="Cadence"><SegC items={["1 a day", "2 a day", "Weekly"]} on={0} /></Field>
      <Field l="Visibility"><SegC items={["Public", "Private"]} on={1} /></Field>
      <div className="raise row" style={{ padding: "0 14px", minHeight: 52, justifyContent: "space-between" }}>
        <div><div style={{ fontWeight: 700, fontSize: 14 }}>Playoff finals</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Top four play off after the round robin</div></div>
        <Toggle on />
      </div>
      <div className="card row" style={{ padding: 12, gap: 12, background: "var(--pitch-d)", borderColor: "var(--pitch-d)" }}>
        <Trophy3 size={64} />
        <div style={{ flex: 1 }}>
          <div className="lbl" style={{ color: "var(--pitch-x)" }}>Schedule preview</div>
          <div className="serif num" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>28 fixtures</div>
          <div style={{ fontSize: 12, color: "var(--pitch-x)" }}>8 clubs play each other once. About 4 weeks at one a day, plus playoffs.</div>
        </div>
      </div>
      <div className="raise row" style={{ padding: "0 14px", minHeight: 52, justifyContent: "space-between", gap: 8 }}>
        <div><div style={{ fontWeight: 700, fontSize: 14 }}>Entry</div><div style={{ fontSize: 12, color: "var(--muted)" }}>Joining fees are off for now</div></div>
        <span className="chip gate">Free entry, flag off</span>
      </div>
      <span className="btn p" style={{ marginTop: "auto" }}>Create league</span>
    </Phone>
  );
}

/* ---------- S24 /seasons/[id]/invite ---------- */
export function S24Invite() {
  const members = [
    { n: "Marlow XI", m: "Hari K, you", c: true },
    { n: "Harbour Hawks", m: "Neha R", c: false },
    { n: "Kestrel Park", m: "Amara L", c: false },
    { n: "Eastside Comets", m: "Tobias W", c: false },
    { n: "Dunmore Ironclads", m: "Piet H", c: false },
  ];
  return (
    <Phone active="" noTabs title="Invite clubs" sub="Marlow Monsoon League, private">
      <Back label="Back to league" />
      <div className="card" style={{ padding: 14, display: "grid", gap: 10, justifyItems: "center", background: "var(--pitch-d)", borderColor: "var(--pitch-d)" }}>
        <div className="row" style={{ gap: 10 }}>
          <Trophy3 size={52} />
          <div>
            <div className="lbl" style={{ color: "var(--pitch-x)" }}>Invite code</div>
            <span className="serif num" style={{ fontSize: 38, fontWeight: 800, lineHeight: 1 }} aria-label="Invite code M R L W 7 K 4 Q">MRLW-7K4Q</span>
          </div>
        </div>
        <div className="row" style={{ gap: 8, width: "100%" }}>
          <span className="btn p" style={{ flex: 1, minHeight: 44 }}>Share code</span>
          <span className="btn s" style={{ flex: 1, minHeight: 44, color: "#fff", borderColor: "var(--pitch-x)" }}>Copy</span>
        </div>
        <span className="chip warn num">Expires in 47 h 12 m</span>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="serif" style={{ fontSize: 18, fontWeight: 800 }}>Clubs in the room</span>
        <span className="chip num">5 of 8</span>
      </div>
      <div className="raise" style={{ padding: "2px 12px" }}>
        {members.map((p, i) => (
          <div key={p.n} className="row" style={{ height: 48, gap: 10, borderTop: i ? "1px solid var(--line)" : "none" }}>
            <Crest n={p.n} size={28} tone={i} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.2 }}>{p.n}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{p.m}</div>
            </div>
            {p.c ? <span className="chip" style={{ flex: "none" }}>Commissioner</span> : <span className="chip gate" style={{ flex: "none" }}>Promote</span>}
          </div>
        ))}
        <div className="row" style={{ height: 40, gap: 10, borderTop: "1px dashed var(--line)", color: "var(--muted)", fontSize: 12 }}>
          {[0, 1, 2].map((k) => <span key={k} style={{ width: 26, height: 28, borderRadius: 6, border: "1.5px dashed var(--line)", display: "block" }} />)}
          3 places open
        </div>
      </div>
      <Notice icon="clock" tone="info" title="Room not full yet" body="If fewer than 4 clubs join within 72 hours the league is cancelled. Free entry, nobody is charged." />
      <div className="row" style={{ gap: 8, marginTop: "auto" }}>
        <span className="btn s" style={{ flex: 1 }}>Rotate code</span>
        <span className="btn s" style={{ flex: 1 }}>Leave league</span>
      </div>
    </Phone>
  );
}

export const screens = [
  { id: "S18", name: "Lineup", group: "Squad and league setup", w: 390, h: 844, component: S18Lineup },
  { id: "S19", name: "Batting order", group: "Squad and league setup", w: 390, h: 844, component: S19Order },
  { id: "S20", name: "Match plan", group: "Squad and league setup", w: 390, h: 844, component: S20Plan },
  { id: "S54", name: "Captaincy", group: "Squad and league setup", w: 390, h: 844, component: S54Captain },
  { id: "S22", name: "Discover leagues", group: "Squad and league setup", w: 390, h: 844, component: S22Discover },
  { id: "S23", name: "Create league", group: "Squad and league setup", w: 390, h: 844, component: S23Create },
  { id: "S24", name: "Invite clubs", group: "Squad and league setup", w: 390, h: 844, component: S24Invite },
];
