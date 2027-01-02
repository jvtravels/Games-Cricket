import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

// Home header for the mobile-portrait web app, three layers: foundation, recessed resource strip, raised angular team panel.
// Ported 1:1 from the approved canvas design (apps/mobile AppHeader). All geometry is proportional to the measured
// width (baseline 390px). Purse and Coins stay separate and never convert.
const HEADER_H = 58;
const STRIP_TOP = 9;
const STRIP_H = 38;
const PANEL_BOTTOM = 55;
const TOP_RIGHT = 0.46; // raised panel upper-right corner, share of width
const BOTTOM_RIGHT = 0.38; // raised panel lower-right corner, share of width
const HEAD = '"Barlow Condensed","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif';
const BODY = '"Inter","Inter Ext",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';

function metal(top: string, mid: string, bottom: string): CSSProperties {
  return {
    backgroundImage: `linear-gradient(180deg, ${top} 0%, ${mid} 50%, ${bottom} 100%)`,
    backgroundClip: "text",
    WebkitBackgroundClip: "text",
    color: "transparent",
    filter: "drop-shadow(0 -0.5px 0 rgba(255,255,255,0.3)) drop-shadow(0 1px 0 rgba(2,8,14,0.85))",
  };
}

const sr: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

/** Server purse is integer lakh (100 lakh = 1 crore). */
export function formatPurse(lakh: number): string {
  if (lakh >= 100) {
    const cr = lakh / 100;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/0$/, "")} Cr`;
  }
  return `₹${lakh} L`;
}

/** The offline prototype's purse is Credits (CR), the same number its wallet shows. */
export const formatCredits = (cr: number): string => `CR ${cr.toLocaleString("en-IN")}`;

function CreditTicket() {
  const id = useId();
  return (
    <svg width={18} height={11} viewBox="0 0 18 11" aria-hidden style={{ display: "block", flex: "none" }}>
      <defs>
        <linearGradient id={`${id}tk`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#65E5FF" /><stop offset="0.45" stopColor="#0BC9F0" /><stop offset="1" stopColor="#0784B7" />
        </linearGradient>
      </defs>
      <polygon points="1.2,8.2 15.4,8.2 15.9,10.2 0.7,10.2" fill="#075E80" />
      <polygon points="3.4,0.6 17.2,0.6 14.6,8.2 0.8,8.2" fill={`url(#${id}tk)`} />
      <polygon points="3.4,0.6 17.2,0.6 17,1.2 3.6,1.2" fill="#65E5FF" opacity={0.85} />
      <circle cx="9.4" cy="4.6" r="2.1" fill="none" stroke="#0784B7" strokeWidth="0.9" />
      <circle cx="9.4" cy="5" r="2.1" fill="none" stroke="#9DEEFF" strokeWidth="0.5" opacity={0.7} />
    </svg>
  );
}

