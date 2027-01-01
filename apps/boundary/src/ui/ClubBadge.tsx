import { useId } from "react";

// A club's chosen identity drawn as a shield: kit colours and pattern fill it, the crest emblem sits on top.
// All shapes are original geometric marks; the server stores only the preset names (identity/service.py).
export const KIT_HEX: Record<string, string> = {
  cobalt: "#3D63F5", amber: "#FFB020", coral: "#D93A26", ivory: "#F2F4FA", slate: "#5B6278", plum: "#7A3E8E",
  teal: "#1E9C9C", saffron: "#F28C28", maroon: "#7A1F2B", sky: "#8FB0FF", black: "#0B0C12", silver: "#AEB4C4",
};
const LIGHT = new Set(["amber", "ivory", "sky", "silver", "saffron"]);

const SHIELD = "M22 2l18 6v14c0 12-8 20-18 24C12 42 4 34 4 22V8z";

const EMBLEM: Record<string, string> = {
  shield: "M22 14l7 2.5v5.5c0 5-3.200 8-7 9.500-3.800-1.500-7-4.500-7-9.500v-5.500z",
  bolt: "M24.500 11l-8 13h5.500l-2.500 11 8.500-14h-5.500z",
  star: "M22 11.500l2.900 6.300 6.800.7-5.100 4.600 1.500 6.700L22 26.300l-6 3.500 1.500-6.700-5.100-4.600 6.800-.7z",
  crown: "M13 29h18l1.500-12-6 5-4.500-8-4.500 8-6-5z",
  wave: "M12 21c3-3 5-3 8 0s5 3 8 0 4-2 4-2v4s-1 2-4 4-5 0-8-2-5-2-8 0z",
  peak: "M11 30l7.500-13 3.500 6 3-4.500L33 30z",
  flame: "M22 10c3 5 7 7.500 7 13a7 7 0 0 1-14 0c0-3 1.500-5 3-6.500 0 2.500 1 4 2.500 4.500C20 17 20.500 13.500 22 10z",
  orbit: "M22 15.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 1 0 0-11zM9.500 24.500c4-5 20-9 25-5.500M34.500 17.500c-4 5-20 9-25 5.500",
};

function Pattern({ kind, second }: { kind: string; second: string }) {
  switch (kind) {
    case "stripes": return <g fill={second}>{[8, 16, 24, 32].map((x) => <rect key={x} x={x} y={0} width={3.5} height={48} />)}</g>;
    case "hoops": return <g fill={second}>{[10, 20, 30, 40].map((y) => <rect key={y} x={0} y={y} width={44} height={4} />)}</g>;
    case "sash": return <path d="M4 10L14 4 40 40 30 48z" fill={second} />;
    case "chevron": return <path d="M4 18l18 10 18-10v7L22 35 4 25z" fill={second} />;
    case "halves": return <rect x={22} y={0} width={22} height={48} fill={second} />;
    default: return null;
  }
}

export function ClubBadge({ name, crest, primary, secondary, pattern, size = 40 }:
  { name: string; crest: string; primary: string; secondary: string; pattern: string; size?: number }) {
  const clip = useId();
  const base = KIT_HEX[primary] ?? KIT_HEX.cobalt;
  const second = KIT_HEX[secondary] ?? KIT_HEX.amber;
  // Emblem sits on a small disc so it stays readable over any pattern.
  const disc = LIGHT.has(primary) ? "#0B0C12" : "#F2F4FA";
  const mark = LIGHT.has(primary) ? "#F2F4FA" : base;
  const line = crest === "orbit";
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 44 48" role="img" aria-label={`${name} crest: ${crest}, ${primary} and ${secondary} ${pattern}`} style={{ flex: "none", display: "block" }}>
      <defs><clipPath id={clip}><path d={SHIELD} /></clipPath></defs>
      <g clipPath={`url(#${clip})`}>
        <rect width={44} height={48} fill={base} />
        <Pattern kind={pattern} second={second} />
      </g>
      <path d={SHIELD} fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="1.2" />
      <circle cx={22} cy={22} r={12.5} fill={disc} stroke={second} strokeWidth="1.2" />
      <path d={EMBLEM[crest] ?? EMBLEM.shield} fill={line ? "none" : mark} stroke={line ? mark : "none"} strokeWidth={line ? 1.8 : 0} strokeLinejoin="round" />
    </svg>
  );
}
