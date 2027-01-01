import { useId, type CSSProperties, type ReactNode } from "react";

// Bottom tab bar ported from the approved mobile design (apps/mobile TabBar and TabGlyph), as DOM and SVG.
export type TabName = "Home" | "Market" | "Squad" | "Leagues" | "Club";
const LABEL: Record<TabName, string> = { Home: "Home", Market: "Auction", Squad: "Squad", Leagues: "Leagues", Club: "Club" };
const ACTIVE = "#59C1F4";
const IDLE = "#D5E3ED";
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E")`;
const MATERIAL = `linear-gradient(180deg, rgba(5,21,32,0) 0%, rgba(5,21,32,0.55) 45%, #0B0C12 95%), ${GRAIN}, linear-gradient(180deg, #0E2638 0%, #0B0C12 45%, #0B0C12 100%)`;

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}
const star = (cx: number, cy: number, ro: number, ri: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? ri : ro;
    const a = (-90 + i * 36) * (Math.PI / 180);
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

function Shapes({ name, fill, stroke }: { name: TabName; fill: string; stroke: string }) {
  switch (name) {
    case "Home":
      return <path fill={fill} fillRule="evenodd" d="M12 2.4 L23 11.6 H20.4 V21.4 H3.6 V11.6 H1 Z M10 21.4 V14.2 H14 V21.4 Z" />;
    case "Market":
      return (<g fill={fill}><path d="M5.5 3 H8.5 V14 H11.8 L7 21 L2.2 14 H5.5 Z" /><path d="M15.5 21 H18.5 V10 H21.8 L17 3 L12.2 10 H15.5 Z" /></g>);
    case "Squad":
      return (
        <g fill={fill}>
          <circle cx="12" cy="7" r="3.5" /><path d="M5.9 21 C5.9 16 8.4 13.2 12 13.2 C15.6 13.2 18.1 16 18.1 21 Z" />
          <circle cx="4.4" cy="9.8" r="2.3" /><path d="M0.8 19 V16.8 C0.8 15 2.3 13.6 4.2 13.6 C4.6 13.6 4.9 13.65 5.2 13.75 C4.3 15.1 4 16.9 4.1 19 Z" />
          <circle cx="19.6" cy="9.8" r="2.3" /><path d="M23.2 19 V16.8 C23.2 15 21.7 13.6 19.8 13.6 C19.4 13.6 19.1 13.65 18.8 13.75 C19.7 15.1 20 16.9 19.9 19 Z" />
        </g>
      );
    case "Leagues":
      return (
        <g>
          <path fill={fill} d="M6 2.8 H18 V8.6 C18 12.2 15.6 14.4 12.9 15 V17.6 H15.6 L16.9 20.8 H7.1 L8.4 17.6 H11.1 V15 C8.4 14.4 6 12.2 6 8.6 Z" />
          <path fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="butt" d="M6 4.6 H3.3 C3.3 8.6 4.8 10.4 7.2 11 M18 4.6 H20.7 C20.7 8.6 19.2 10.4 16.8 11" />
        </g>
      );
    case "Club":
      return (
        <g fill={fill}>
          <path fillRule="evenodd" d="M12 2 L21 5 V12 C21 17 17 20.4 12 22.4 C7 20.4 3 17 3 12 V5 Z M12 4.3 L19 6.6 V12 C19 15.9 16 18.6 12 20.2 C8 18.6 5 15.9 5 12 V6.6 Z" />
          <polygon points={star(12, 12.3, 4.6, 1.9)} />
        </g>
      );
  }
}

function Glyph({ name, color }: { name: TabName; color: string }) {
  const id = useId();
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(color, 0.28)} /><stop offset="0.45" stopColor={color} /><stop offset="1" stopColor={shade(color, -0.22)} />
        </linearGradient>
      </defs>
      <g transform="translate(0 0.7)" opacity={0.4}><Shapes name={name} fill="#000000" stroke="#000000" /></g>
      <Shapes name={name} fill={`url(#${id})`} stroke={color} />
    </svg>
  );
}

const reset: CSSProperties = { all: "unset", cursor: "pointer", boxSizing: "border-box" };

export function TabBar({ active, tabs, onSelect }: { active: string; tabs: readonly TabName[]; onSelect: (t: TabName) => void }): ReactNode {
  return (
    <nav aria-label="Primary" style={{ display: "flex", minHeight: 76, background: "#0B0C12", backgroundImage: MATERIAL, borderTop: "1px solid #29465C", paddingBottom: "env(safe-area-inset-bottom)", flex: "none" }}>
      {tabs.map((t) => {
        const on = t === active;
        return (
          <button key={t} type="button" onClick={() => onSelect(t)} aria-current={on ? "page" : undefined} aria-label={t === "Market" ? "Auction market" : t}
            style={{ ...reset, position: "relative", flex: 1, minWidth: 0, minHeight: 76, display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 10 }}>
            <Glyph name={t} color={on ? ACTIVE : IDLE} />
            <span aria-hidden style={{ marginTop: 7, fontFamily: '"Roboto","Inter",system-ui,sans-serif', fontWeight: 600, fontSize: 11.5, lineHeight: "14px", letterSpacing: 0.4, textTransform: "uppercase", backgroundImage: on ? "linear-gradient(180deg, #8ED6FB 0%, #4DB4EA 100%)" : "linear-gradient(180deg, #F4F8FB 0%, #BFD0DD 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" }}>{LABEL[t]}</span>
            {on && <span aria-hidden style={{ position: "absolute", bottom: 13, width: 55, height: 3, backgroundImage: "linear-gradient(180deg, #8ED6FB 0%, #59BDED 40%, #3C9FD2 100%)" }} />}
          </button>
        );
      })}
    </nav>
  );
}
