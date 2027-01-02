import { createContext, Fragment, useContext, useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { navigate } from "../nav";
import { TabBar } from "./TabBar";
import { useGame } from "../store";
import { API_ENABLED } from "../api/client";
import { useCurrency, useServer } from "../api/server";
import { formatMoney, formatNumber } from "../money";
import { useStaleAt } from "../api/offline";
import { Ico } from "./art";
import { PhoneHeader } from "./PhoneHeader";


/* Boundary "Floodlight", third pass: ink black, electric cobalt, amber, coral red, one seam motif.
   Scoped under .bp so it cannot leak into neighbouring storyboards.
   Class .serif is kept as a name only; it now means the condensed display face. */
const CSS = `
.bp{--paper:#0B0C12;--card:#14161F;--ink:#F2F4FA;--muted:#9AA1B8;--line:#262B40;--pitch:#3D63F5;--on-pitch:#FFFFFF;--pitch-t:#8FB0FF;--pitch-x:#B7CBFF;--pitch-d:#1B2557;--field:#1A1F33;--chip2:#232842;--ball:#D93A26;--ball-t:#FF8A78;--bail:#FFB020;--sky:#8FB0FF;
 --err:#8FB0FF;--err-bg:rgba(143,176,255,.08);--seam:#FFB020;--seam-soft:rgba(255,176,32,.35);--on-bail:#0B0C12;
 --hero:#1B2557;--hero-hi:#243170;--hero-mid:#27377F;--hero-lo:#141B45;--hero-t:#D5DCF7;--panel2:#1E2130;--pitch-m:#2A3F9E;
 --hi:rgba(255,255,255,.15);--hi-soft:rgba(255,255,255,.12);--scrim:rgba(11,12,18,.86);--scrim-soft:rgba(11,12,18,.5);
 font-family:"Inter","Inter Ext",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--paper);box-sizing:border-box;line-height:1.35}
.bp *{box-sizing:border-box}
.bp .serif{font-family:"Barlow Condensed","Inter Ext","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif;letter-spacing:.01em;font-weight:700}
.bp .num{font-variant-numeric:tabular-nums;font-feature-settings:"tnum"}
/* Countdown numerals: red gradient text with a restrained drop shadow. Text only, no box. Size comes from --timer-size (default 36px). */
.bp .boundary-timer{font-family:"Barlow Condensed","Inter Ext","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif;font-weight:900;font-style:italic;font-size:var(--timer-size,36px);line-height:1;letter-spacing:.5px;font-variant-numeric:tabular-nums;font-feature-settings:"tnum";white-space:nowrap;color:#FF6662;background:linear-gradient(180deg,#FF8A7C 0%,#FF6662 45%,#FC4949 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 1px rgba(0,0,0,.35))}
@media (forced-colors:active){.bp .boundary-timer{background:none;-webkit-text-fill-color:currentColor;color:CanvasText;filter:none}}
.bp .card,.bp .raise{position:relative;isolation:isolate;box-sizing:border-box;border-radius:0;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .03 0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E"),linear-gradient(110deg,#0A2636 0%,#07202C 35%,#051A25 65%,#04151F 100%);border:1px solid #5F8398;border-top-color:#7396AA;border-left-color:#688CA1;border-bottom-color:#4B6C7F;border-right-color:#53778B;box-shadow:inset 0 1px 0 rgba(190,225,245,.15),inset 0 0 0 1px rgba(100,155,190,.08),inset 0 -2px 5px rgba(0,0,0,.15),0 3px 8px rgba(0,0,0,.22)}
.bp .card::before,.bp .raise::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(125deg,transparent 8%,rgba(16,84,119,.25) 8%,rgba(16,84,119,.25) 17%,rgba(23,97,138,.12) 17%,rgba(23,97,138,.12) 24%,transparent 24%),radial-gradient(120% 90% at 0% 0%,rgba(60,130,180,.14),transparent 60%);-webkit-mask-image:linear-gradient(to right,#000 0%,transparent 35%);mask-image:linear-gradient(to right,#000 0%,transparent 35%)}
.bp .glow{border-color:var(--pitch);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 0 0 1px var(--pitch),0 0 24px rgba(61,99,245,.35)}
.bp.appphone{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.02'/%3E%3C/svg%3E"),linear-gradient(180deg,#030D16 0%,#07080D 50%,#020B12 100%),var(--paper)}
@keyframes bpRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.appphone .appscroll>div>*{animation:bpRise .3s cubic-bezier(.16,1,.3,1) both}
.appphone .appscroll>div>*:nth-child(2){animation-delay:40ms}.appphone .appscroll>div>*:nth-child(3){animation-delay:80ms}.appphone .appscroll>div>*:nth-child(4){animation-delay:120ms}.appphone .appscroll>div>*:nth-child(n+5){animation-delay:160ms}
.appphone .btn,.appphone button{transition:transform .12s cubic-bezier(.16,1,.3,1),filter .12s}
.appphone .btn:active{transform:scale(.97)}
.bp .lbl{font-size:12px;color:var(--muted);font-weight:600}
.bp .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 20px;border-radius:6px;font-weight:700;font-size:15px;border:1.5px solid transparent;cursor:pointer}
/* Primary button (owner direction 2027-01-02): straight yellow championship key, italic condensed caps (no chevron, owner 2027-01-02; the busy spinner still uses ::after). */
.bp .btn.p{min-height:52px;padding:0 22px;gap:14px;border-radius:0;border:1px solid #E9C13A;color:#061722;font-family:"Barlow Condensed","Inter Ext","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif;font-weight:800;font-style:italic;text-transform:uppercase;letter-spacing:.3px;font-size:22px;line-height:1.1;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .5 0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E"),linear-gradient(180deg,#FFE15B 0%,#FFD52E 18%,#FFD32D 75%,#F4C421 100%);background-blend-mode:soft-light,normal;box-shadow:inset 0 1px 0 rgba(255,255,220,.65),inset 0 -2px 0 rgba(156,109,0,.25),0 3px 0 #9C790D,0 5px 10px rgba(0,0,0,.30);margin-bottom:3px}
.bp .btn.p::after{display:none;content:"";flex:none;width:22px;height:22px;background:#061722;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.5' stroke-linecap='square' stroke-linejoin='miter'%3E%3Cpath d='M9 4l8 8-8 8'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.5' stroke-linecap='square' stroke-linejoin='miter'%3E%3Cpath d='M9 4l8 8-8 8'/%3E%3C/svg%3E") center/contain no-repeat}
.bp .btn.p:hover{filter:brightness(1.07)}
.bp .btn.p:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,220,.65),inset 0 -2px 0 rgba(156,109,0,.25),0 1px 0 #9C790D,0 2px 4px rgba(0,0,0,.30)}
.bp button:focus-visible,.bp [role=radio]:focus-visible,.bp [role=button]:focus-visible,.bp a:focus-visible{outline:2px solid #22D3EE!important;outline-offset:2px!important}
.bp .raise:focus-visible{outline:2px solid #22D3EE;outline-offset:2px}
.bp .btn.p:focus-visible{outline:2px solid #22D3EE!important;outline-offset:3px}
.bp .btn.p:disabled,.bp .btn.p[aria-disabled="true"]{filter:saturate(.45) brightness(.8);color:rgba(6,23,34,.7);box-shadow:inset 0 1px 0 rgba(255,255,220,.3);transform:none;cursor:not-allowed}
.bp .btn.p[aria-busy="true"]{pointer-events:none}
.bp .btn.p[aria-busy="true"]::after{display:block;background:none;-webkit-mask:none;mask:none;width:18px;height:18px;border:3px solid rgba(6,23,34,.3);border-top-color:#061722;border-radius:50%;animation:bpSpin .8s linear infinite}
@keyframes bpSpin{to{transform:rotate(360deg)}}
.bp .btn.s{background:transparent;border-color:var(--line);color:var(--ink)}
.bp .btn.g{background:transparent;color:var(--pitch-t);padding:0 10px}
.bp .gf{position:relative}
.bp .gf:focus-within{filter:drop-shadow(0 0 8px rgba(61,99,245,.55))}
.bp .gf-o{display:block}
.bp .gf-i{position:relative;display:flex;align-items:center;min-height:56px;box-sizing:border-box;border-radius:0;background:linear-gradient(110deg,#0A2636 0%,#07202C 35%,#051A25 65%,#04151F 100%);border:1px solid #5F8398;border-top-color:#7396AA;box-shadow:inset 0 1px 0 rgba(190,225,245,.15)}
.bp .gf:focus-within .gf-i{border-color:#08D5EC}
.bp .gf.bad .gf-i,.bp .gf.bad:focus-within .gf-i{border-color:var(--err)}
.bp .gf-i input{flex:1;min-width:0;height:54px;padding:0 6px 0 18px;background:transparent;border:0;outline:none;color:var(--text);font-size:18px;font-weight:600;letter-spacing:.2px}
.bp .gf-i input::placeholder{color:#7C879C;font-weight:500}
.bp .gf-tag{font-family:"Barlow Condensed","Inter Ext","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif;font-style:italic;font-weight:800;text-transform:uppercase;letter-spacing:.02em;font-size:18px;line-height:1.1;display:flex;align-items:center;gap:8px}
.bp .chip{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:600;background:transparent;border:1px solid var(--line);color:var(--ink)}
.bp .chip.live{background:var(--ball);border-color:var(--ball);color:#fff}
.bp .chip.warn{border-color:var(--pitch-t);color:var(--pitch-t);font-weight:700}
.bp .chip.gate{border-style:dashed;color:var(--muted)}
.bp .row{display:flex;align-items:center}
.bp .div{height:0;border-top:1.5px dashed var(--bail);opacity:.5}
.bp table{border-collapse:collapse;width:100%}
.bp th{font-size:12px;color:var(--muted);text-align:right;padding:8px 10px;font-weight:600}
.bp td{padding:11px 10px;text-align:right;border-top:1px solid var(--line);font-size:14px}
.bp th:first-child,.bp td:first-child,.bp th:nth-child(2),.bp td:nth-child(2){text-align:left}
`;

export function Bp({ children, style, className = "" }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <div className={`bp ${className}`} style={style}>
      <style>{CSS}</style>
      {children}
    </div>
  );
}

