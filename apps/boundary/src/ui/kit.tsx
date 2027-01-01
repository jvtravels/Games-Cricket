import { useEffect, useState, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode } from "react";
import { navigate } from "../nav";
import { API_ENABLED } from "../api/client";
import { qk, useCached, useWaking } from "../api/queries";
import type { Wallet } from "../api/client";
import { useStaleAt } from "../api/offline";
import { Ico } from "./art";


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
.bp .card{background:var(--card);border:1px solid var(--line);border-radius:6px}
.bp .raise{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .05 0'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E"),linear-gradient(180deg,#1A1D2B,#14161F);border:1px solid var(--line);border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06)}
.bp .glow{border-color:var(--pitch);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 0 0 1px var(--pitch),0 0 24px rgba(61,99,245,.35)}
.bp.appphone{background:radial-gradient(90% 38% at 50% -6%,rgba(61,99,245,.20),transparent 70%),radial-gradient(40% 24% at 6% 0%,rgba(143,176,255,.07),transparent 70%),radial-gradient(40% 24% at 94% 0%,rgba(143,176,255,.07),transparent 70%),var(--paper)}
@keyframes bpRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.appphone .appscroll>div>*{animation:bpRise .3s cubic-bezier(.16,1,.3,1) both}
.appphone .appscroll>div>*:nth-child(2){animation-delay:40ms}.appphone .appscroll>div>*:nth-child(3){animation-delay:80ms}.appphone .appscroll>div>*:nth-child(4){animation-delay:120ms}.appphone .appscroll>div>*:nth-child(n+5){animation-delay:160ms}
.appphone .btn,.appphone button{transition:transform .12s cubic-bezier(.16,1,.3,1),filter .12s}
.appphone .btn:active{transform:scale(.97)}
.bp .lbl{font-size:12px;color:var(--muted);font-weight:600}
.bp .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 20px;border-radius:6px;font-weight:700;font-size:15px;border:1.5px solid transparent;cursor:pointer}
.bp .btn.p{background:var(--pitch);color:var(--on-pitch)}
.bp .btn.s{background:transparent;border-color:var(--line);color:var(--ink)}
.bp .btn.g{background:transparent;color:var(--pitch-t);padding:0 10px}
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
const inr = (v: string | number) => { const n = typeof v === "number" ? v : /^[\d,]+$/.test(v) ? Number(v.replace(/,/g, "")) : NaN; return Number.isFinite(n) ? n.toLocaleString("en-IN") : String(v); };
export const Cr = ({ v, big }: { v: string | number; big?: boolean }) => (
  <span className="chip num" style={{ background: "transparent", border: "1px solid var(--line)", height: big ? 34 : 28, fontSize: big ? 14 : 12, gap: 6, paddingLeft: 6, whiteSpace: "nowrap", flex: "none" }} aria-label={`${v} credits`}>
    <GemMark s={big ? 22 : 18} />{typeof v === "string" && v.startsWith("₹") ? v : `CR ${inr(v)}`}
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

export function useWide() {
  const get = () => (typeof window === "undefined" ? false : window.innerWidth >= 900);
  const [w, setW] = useState(get);
  useEffect(() => {
    const f = () => setW(get());
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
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

/* The prototype's local CR balance. The prototype route registers its store here when it loads
   (screens/demo/DemoRoute.tsx), so this file never imports the prototype store. Phone reads it through one
   useSyncExternalStore call whether or not a store is registered yet, so the hook order never changes. */
type CrSource = { getState: () => { cr: number }; subscribe: (l: () => void) => () => void };
let demoSource: CrSource | null = null;
const crListeners = new Set<() => void>();
export const setDemoCr = (src: CrSource) => {
  demoSource = src;
  src.subscribe(() => crListeners.forEach((l) => l()));
  crListeners.forEach((l) => l());
};
const subscribeCr = (l: () => void) => { crListeners.add(l); return () => { crListeners.delete(l); }; };
const readCr = () => demoSource?.getState().cr ?? 0;

export function Phone({ active, title, children, noTabs, sub, wideMax = 960 }: { active: (typeof TABS)[number] | ""; title?: string; sub?: string; children: ReactNode; noTabs?: boolean; wideMax?: number }) {
  const localCr = useSyncExternalStore(subscribeCr, readCr, readCr);
  const purse = useCached<Wallet>(qk.wallet)?.purse_available;
  const wide = useWide();
  const staleAt = useStaleAt();
  const waking = useWaking();
  const chip = API_ENABLED ? (purse === undefined ? null : <Cr v={purse >= 100 ? `₹${(purse / 100).toFixed(purse % 100 ? 2 : 0)} Cr` : `₹${purse} L`} />) : <Cr v={localCr} />;
  return (
    <Bp className="appphone" style={{ width: "100%", maxWidth: wide ? undefined : 480, height: "calc(100dvh / var(--zoom, 1))", margin: "0 auto", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
      {wide && !noTabs && <DeskNav active={active} purse={chip} />}
      {title && (
        <div style={{ width: "100%", maxWidth: wide ? wideMax : undefined, margin: "0 auto", boxSizing: "border-box" }}>
          <div className="row" style={{ padding: wide ? "24px 24px 8px" : "calc(env(safe-area-inset-top) + 16px) 20px 8px", justifyContent: "space-between" }}>
            <div><h1 className="serif" style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>{title}</h1>{sub && <div style={{ fontSize: 13, color: "var(--muted)" }}>{sub}</div>}</div>
            {!wide && <div className="row" style={{ gap: 6 }}>{chip}</div>}
          </div>
        </div>
      )}
      {API_ENABLED && waking && <div role="status" aria-live="polite" style={{ padding: "8px 20px", fontSize: 13, background: "var(--panel2)", borderBottom: "1px dashed var(--seam)" }}>Waking the server. This can take up to a minute the first time. Nothing is lost, we will keep trying.</div>}
      {API_ENABLED && staleAt !== null && <div role="status" style={{ padding: "8px 20px", fontSize: 13, background: "var(--panel2)", borderBottom: "1px dashed var(--seam)" }}>Offline. Showing data saved {new Date(staleAt).toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}. Actions need a connection.</div>}
      <div className="appscroll" style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
        <div style={{ width: "100%", maxWidth: wide ? wideMax : undefined, margin: "0 auto", boxSizing: "border-box", padding: title ? (wide ? "4px 24px 24px" : "4px 20px 16px") : wide ? "24px 32px 32px" : "calc(env(safe-area-inset-top) + 8px) 20px 16px", display: "flex", flexDirection: "column", gap: 12 }}>{children}</div>
      </div>
      {!noTabs && !wide && (
        <nav className="row" style={{ minHeight: 76, background: "var(--card)", borderTop: "1px solid var(--line)", justifyContent: "space-around", paddingBottom: "max(12px, env(safe-area-inset-bottom))" }} aria-label="Primary">
          {TABS.map((t) => (
            <button key={t} onClick={() => navigate(t.toLowerCase())} aria-current={t === active ? "page" : undefined} style={{ all: "unset", cursor: "pointer", display: "grid", justifyItems: "center", gap: 3, flex: 1, minWidth: 0, minHeight: 48, color: t === active ? "var(--pitch-t)" : "var(--muted)", fontSize: 12, fontWeight: 700, alignContent: "center", boxSizing: "border-box", borderTop: t === active ? "3px solid var(--pitch)" : "3px solid transparent" }}>
              <div style={{ padding: "3px 10px", borderRadius: 6, background: t === active ? "var(--field)" : "transparent" }}><Icon n={t} /></div>{t}
            </button>
          ))}
        </nav>
      )}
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
