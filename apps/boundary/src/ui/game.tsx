import type { CSSProperties, ReactNode } from "react";
import { Ico } from "./art";

/* Boundary game kit: original generated portraits, collectible-style player cards, a top-down field,
   commentary feed, reward burst and meters. Inline SVG only, no real athlete likeness, no licensed art.
   Depth comes from three surface levels (base, raised, active). Only live or active items glow. */

const hash = (s: string) => Array.from(s).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const SKIN = ["#F1C9A5", "#E0A878", "#C68A5B", "#A9693F", "#8A5232", "#6B3E26"];
const HAIR = ["#14110F", "#2B1B12", "#4A2E1B", "#0E0E14", "#6B4A2B"];
const KIT = ["#3D63F5", "#2C47B8", "#5B7BFF", "#233A9E"];

/* ---------- Portrait: generated from the name so every player is stable and distinct ---------- */
export function Portrait({ n, size = 64, round = false, kit: kitColor }: { n: string; size?: number; round?: boolean; kit?: string }) {
  const h = hash(n);
  const skin = SKIN[h % SKIN.length];
  const hair = HAIR[(h >> 3) % HAIR.length];
  const kit = kitColor ?? KIT[(h >> 5) % KIT.length];
  const style = (h >> 7) % 4;
  const beard = (h >> 9) % 3 === 0;
  const id = `pt${h}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`Portrait of ${n}`} style={{ borderRadius: round ? size : 6, flex: "none", display: "block" }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A3366" /><stop offset="1" stopColor="#141A3D" /></linearGradient>
        <radialGradient id={`${id}f`} cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".28" /></radialGradient>
        <radialGradient id={`${id}l`} cx="50%" cy="0%" r="80%"><stop offset="0" stopColor="#8FB0FF" stopOpacity=".35" /><stop offset="1" stopColor="#8FB0FF" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#${id})`} />
      <rect width="64" height="64" fill={`url(#${id}l)`} />
      <path d="M4 66c2-14 12-20 28-20s26 6 28 20z" fill={kit} />
      <path d="M4 66c2-14 12-20 28-20s26 6 28 20" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="1.500" />
      <path d="M26 48l6 7 6-7" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="27" y="38" width="10" height="10" rx="3" fill={skin} />
      <ellipse cx="20.500" cy="30" rx="2.200" ry="3.200" fill={skin} /><ellipse cx="43.500" cy="30" rx="2.200" ry="3.200" fill={skin} />
      <ellipse cx="32" cy="29" rx="12" ry="14" fill={skin} />
      <ellipse cx="32" cy="29" rx="12" ry="14" fill={`url(#${id}f)`} />
      <path d="M27 40.500c2 1.500 8 1.500 10 0" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="2" strokeLinecap="round" />
      {style === 0 && <path d="M19.5 28c0-11 6-15 12.5-15s12.5 4 12.5 15c-3-6-7-8-12.5-8s-9.500 2-12.500 8z" fill={hair} />}
      {style === 1 && <path d="M19 30c-1-12 5-17 13-17s14 5 13 17c-1-7-5-10-13-10s-12 3-13 10z" fill={hair} />}
      {style === 2 && <path d="M20 26c1-9 6-13 12-13s11 4 12 13c-4-3-8-4-12-4s-8 1-12 4z" fill={hair} />}
      {style === 3 && <><path d="M19.5 28c0-11 6-15 12.5-15s12.5 4 12.5 15c-3-5-7-7-12.5-7s-9.500 2-12.500 7z" fill={hair} /><rect x="29" y="9" width="6" height="5" rx="2.500" fill={hair} /></>}
      {beard && <path d="M21 31c1 9 5 13 11 13s10-4 11-13c-2 5-6 7-11 7s-9-2-11-7z" fill={hair} opacity=".9" />}
      <path d="M24 25.500c1.500-1.200 3.500-1.200 5 0M35 25.500c1.500-1.200 3.500-1.200 5 0" fill="none" stroke={hair} strokeWidth="1.400" strokeLinecap="round" />
      <path d="M32 29.500v3.500c-1 .8-1.800.8-2.200.6" fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="1.100" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="27.500" cy="29" r="1.200" fill="#1A1210" /><circle cx="36.500" cy="29" r="1.200" fill="#1A1210" />
      <path d="M29 35.500c2 1.200 4 1.200 6 0" fill="none" stroke="#1A1210" strokeOpacity=".55" strokeWidth="1.200" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Rating tier: shown with a word as well as a colour ---------- */
