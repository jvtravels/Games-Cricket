/* Boundary 3D object set: lit, shaded, with contact shadows. Original inline SVG, no licensed or real-athlete art.
   Lighting is fixed top-left so every object agrees: highlight top-left, core shadow bottom-right, soft floor shadow. */

const Floor = ({ rx = 40, y = 112 }: { rx?: number; y?: number }) => <ellipse cx="60" cy={y} rx={rx} ry="6" fill="#000" opacity=".5" />;

export const Ball3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Cricket ball">
    <defs>
      <radialGradient id="b3a" cx="33%" cy="27%" r="80%"><stop offset="0" stopColor="#FF8A70" /><stop offset=".45" stopColor="#D93A26" /><stop offset="1" stopColor="#5A140A" /></radialGradient>
      <radialGradient id="b3r" cx="50%" cy="50%" r="50%"><stop offset=".82" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".35" /></radialGradient>
    </defs>
    <Floor rx={34} />
    <circle cx="60" cy="58" r="48" fill="url(#b3a)" />
    <circle cx="60" cy="58" r="48" fill="url(#b3r)" />
    <path d="M16 40c28 18 60 18 88 0" fill="none" stroke="#2A0A05" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round" />
    <path d="M16 38c28 18 60 18 88 0" fill="none" stroke="#FFD27A" strokeWidth="2.4" strokeDasharray="5 5" strokeLinecap="round" />
    <path d="M16 78c28-18 60-18 88 0" fill="none" stroke="#2A0A05" strokeOpacity=".4" strokeWidth="5" strokeLinecap="round" />
    <path d="M16 76c28-18 60-18 88 0" fill="none" stroke="#FFD27A" strokeWidth="2.4" strokeDasharray="5 5" strokeLinecap="round" />
    <ellipse cx="42" cy="32" rx="14" ry="8" fill="#fff" opacity=".35" transform="rotate(-32 42 32)" />
  </svg>
);

export const Bat3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Cricket bat">
    <defs>
      <linearGradient id="bt1" x1="0" x2="1"><stop offset="0" stopColor="#F4D9A0" /><stop offset=".5" stopColor="#D9AE6B" /><stop offset="1" stopColor="#9A6A33" /></linearGradient>
      <linearGradient id="bt2" x1="0" x2="1"><stop offset="0" stopColor="#5B7BFF" /><stop offset="1" stopColor="#1B2557" /></linearGradient>
    </defs>
    <ellipse cx="62" cy="112" rx="34" ry="5" fill="#000" opacity=".45" />
    <g transform="rotate(32 60 60)">
      <rect x="49" y="4" width="16" height="30" rx="4" fill="url(#bt2)" />
      {[10, 15, 20, 25].map((y) => <path key={y} d={`M49 ${y}h16`} stroke="#0B0C12" strokeOpacity=".45" strokeWidth="1.5" />)}
      <rect x="54" y="30" width="6" height="14" fill="#8A5A2B" />
      <path d="M44 44h26v58a13 13 0 01-26 0z" fill="url(#bt1)" />
      <path d="M44 44h8v68a13 13 0 01-8-12z" fill="#fff" opacity=".22" />
      <path d="M64 44h6v58a13 13 0 01-6 8z" fill="#000" opacity=".25" />
      <path d="M57 54v40" stroke="#7A4F22" strokeOpacity=".4" strokeWidth="1.2" />
    </g>
  </svg>
);

export const Stumps3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Stumps and bails">
    <defs>
      <linearGradient id="st1" x1="0" x2="1"><stop offset="0" stopColor="#F4D9A0" /><stop offset=".45" stopColor="#D9AE6B" /><stop offset="1" stopColor="#7A4F22" /></linearGradient>
      <linearGradient id="st2" x1="0" x2="1"><stop offset="0" stopColor="#FFD27A" /><stop offset="1" stopColor="#B87400" /></linearGradient>
    </defs>
    <Floor rx={42} />
    {[34, 54, 74].map((x) => <g key={x}><rect x={x} y="26" width="12" height="82" rx="5" fill="url(#st1)" /><rect x={x} y="104" width="12" height="6" rx="3" fill="#000" opacity=".25" /></g>)}
    <rect x="32" y="19" width="28" height="7" rx="3.5" fill="url(#st2)" />
    <rect x="60" y="19" width="28" height="7" rx="3.5" fill="url(#st2)" transform="rotate(-10 74 22)" />
  </svg>
);

