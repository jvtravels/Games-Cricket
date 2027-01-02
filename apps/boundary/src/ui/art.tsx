import type { ReactNode } from "react";

/* Boundary art kit: original icons, flat illustrations and one isometric 3D scene.
   Everything is inline SVG drawn for this project (no licensed or real-athlete artwork).
   Colours come from the .bp CSS variables defined in kit.tsx. */

/* ---------- Icons: 24 grid, 1.75 stroke, round caps, no fills ---------- */
export const ICONS: Record<string, ReactNode> = {
  ball: <><circle cx="12" cy="12" r="9" /><path d="M4.5 8.5c4 2.2 11 2.2 15 0M4.5 15.5c4-2.2 11-2.2 15 0" strokeDasharray="1.6 2.2" /></>,
  stumps: <><path d="M8 20V8M12 20V8M16 20V8M7 20h10" /><path d="M8 6h4M12 6h4" /></>,
  bat: <><path d="M14.5 3.5l6 6-9 9-3.2-.4-.8-3.2z" /><path d="M7.5 15l-4 4.5" /></>,
  gavel: <><path d="M12 4l6 6-3 3-6-6z" /><path d="M13.500 11.500L5 20" /><path d="M14 20h7" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  swap: <><path d="M4 8h14l-3-3M20 16H6l3 3" /></>,
  coin: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></>,
  credit: <><rect x="4.5" y="4.5" width="15" height="15" rx="2" /><path d="M9 12h6M12 9v6" /></>,
  shield: <path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" />,
  trophy: <><path d="M7 4h10v5a5 5 0 01-10 0zM12 14v4M8 20h8" /><path d="M7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3" /></>,
  chart: <><path d="M4 20V4M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>,
  bell: <><path d="M6 17V11a6 6 0 1112 0v6l1.5 2h-15z" /><path d="M10 21h4" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V8a4 4 0 018 0v2.5" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-4 3-6 7-6s7 2 7 6" /></>,
  train: <><path d="M4 12h3M17 12h3M7 8v8M17 8v8M7 12h10" /></>,
  scout: <><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.5" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.8 2.8L16.5 9.5" /></>,
};

export const Ico = ({ n, size = 24, color = "currentColor" }: { n: keyof typeof ICONS | string; size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[n]}</svg>
);

/* ---------- Flat illustrations (used on data screens and empty states) ---------- */
export const BallFlat = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
    <circle cx="60" cy="60" r="54" fill="var(--ball)" />
    <path d="M14 38c28 16 64 16 92 0M14 82c28-16 64-16 92 0" fill="none" stroke="var(--bail)" strokeWidth="3" strokeDasharray="5 6" strokeLinecap="round" />
  </svg>
);

export const StumpsFlat = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
    <rect x="36" y="34" width="9" height="66" rx="3" fill="var(--ink)" />
    <rect x="55.5" y="34" width="9" height="66" rx="3" fill="var(--ink)" />
    <rect x="75" y="34" width="9" height="66" rx="3" fill="var(--ink)" />
    <rect x="38" y="26" width="22" height="6" rx="3" fill="var(--bail)" />
    <rect x="60" y="26" width="22" height="6" rx="3" fill="var(--bail)" transform="rotate(-14 71 29)" />
    <path d="M24 104h72" stroke="var(--line)" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const PitchTop = ({ w = 220 }: { w?: number }) => (
  <svg width={w} height={w * 1.35} viewBox="0 0 220 297" aria-hidden>
    <ellipse cx="110" cy="148" rx="104" ry="140" fill="var(--field)" stroke="var(--line)" strokeWidth="2" />
    <ellipse cx="110" cy="148" rx="66" ry="90" fill="none" stroke="var(--bail)" strokeWidth="1.5" strokeDasharray="4 6" opacity=".7" />
    <rect x="92" y="58" width="36" height="180" fill="var(--chip2)" stroke="var(--line)" />
    <path d="M86 78h48M86 218h48" stroke="var(--ink)" strokeWidth="2" />
    <path d="M104 78v-6M110 78v-6M116 78v-6M104 218v6M110 218v6M116 218v6" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
    <circle cx="110" cy="116" r="5" fill="var(--ball)" />
  </svg>
);

/* ---------- Isometric 3D scene ----------
   True isometric projection computed in code: screen x = (gx - gy) * cos30 * s, y = (gx + gy) * 0.5 * s.
   Layers back to front: outfield disc, boundary ring, pitch strip, creases, stumps (with height), ball and its shadow. */
const S = 13;
const iso = (gx: number, gy: number, gz = 0): [number, number] => [(gx - gy) * 0.866 * S, (gx + gy) * 0.5 * S - gz * S];
const pts = (a: [number, number][]) => a.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const ring = (r: number, n = 72) => Array.from({ length: n }, (_, i) => iso(Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r));