export const tierOf = (ovr: number) => (ovr >= 78 ? { name: "Elite", c: "var(--pitch)", ink: "var(--on-pitch)" } : ovr >= 72 ? { name: "Rising", c: "var(--hero)", ink: "var(--pitch-t)" } : { name: "Core", c: "var(--chip2)", ink: "var(--ink)" });

export const Form = ({ f }: { f: "up" | "flat" | "down" }) => (
  <span className="row" style={{ gap: 4, fontSize: 12, fontWeight: 700, color: f === "down" ? "var(--ink)" : f === "up" ? "var(--pitch-x)" : "var(--muted)" }}>
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d={f === "up" ? "M2 8l4-5 4 5z" : f === "down" ? "M2 4l4 5 4-5z" : "M2 6h8"} fill={f === "flat" ? "none" : "currentColor"} stroke="currentColor" strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round" /></svg>
    {f === "up" ? "In form" : f === "down" ? "Out of form" : "Steady"}
  </span>
);

/* ---------- Collectible-style player card ---------- */
export function PlayerCard({ n, role, ovr, age, form, icon = "bat", w = 148, selected, tag, kit }: { n: string; role: string; ovr: number; age?: number; form?: "up" | "flat" | "down"; icon?: string; w?: number; selected?: boolean; tag?: string; kit?: string }) {
  const t = tierOf(ovr);
  const h = Math.round(w * (w < 130 ? 1.7 : 1.4));
  return (
    <div style={{ width: w, height: h, borderRadius: 6, padding: 1.500, background: selected ? "var(--pitch-t)" : t.name === "Elite" ? "linear-gradient(160deg,#E6EDFF,#8FB0FF 45%,#3D63F5)" : t.name === "Rising" ? "linear-gradient(160deg,#7C97FF,#3D63F5 50%,#1B2557)" : "linear-gradient(160deg,#3A4264,#262B40)", flex: "none" }} aria-label={`${n}, ${role}, rating ${ovr}, ${t.name}`}>
      <div style={{ width: "100%", height: "100%", borderRadius: 5, background: "linear-gradient(180deg,#1C2038,#0F1220)", overflow: "hidden", position: "relative", display: "flex", flexDirection: "column" }}>
        <div style={{ position: "relative", height: h * 0.58, overflow: "hidden", flex: "none" }}>
          <div style={{ position: "absolute", inset: 0 }}><Portrait n={n} size={w - 3} kit={kit} /></div>
          <div className="serif num" style={{ position: "absolute", left: 6, top: 4, fontSize: w * 0.26, fontWeight: 800, lineHeight: 1, color: "#fff", textShadow: "0 1px 0 rgba(0,0,0,.6)" }}>{ovr}</div>
          <div style={{ position: "absolute", left: 7, top: w * 0.3 + 2, width: 22, height: 22, borderRadius: 6, background: "rgba(11,12,18,.78)", display: "grid", placeItems: "center", color: "var(--pitch-x)" }}><Ico n={icon} size={14} /></div>
          {tag && <span className="chip" style={{ position: "absolute", right: 5, top: 5, height: 20, fontSize: 12, padding: "0 7px", background: "rgba(11,12,18,.82)" }}>{tag}</span>}
        </div>
        <div style={{ padding: "6px 8px 7px", display: "grid", gap: 2, background: "rgba(11,12,18,.55)", flex: 1, alignContent: "start" }}>
          <div className="serif" style={{ fontWeight: 800, fontSize: Math.max(14, w * 0.115), lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n}</div>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>{role}{age ? `, ${age}` : ""}</div>
          <div className={w < 130 ? "" : "row"} style={{ justifyContent: "space-between", marginTop: 2, display: w < 130 ? "grid" : undefined, gap: 3 }}>
            {form && <Form f={form} />}
            <span className="chip" style={{ height: 20, fontSize: 12, padding: "0 6px", background: t.c, borderColor: t.c, color: t.ink, justifySelf: "start" }}>{t.name}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Compact row version for lists: portrait, name, role, form, rating badge. */
export function PlayerRow({ n, role, ovr, right, form, sub, h = 64 }: { n: string; role: string; ovr: number; right?: ReactNode; form?: "up" | "flat" | "down"; sub?: ReactNode; h?: number }) {
  const t = tierOf(ovr);
  return (
    <div className="raise row" style={{ gap: 12, padding: "8px 12px 8px 8px", minHeight: h }}>
      <Portrait n={n} size={h - 16} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="serif" style={{ fontWeight: 800, fontSize: 17, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n}</div>
        <div style={{ fontSize: 12, color: "var(--muted)" }}>{role}</div>
        {form ? <Form f={form} /> : sub}
      </div>
      {right}
      <div className="serif num" style={{ width: 44, height: 44, borderRadius: 6, background: t.c, color: t.ink, display: "grid", placeItems: "center", fontSize: 24, fontWeight: 800, flex: "none" }} aria-label={`Rating ${ovr}, ${t.name}`}>{ovr}</div>
    </div>
  );
}

/* ---------- Top-down field for the live match. Fielders are dots, the last ball's path is a seam-dashed curve. ---------- */
export function Field({ w = 350, h = 170, shot = "cover", fielders }: { w?: number; h?: number; shot?: "cover" | "straight" | "square"; fielders?: [number, number][] }) {
  const cx = w / 2, cy = h / 2;
  const f: [number, number][] = fielders ?? [[0.5, 0.18], [0.74, 0.28], [0.84, 0.5], [0.72, 0.76], [0.5, 0.86], [0.28, 0.76], [0.16, 0.5], [0.26, 0.28], [0.62, 0.62]];
  const end: [number, number] = shot === "cover" ? [w * 0.86, h * 0.34] : shot === "square" ? [w * 0.95, h * 0.56] : [w * 0.5, h * 0.04];
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Field view: nine fielders, last ball struck towards the boundary" style={{ display: "block", borderRadius: 6 }}>
      <defs>
        <radialGradient id="fl-g" cx="50%" cy="50%" r="65%"><stop offset="0" stopColor="#27377F" /><stop offset="1" stopColor="#141B45" /></radialGradient>
      </defs>
      <rect width={w} height={h} fill="#0E1128" />
      <ellipse cx={cx} cy={cy} rx={w * 0.47} ry={h * 0.47} fill="url(#fl-g)" stroke="#2B3463" strokeWidth="2" />
      <ellipse cx={cx} cy={cy} rx={w * 0.29} ry={h * 0.29} fill="none" stroke="var(--bail)" strokeOpacity=".6" strokeWidth="1.200" strokeDasharray="4 6" />
      <rect x={cx - 7} y={cy - h * 0.2} width="14" height={h * 0.4} rx="2" fill="#C2AA74" />
      <path d={`M${cx - 10} ${cy - h * 0.14}h20M${cx - 10} ${cy + h * 0.14}h20`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.200" />
      {f.map(([x, y], i) => <circle key={i} cx={x * w} cy={y * h} r="5" fill="#E9EDFF" stroke="#0B0C12" strokeWidth="1.500" />)}
      <path d={`M${cx} ${cy + h * 0.14} Q ${(cx + end[0]) / 2 + 8} ${cy - h * 0.34} ${end[0]} ${end[1]}`} fill="none" stroke="var(--bail)" strokeWidth="2.200" strokeDasharray="5 5" strokeLinecap="round" />
      <circle cx={end[0]} cy={end[1]} r="6" fill="var(--ball)" stroke="#fff" strokeWidth="1.200" />
      <circle cx={cx} cy={cy + h * 0.14} r="5" fill="var(--pitch)" stroke="#fff" strokeWidth="1.500" />
      <circle cx={cx} cy={cy - h * 0.14} r="4" fill="#fff" stroke="#0B0C12" strokeWidth="1.200" />
    </svg>
  );
}

/* ---------- Commentary line ---------- */
export function Comm({ ov, r, text }: { ov: string; r: "4" | "6" | "W" | "1" | "0" | "2"; text: string }) {
  const bg = r === "W" ? "var(--ink)" : r === "4" || r === "6" ? "var(--pitch)" : "var(--chip2)";
  return (
    <div className="row" style={{ gap: 10, alignItems: "flex-start" }}>
      <span className="num" style={{ fontSize: 12, color: "var(--muted)", width: 30, paddingTop: 5 }}>{ov}</span>
      <span className="serif num" style={{ width: 28, height: 28, borderRadius: 28, background: bg, color: r === "W" ? "var(--paper)" : "var(--on-pitch)", display: "grid", placeItems: "center", fontSize: 15, fontWeight: 800, flex: "none" }}>{r === "0" ? "•" : r}</span>
      <span style={{ fontSize: 13, lineHeight: 1.3 }}>{text}</span>
    </div>
  );
}

/* ---------- Ball-by-ball strip: six slots per over, seam-dashed track ---------- */
export function OverStrip({ balls, label = "This over" }: { balls: string[]; label?: string }) {
  return (
    <div className="row" style={{ gap: 10 }}>
      <span className="lbl" style={{ width: 60 }}>{label}</span>
      <div className="row" style={{ gap: 8, flex: 1, justifyContent: "space-between", position: "relative" }}>
        <div style={{ position: "absolute", left: 10, right: 10, top: "50%", borderTop: "1.500px dashed var(--bail)", opacity: 0.35 }} />
        {Array.from({ length: 6 }, (_, i) => {
          const b = balls[i];
          const bg = b === "W" ? "var(--ink)" : b === "4" || b === "6" ? "var(--pitch)" : b ? "var(--chip2)" : "var(--paper)";
          return <span key={i} className="serif num" style={{ position: "relative", width: 34, height: 34, borderRadius: 34, background: bg, border: b ? "none" : "1.500px dashed var(--line)", color: b === "W" ? "var(--paper)" : "var(--on-pitch)", display: "grid", placeItems: "center", fontSize: 16, fontWeight: 800 }}>{b === "0" ? "•" : b ?? ""}</span>;
        })}
      </div>
    </div>
  );
}

/* ---------- Segmented stat meter with text value ---------- */
export const Seg = ({ v, max = 100, color = "var(--pitch)", n = 10 }: { v: number; max?: number; color?: string; n?: number }) => (
  <div className="row" style={{ gap: 2, flex: 1 }} aria-hidden>
    {Array.from({ length: n }, (_, i) => <span key={i} style={{ flex: 1, height: 8, borderRadius: 2, background: i < Math.round((v / max) * n) ? color : "var(--field)" }} />)}
  </div>
);

/* ---------- Reward burst: radial rays behind a hero element. Static; the real app animates it once, honouring reduced motion. ---------- */
export function Burst({ size = 300, children }: { size?: number; children?: ReactNode }) {
  const rays = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div style={{ position: "relative", width: size, height: size, display: "grid", placeItems: "center" }}>
      <svg width={size} height={size} viewBox="-100 -100 200 200" aria-hidden style={{ position: "absolute", inset: 0 }}>
        <defs><radialGradient id="bu-g"><stop offset="0" stopColor="var(--bail)" stopOpacity=".55" /><stop offset="1" stopColor="var(--bail)" stopOpacity="0" /></radialGradient></defs>
        <circle r="98" fill="url(#bu-g)" />
        {rays.map((i) => <path key={i} d="M-3 -34L0 -96L3 -34z" fill="var(--bail)" opacity={i % 2 ? 0.18 : 0.32} transform={`rotate(${(i * 360) / 16})`} />)}
        <circle r="64" fill="none" stroke="var(--bail)" strokeOpacity=".5" strokeDasharray="4 7" strokeWidth="1.500" />
      </svg>
      <div style={{ position: "relative" }}>{children}</div>
    </div>
  );
}

export const Raise = ({ children, style, glow }: { children: ReactNode; style?: CSSProperties; glow?: boolean }) => (
  <div className={glow ? "raise glow" : "raise"} style={style}>{children}</div>
);