export const Trophy3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Trophy">
    <defs>
      <linearGradient id="tr1" x1="0" x2="1"><stop offset="0" stopColor="#FFE9A8" /><stop offset=".4" stopColor="#FFB020" /><stop offset="1" stopColor="#8A5600" /></linearGradient>
      <linearGradient id="tr2" x1="0" x2="1"><stop offset="0" stopColor="#3A4264" /><stop offset="1" stopColor="#12152A" /></linearGradient>
    </defs>
    <Floor rx={36} />
    <path d="M30 24H14c0 22 8 32 24 34M90 24h16c0 22-8 32-24 34" fill="none" stroke="url(#tr1)" strokeWidth="7" strokeLinecap="round" />
    <path d="M30 14h60v28c0 22-14 34-30 34S30 64 30 42z" fill="url(#tr1)" />
    <path d="M36 16h12v26c0 16 4 26 12 32-14-2-24-14-24-32z" fill="#fff" opacity=".38" />
    <path d="M84 16h6v28c0 14-6 26-18 31 8-6 12-16 12-31z" fill="#000" opacity=".22" />
    <circle cx="60" cy="38" r="9" fill="#8A5600" opacity=".35" />
    <rect x="54" y="74" width="12" height="16" fill="url(#tr1)" />
    <path d="M40 90h40l4 8H36z" fill="url(#tr1)" />
    <rect x="34" y="98" width="52" height="12" rx="3" fill="url(#tr2)" />
    <rect x="34" y="98" width="52" height="3" rx="1.5" fill="#fff" opacity=".18" />
  </svg>
);

export const Coin3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Club coin">
    <defs>
      <radialGradient id="c31" cx="32%" cy="26%" r="85%"><stop offset="0" stopColor="#FFF0B8" /><stop offset=".4" stopColor="#FFB020" /><stop offset="1" stopColor="#8A5600" /></radialGradient>
      <linearGradient id="c32" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E89A00" /><stop offset="1" stopColor="#6A4000" /></linearGradient>
    </defs>
    <Floor rx={38} />
    <circle cx="60" cy="66" r="46" fill="url(#c32)" />
    <circle cx="60" cy="58" r="46" fill="url(#c31)" />
    <circle cx="60" cy="58" r="37" fill="none" stroke="#8A5600" strokeOpacity=".55" strokeWidth="2.5" />
    <circle cx="60" cy="58" r="37" fill="none" stroke="#FFF0B8" strokeOpacity=".5" strokeWidth="1" transform="translate(0 1.5)" />
    <g fill="#8A5600" fillOpacity=".75"><rect x="48" y="40" width="5" height="30" rx="2" /><rect x="57.500" y="40" width="5" height="30" rx="2" /><rect x="67" y="40" width="5" height="30" rx="2" /><rect x="47" y="34" width="12" height="4" rx="2" /><rect x="61" y="34" width="12" height="4" rx="2" /></g>
    <path d="M24 40a40 40 0 0130-20" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const Credit3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Credit gem">
    <Floor rx={34} />
    <polygon points="60,8 104,34 104,82 60,108 16,82 16,34" fill="#1B2557" />
    <polygon points="60,8 104,34 60,58" fill="#8FB0FF" />
    <polygon points="60,8 16,34 60,58" fill="#B7CBFF" />
    <polygon points="16,34 60,58 16,82" fill="#5B7BFF" />
    <polygon points="104,34 60,58 104,82" fill="#2C47B8" />
    <polygon points="16,82 60,58 60,108" fill="#3D63F5" />
    <polygon points="104,82 60,58 60,108" fill="#233A9E" />
    <polygon points="60,8 104,34 104,82 60,108 16,82 16,34" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" strokeLinejoin="round" />
    <polygon points="44,22 56,16 52,30" fill="#fff" opacity=".7" />
  </svg>
);

export const Helmet3 = ({ size = 120 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="Batting helmet">
    <defs>
      <radialGradient id="h31" cx="32%" cy="26%" r="85%"><stop offset="0" stopColor="#7C97FF" /><stop offset=".5" stopColor="#3D63F5" /><stop offset="1" stopColor="#141B45" /></radialGradient>
    </defs>
    <Floor rx={38} />
    <path d="M18 70c0-30 18-50 44-50s40 18 40 44v10H18z" fill="url(#h31)" />
    <path d="M30 40c6-10 16-14 28-14" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="5" strokeLinecap="round" />
    <path d="M58 74h44v6c0 10-8 18-22 20H58z" fill="#0B0C12" />
    {[82, 90, 98].map((x) => <path key={x} d={`M${x} 74v26`} stroke="#9AA1B8" strokeWidth="2.5" />)}
    {[80, 88, 96].map((y) => <path key={y} d={`M58 ${y}h44`} stroke="#9AA1B8" strokeWidth="2.5" />)}
    <path d="M58 74v26" stroke="#9AA1B8" strokeWidth="2.5" />
    <rect x="16" y="68" width="46" height="9" rx="4" fill="#0B0C12" opacity=".5" />
  </svg>
);

export const OBJECTS = [
  ["Ball", Ball3], ["Bat", Bat3], ["Stumps", Stumps3], ["Trophy", Trophy3], ["Coin", Coin3], ["Credit", Credit3], ["Helmet", Helmet3],
] as const;