export function IsoScene({ width = 520 }: { width?: number }) {
  const L = 11; // half pitch length along x
  const W = 1.6; // half pitch width
  const stump = (gx: number, gy: number) => {
    const [bx, by] = iso(gx, gy, 0);
    const [tx, ty] = iso(gx, gy, 3.4);
    return <line key={`${gx}${gy}`} x1={bx} y1={by} x2={tx} y2={ty} stroke="var(--ink)" strokeWidth="3.2" strokeLinecap="round" />;
  };
  const bail = (gx: number) => {
    const [a, b] = iso(gx, -0.55, 3.55);
    const [c, d] = iso(gx, 0.55, 3.55);
    return <line x1={a} y1={b} x2={c} y2={d} stroke="var(--bail)" strokeWidth="3" strokeLinecap="round" />;
  };
  const [ballX, ballY] = iso(2.5, 0.2, 1.1);
  const [shX, shY] = iso(2.5, 0.2, 0);
  return (
    <svg width={width} height={width * 0.6} viewBox="-230 20 460 276" role="img" aria-label="Isometric cricket ground with a pitch, stumps and a ball in flight">
      <defs>
        <radialGradient id="bp-ball" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#FF7A62" /><stop offset=".55" stopColor="#D93A26" /><stop offset="1" stopColor="#7A1F12" /></radialGradient>
        <linearGradient id="bp-pitch" x1="0" x2="1"><stop offset="0" stopColor="#B9A06A" /><stop offset="1" stopColor="#CDB57E" /></linearGradient>
        <radialGradient id="bp-ground" cx="50%" cy="45%" r="60%"><stop offset="0" stopColor="#26357A" /><stop offset="1" stopColor="#151C45" /></radialGradient>
      </defs>
      <g transform="translate(0 150)">
        <polygon points={pts(ring(14).map(([x, y]) => [x, y + 10] as [number, number]))} fill="#080A18" />
        <polygon points={pts(ring(14))} fill="url(#bp-ground)" stroke="var(--line)" strokeWidth="2" />
        <polygon points={pts(ring(10.2))} fill="none" stroke="var(--bail)" strokeWidth="1.5" strokeDasharray="5 7" opacity=".7" />
        <polygon points={pts([iso(-L, -W), iso(L, -W), iso(L, W), iso(-L, W)])} fill="url(#bp-pitch)" stroke="var(--line)" />
        {[-L + 1.2, L - 1.2].map((x) => <polyline key={x} points={pts([iso(x, -W - 0.4), iso(x, W + 0.4)])} fill="none" stroke="var(--ink)" strokeWidth="1.6" opacity=".85" />)}
        {[-1, 1].map((sgn) => <g key={sgn}>{[-0.5, 0, 0.5].map((o) => stump(sgn * (L - 1.2), o))}{bail(sgn * (L - 1.2))}</g>)}
        <ellipse cx={shX} cy={shY + 2} rx="13" ry="5" fill="#000" opacity=".45" />
        <circle cx={ballX} cy={ballY} r="12" fill="url(#bp-ball)" />
        <path d={`M${ballX - 10} ${ballY - 4}c6 4 14 4 20 0`} fill="none" stroke="var(--bail)" strokeWidth="1.6" strokeDasharray="2.5 3" strokeLinecap="round" />
        <ellipse cx={ballX - 4} cy={ballY - 5} rx="3.5" ry="2.2" fill="#fff" opacity=".35" />
      </g>
    </svg>
  );
}

/* Shaded sphere for rewards and loading. Gradient gives the volume; the seam is the brand motif. */
export const Ball3D = ({ size = 160 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 160 160" aria-hidden>
    <defs>
      <radialGradient id="bp-ball3" cx="34%" cy="28%" r="78%"><stop offset="0" stopColor="#FF7D64" /><stop offset=".5" stopColor="#D93A26" /><stop offset="1" stopColor="#6A1A0E" /></radialGradient>
    </defs>
    <ellipse cx="80" cy="146" rx="46" ry="8" fill="#000" opacity=".5" />
    <circle cx="80" cy="76" r="62" fill="url(#bp-ball3)" />
    <path d="M26 52c34 20 74 20 108 0M26 100c34-20 74-20 108 0" fill="none" stroke="var(--bail)" strokeWidth="3" strokeDasharray="6 7" strokeLinecap="round" />
    <ellipse cx="58" cy="44" rx="14" ry="8" fill="#fff" opacity=".28" transform="rotate(-30 58 44)" />
  </svg>
);