function GoldCoin() {
  const id = useId();
  return (
    <svg width={16} height={17} viewBox="0 0 16 17" aria-hidden style={{ display: "block", flex: "none" }}>
      <defs>
        <linearGradient id={`${id}cf`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE88A" /><stop offset="0.5" stopColor="#FFD649" /><stop offset="1" stopColor="#F6B82A" />
        </linearGradient>
      </defs>
      <ellipse cx="8" cy="15.4" rx="5.6" ry="1.1" fill="#000" opacity={0.35} />
      <circle cx="8" cy="8.6" r="7.4" fill="#C88916" />
      <circle cx="8" cy="8" r="7.4" fill="#F6B82A" />
      <circle cx="8" cy="8" r="5.6" fill={`url(#${id}cf)`} />
      <circle cx="8" cy="8" r="5.6" fill="none" stroke="#FFE88A" strokeWidth="0.7" opacity={0.9} />
    </svg>
  );
}

function BellIcon() {
  const id = useId();
  const d = "M12 3C8.6 3 6.6 5.4 6.6 8.8V12.2C6.6 14 5.4 15.2 4 16.4H20C18.6 15.2 17.4 14 17.4 12.2V8.8C17.4 5.4 15.4 3 12 3Z";
  return (
    <svg width={19} height={19} viewBox="0 0 24 24" aria-hidden style={{ display: "block" }}>
      <defs>
        <linearGradient id={`${id}bm`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#BFCFD9" /></linearGradient>
      </defs>
      <g transform="translate(0 0.8)" opacity={0.55}><path d={d} fill="none" stroke="#02080E" strokeWidth="1.8" strokeLinejoin="round" /></g>
      <path d={d} fill="none" stroke={`url(#${id}bm)`} strokeWidth="1.8" strokeLinejoin="round" />
      <line x1="12" y1="1.4" x2="12" y2="3.2" stroke={`url(#${id}bm)`} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M9.4 19.2A2.7 2.7 0 0 0 14.6 19.2" fill="none" stroke={`url(#${id}bm)`} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function splitName(name: string): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [name.trim().toUpperCase()];
  const cut = Math.ceil(words.length / 2);
  return [words.slice(0, cut).join(" ").toUpperCase(), words.slice(cut).join(" ").toUpperCase()];
}

function Divider({ h, strong }: { h: number; strong?: boolean }) {
  return (
    <div aria-hidden style={{ display: "flex", height: h, flex: "none" }}>
      <div style={{ width: 1, background: strong ? "#DCE6EC" : "#31536A" }} />
      <div style={{ width: 1, background: strong ? "rgba(2,8,14,0.8)" : "rgba(2,8,14,0.6)" }} />
    </div>
  );
}

const reset: CSSProperties = { all: "unset", cursor: "pointer", boxSizing: "border-box" };

export function AppHeader({ clubName, purse, coins, unread, crest, onWallet, onActivity, level1 = true }: {
  level1?: boolean; clubName: string; purse: string; coins: number; unread: boolean; crest: ReactNode; onWallet: () => void; onActivity: () => void;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(390);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => { const n = Math.round(el.getBoundingClientRect().width); if (n > 0) setW(n); };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const topR = Math.round(w * TOP_RIGHT);
  const botR = Math.round(w * BOTTOM_RIGHT);
  const panel = `0,0 ${topR},0 ${botR},${PANEL_BOTTOM} 0,${PANEL_BOTTOM}`;
  const shadow = `0,0 ${topR + 3},0 ${botR + 3},${PANEL_BOTTOM + 2} 0,${PANEL_BOTTOM + 2}`;
  const lines = splitName(clubName);
  // The name sits inside the angled panel: use the panel edge at the bottom of the second line, not the lower corner.
  const edgeAtName = topR - (topR - botR) * (48 / PANEL_BOTTOM);
  const nameW = Math.max(60, Math.round(edgeAtName) - 76);
  const numStyle: CSSProperties = { fontSize: 13.5, fontFamily: BODY, fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", lineHeight: 1.2, ...metal("#FFFFFF", "#F1F6F9", "#C9D6DE") };

  return (
    <div ref={ref} style={{ width: "100%", flex: "none", paddingTop: "env(safe-area-inset-top)", background: "#061B29" }}>
      <div style={{ position: "relative", height: HEADER_H }}>
        <svg width={w} height={HEADER_H} aria-hidden style={{ position: "absolute", left: 0, top: 0 }}>
          <defs>
            <radialGradient id={`${id}g`} cx="0.8" cy="0" r="0.6" gradientTransform="translate(0.8 0) scale(1 1.833) translate(-0.8 0)"><stop offset="0" stopColor="#103752" stopOpacity="0.9" /><stop offset="1" stopColor="#103752" stopOpacity="0" /></radialGradient>
            <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0B2A3C" /><stop offset="1" stopColor="#051924" /></linearGradient>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#02101A" /><stop offset="0.25" stopColor="#041722" /><stop offset="1" stopColor="#041722" /></linearGradient>
          </defs>
          <rect x="0" y="0" width={w} height={HEADER_H} fill="#061B29" />
          <rect x="0" y="0" width={w} height={HEADER_H} fill={`url(#${id}g)`} />
          <polygon points={`${w * 0.62},0 ${w * 0.76},0 ${w * 0.7},${STRIP_TOP} ${w * 0.56},${STRIP_TOP}`} fill="#103752" opacity={0.55} />
          <polygon points={`${w * 0.8},0 ${w * 0.9},0 ${w * 0.84},${STRIP_TOP} ${w * 0.74},${STRIP_TOP}`} fill="#103752" opacity={0.35} />
          <rect x="0" y={STRIP_TOP} width={w} height={STRIP_H} fill={`url(#${id}s)`} />
          <line x1="0" y1={STRIP_TOP + STRIP_H} x2={w} y2={STRIP_TOP + STRIP_H} stroke="#0C2A3C" strokeWidth="1" />
          <polygon points={shadow} fill="#010A10" opacity={0.55} />
          <polygon points={panel} fill={`url(#${id}p)`} />
          <line x1={topR} y1="0" x2={botR} y2={PANEL_BOTTOM} stroke="#3C7CA3" strokeWidth="1" opacity={0.85} />
          <line x1={topR + 1} y1="0" x2={botR + 1} y2={PANEL_BOTTOM} stroke="#02080E" strokeWidth="1" opacity={0.7} />
          <line x1="0" y1={PANEL_BOTTOM} x2={botR} y2={PANEL_BOTTOM} stroke="#28546B" strokeWidth="1" />
          <line x1="0" y1={PANEL_BOTTOM + 1} x2={botR} y2={PANEL_BOTTOM + 1} stroke="#02080E" strokeWidth="1" opacity={0.7} />
        </svg>

        {/* Team identity */}
        <div style={{ position: "absolute", left: 13, top: 10, height: 36, display: "flex", alignItems: "center" }}>{crest}</div>
        <div style={{ position: "absolute", left: 60, top: 13 }}><Divider h={30} strong /></div>
        <div {...(level1 ? { role: "heading", "aria-level": 1 } : { role: "img" })} aria-label={clubName} style={{ position: "absolute", left: 70, top: 0, height: PANEL_BOTTOM, width: nameW, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {lines.map((l, i) => (
            <div key={i} style={{ fontSize: 16, lineHeight: "15px", fontFamily: HEAD, fontWeight: 800, fontStyle: "italic", letterSpacing: 0.3, textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...metal("#FFFFFF", "#EDF5FA", "#BFCFD9") }}>{l}</div>
          ))}
        </div>

        {/* Resources, kept clear of the diagonal */}
        <div style={{ position: "absolute", right: 0, top: STRIP_TOP, height: STRIP_H, left: topR + 8, display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
          <button type="button" onClick={onWallet} style={{ ...reset, display: "flex", alignItems: "center", flexShrink: 1, minWidth: 0, minHeight: 44 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0 }}><CreditTicket /><span style={sr}>Wallet. Purse </span><span style={numStyle}>{purse}</span></span>
            <span style={{ margin: "0 10px", display: "flex" }}><Divider h={15} /></span>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}><GoldCoin /><span style={numStyle}>{coins}</span><span style={sr}> coins</span></span>
          </button>
          <span style={{ marginLeft: 10, display: "flex" }}><Divider h={15} /></span>
          <button type="button" onClick={onActivity} aria-label={unread ? "Notifications, new items" : "Notifications"} style={{ ...reset, position: "relative", width: 44, height: 52, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <BellIcon />
            {unread ? <span aria-hidden style={{ position: "absolute", top: 16, right: 11, width: 6, height: 6, borderRadius: 3, background: "#FF4855" }} /> : null}
          </button>
        </div>
      </div>
    </div>
  );
}
