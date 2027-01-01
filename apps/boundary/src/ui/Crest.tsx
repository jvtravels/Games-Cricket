// Shared by the server screens and the prototype galleries.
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