/* Base card: the one surface treatment (straight navy panel, silver-blue edge, diagonal bands). No layout of its own. */
export function Card({ children, className = "", style, ...rest }: { children?: ReactNode; className?: string; style?: CSSProperties } & Omit<React.HTMLAttributes<HTMLDivElement>, "className" | "style">) {
  return <div className={`card ${className}`.trim()} style={style} {...rest}>{children}</div>;
}

export const Logo = ({ light = false }: { light?: boolean }) => (
  <div className="row serif" style={{ gap: 8, fontWeight: 800, fontSize: 22, color: light ? "var(--ink)" : "var(--ink)" }}>
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden><circle cx="13" cy="13" r="12" fill="var(--ball)" /><path d="M4 8c6 3 12 3 18 0M4 18c6-3 12-3 18 0" stroke="#fff" strokeWidth="1.5" fill="none" strokeDasharray="2 2.5" /></svg>
    Boundary
  </div>
);

// Currency marks: CR is a cobalt cut gem (square family), Coins is an amber round coin with a stamped C.
// Flat lit mini versions of Credit3 and Coin3 so the chip and the 3D object read as the same thing.
export const GemMark = ({ s = 18 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden style={{ flex: "none" }}>
    <circle cx="12" cy="12" r="11" fill="#2C47B8" />
    <circle cx="12" cy="12" r="11" fill="none" stroke="#8FB0FF" strokeWidth="1" strokeDasharray="1.400 1.600" />
    <circle cx="12" cy="12" r="8.200" fill="#3D63F5" stroke="#B7CBFF" strokeOpacity=".7" strokeWidth="1" />
    <path d="M14.800 9.200a3.600 3.600 0 100 5.600" fill="none" stroke="#F2F4FA" strokeWidth="1.900" strokeLinecap="round" />
    <path d="M5.500 8.500A8 8 0 0112 4" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.200" strokeLinecap="round" />
  </svg>
);
export const CoinMark = ({ s = 18 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden style={{ flex: "none" }}>
    <defs><radialGradient id="cm1" cx="32%" cy="26%" r="85%"><stop offset="0" stopColor="#FFF0B8" /><stop offset=".45" stopColor="#FFB020" /><stop offset="1" stopColor="#8A5600" /></radialGradient></defs>
    <circle cx="12" cy="12" r="11" fill="url(#cm1)" /><circle cx="12" cy="12" r="8" fill="none" stroke="#8A5600" strokeOpacity=".6" strokeWidth="1.200" />
    <path d="M14.800 9.200a3.600 3.600 0 100 5.600" fill="none" stroke="#6A4000" strokeWidth="1.800" strokeLinecap="round" />
  </svg>
);
const inr = (v: string | number) => { const n = typeof v === "number" ? v : /^[\d,]+$/.test(v) ? Number(v.replace(/,/g, "")) : NaN; return Number.isFinite(n) ? formatNumber(n) : String(v); };
export const Cr = ({ v, big }: { v: string | number; big?: boolean }) => (
  <span className="chip num" style={{ background: "transparent", border: "1px solid var(--line)", height: big ? 34 : 28, fontSize: big ? 14 : 12, gap: 6, paddingLeft: 6, whiteSpace: "nowrap", flex: "none" }} aria-label={typeof v === "string" && !/^[\d,]+$/.test(v) ? `Purse ${v}` : `${v} credits`}>
    <GemMark s={big ? 22 : 18} />{typeof v === "string" && !/^[\d,]+$/.test(v) ? v : `CR ${inr(v)}`}
  </span>
);
export const Coins = ({ v, big }: { v: string | number; big?: boolean }) => (
  <span className="chip num" style={{ background: "transparent", border: "1px solid var(--line)", color: "var(--bail)", height: big ? 34 : 28, fontSize: big ? 14 : 12, gap: 6, paddingLeft: 6, whiteSpace: "nowrap", flex: "none" }} aria-label={`${v} club coins`}>
    <CoinMark s={big ? 22 : 18} />Coins {v}
  </span>
);

export const TABS = ["Home", "Market", "Squad", "Leagues", "Club"] as const;
const ICON: Record<string, string> = {
  Home: "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z",
  Market: "M4 7h16l-1 12H5zM8 7a4 4 0 018 0",
  Squad: "M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5",
  Leagues: "M7 4h10v5a5 5 0 01-10 0zM12 14v4M8 20h8",
  Club: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
};
export const Icon = ({ n, c = "currentColor" }: { n: string; c?: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={ICON[n]} /></svg>
);

/** Lets a host (the design canvas) render a screen inside a fixed-size frame instead of the browser window. */
export const FrameCtx = createContext<{ w: number; h: number } | null>(null);

export function useWide() {
  const frame = useContext(FrameCtx);
  const get = () => (frame ? frame.w >= 900 : typeof window === "undefined" ? false : window.innerWidth >= 900);
  const [w, setW] = useState(get);
  useEffect(() => {
    const f = () => setW(get());
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame?.w]);
  return w;
}

export function DeskNav({ active, purse }: { active: (typeof TABS)[number] | ""; purse?: ReactNode }) {
  return (
    <header className="row" style={{ height: 64, flex: "none", padding: "0 32px", background: "var(--card)", borderBottom: "1px solid var(--line)", gap: 32 }}>
      <Logo />
      <nav className="row" style={{ gap: 4, flex: 1 }} aria-label="Primary">
        {TABS.map((t) => (
          <button key={t} onClick={() => navigate(t.toLowerCase())} aria-current={t === active ? "page" : undefined} className="row" style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8, height: 64, padding: "0 16px", fontWeight: 700, fontSize: 15, color: t === active ? "var(--pitch-t)" : "var(--muted)", borderBottom: t === active ? "3px solid var(--pitch)" : "3px solid transparent" }}>
            <Icon n={t} />{t}
          </button>
        ))}
      </nav>
      {purse}
    </header>
  );
}

// Silver metallic section heading (ported from apps/mobile SectionHeading): vertical gradient clipped to the glyphs, thin bevel.
export const sectionHeading: CSSProperties = {
  fontWeight: 900, letterSpacing: 0.5, textTransform: "uppercase",
  backgroundImage: "linear-gradient(180deg, #FFFFFF 0%, #F5F8FC 50%, #CBDCE8 100%)",
  backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent",
  filter: "drop-shadow(0 -0.5px 0 rgba(255,255,255,0.35)) drop-shadow(0 1px 0 rgba(3,8,24,0.85)) drop-shadow(0 1px 1px rgba(5,12,40,0.6))",
};

/** One back + title row for every pushed screen: 44px arrow, heading beside it, optional right slot. */
export function BackHeader({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <button type="button" aria-label="Back" onClick={onBack ?? (() => history.back())} style={{ all: "unset", marginLeft: -9, cursor: "pointer", boxSizing: "border-box", width: 44, minWidth: 44, height: 44, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink)" }}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
      </button>
      <h1 className="serif" style={{ flex: 1, margin: 0, fontSize: "clamp(20px, 6vw, 24px)", lineHeight: 1.1, ...sectionHeading, fontWeight: 700 }}>{title}</h1>
      {right}
    </div>
  );
}

export function Phone({ active, title, children, noTabs, sub, wideMax = 960, header, bare, backdrop }: { backdrop?: string; bare?: boolean; header?: ReactNode; active: (typeof TABS)[number] | ""; title?: string; sub?: string; children: ReactNode; noTabs?: boolean; wideMax?: number }) {
  const localCr = useGame((s) => s.cr);
  const purse = useServer((s) => s.wallet?.purse_available);
  const currency = useCurrency();
  const wide = useWide();
  const frame = useContext(FrameCtx);
  const staleAt = useStaleAt();
  const waking = useServer((s) => s.waking);
  const auto = !wide && !header && !bare && ((!noTabs && !!active) || (noTabs && !!title));
  const chip = API_ENABLED ? (purse === undefined ? null : <Cr v={formatMoney(purse, currency)} />) : <Cr v={localCr} />;
  return (
    <Bp className="appphone" style={{ width: "100%", maxWidth: wide ? undefined : 480, height: frame ? frame.h : "calc(100dvh / var(--zoom, 1))", margin: "0 auto", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
      {wide && !noTabs && <DeskNav active={active} purse={chip} />}
      {!wide && (header ?? (auto ? <PhoneHeader level1={!title} /> : null))}
      {title && !(header && !wide) && (
        <div style={{ width: "100%", maxWidth: wide ? wideMax : undefined, margin: "0 auto", boxSizing: "border-box" }}>
          <div className="row" style={{ padding: wide ? "24px 24px 8px" : auto ? "14px 20px 0" : "calc(env(safe-area-inset-top) + 16px) 20px 8px", justifyContent: "space-between" }}>
            <div><h1 className="serif" style={{ fontSize: 26, margin: 0, ...sectionHeading }}>{title}</h1>{sub && <div style={{ fontSize: 13, color: "var(--muted)" }}>{sub}</div>}</div>
            {!wide && !auto && !header && !bare && <div className="row" style={{ gap: 6 }}>{chip}</div>}
          </div>
        </div>
      )}
      {API_ENABLED && waking && <div role="status" aria-live="polite" style={{ padding: "8px 20px", fontSize: 13, background: "var(--panel2)", borderBottom: "1px dashed var(--seam)" }}>Waking the server. This can take up to a minute the first time. Nothing is lost, we will keep trying.</div>}
      {API_ENABLED && staleAt !== null && <div role="status" style={{ padding: "8px 20px", fontSize: 13, background: "var(--panel2)", borderBottom: "1px dashed var(--seam)" }}>Offline. Showing data saved {new Date(staleAt).toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}. Actions need a connection.</div>}
      <div className="appscroll" style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
        <div style={{ width: "100%", maxWidth: wide ? wideMax : undefined, margin: "0 auto", boxSizing: "border-box", padding: header && !wide ? "12px 20px 16px" : auto && !title ? "12px 20px 16px" : title ? (wide ? "4px 24px 24px" : "4px 20px 16px") : wide ? "24px 32px 32px" : bare ? "calc(env(safe-area-inset-top) + 8px) 16px 16px" : "calc(env(safe-area-inset-top) + 8px) 20px 16px", display: "flex", flexDirection: "column", gap: 12, minHeight: "100%", ...(backdrop ? { backgroundImage: `url(${backdrop})`, backgroundSize: "100% auto", backgroundPosition: "center top", backgroundRepeat: "no-repeat", backgroundColor: "#001723" } : null) }}><Fragment key={currency}>{children}</Fragment></div>
      </div>
      {!noTabs && !wide && <TabBar active={active} tabs={TABS} onSelect={(t) => navigate(t.toLowerCase())} />}
    </Bp>
  );
}

/* Error line: an icon and words in body text, never coral (coral is for live state only). */
export const ErrText = ({ children, size = 13, id, style }: { children: ReactNode; size?: number; id?: string; style?: CSSProperties }) => (
  <div role="alert" id={id} className="row" style={{ gap: 6, alignItems: "flex-start", fontSize: size, color: "var(--ink)", fontWeight: 600, ...style }}>
    <span aria-hidden style={{ color: "var(--err)", flex: "none", lineHeight: 0, marginTop: 1 }}><Ico n="alert" size={size + 3} /></span><span>{children}</span>
  </div>
);
export const Meter = ({ v, max = 100, color = "var(--pitch)" }: { v: number; max?: number; color?: string }) => (
  <div style={{ height: 6, borderRadius: 6, background: "var(--field)", overflow: "hidden" }}><div style={{ width: `${(v / max) * 100}%`, height: "100%", background: color }} /></div>
);
export const Stat = ({ l, v, s }: { l: string; v: ReactNode; s?: string }) => (
  <div><div className="lbl">{l}</div><div className="serif num" style={{ fontSize: 28, fontWeight: 800 }}>{v}</div>{s && <div style={{ fontSize: 12, color: "var(--muted)" }}>{s}</div>}</div>
);
export const Avatar = ({ n, s = 40 }: { n: string; s?: number }) => (
  <div style={{ width: s, height: s, borderRadius: s, background: "var(--field)", color: "var(--pitch-x)", display: "grid", placeItems: "center", fontWeight: 800, fontSize: s * 0.36, flex: "none" }} aria-hidden>{n.split(" ").map((x) => x[0]).join("")}</div>
);
