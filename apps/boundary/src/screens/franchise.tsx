import { useId, useState, type ReactNode } from "react";
import { create } from "zustand";
import { Phone, ErrText, BackHeader } from "../ui/kit";
import { ClubBadge, KIT_HEX } from "../ui/ClubBadge";
import { navigate } from "../nav";

// Onboarding in two steps (owner reference 2027-01-02): 1 "Create your franchise", 2 "Customize franchise".
// The starting squad is no longer a step: the server grants it with the franchise and it shows on the Squad tab.

export const CYAN = "#08D5EC";

/** Free original presets, the same lists the server accepts (backend identity/service.py). */
export const CRESTS: { key: string; label: string }[] = [
  { key: "bolt", label: "Lightning" }, { key: "crown", label: "Royal" }, { key: "flame", label: "Fire" }, { key: "shield", label: "Shield" },
  { key: "star", label: "Star" }, { key: "wave", label: "Wave" }, { key: "peak", label: "Peak" }, { key: "orbit", label: "Orbit" },
];
// Six kit colours in the Floodlight palette (no green). The server accepts more, but never two equal colours.
export const KIT_COLOURS: { key: string; label: string }[] = [
  { key: "cobalt", label: "Blue" }, { key: "coral", label: "Red" }, { key: "amber", label: "Yellow" },
  { key: "plum", label: "Purple" }, { key: "ivory", label: "White" }, { key: "black", label: "Black" },
];
export const PATTERNS: { key: string; label: string }[] = [
  { key: "solid", label: "Plain" }, { key: "stripes", label: "Stripes" }, { key: "hoops", label: "Hoops" },
  { key: "sash", label: "Strike" }, { key: "chevron", label: "Chevron" }, { key: "halves", label: "Halves" },
];
const labelOf = (list: { key: string; label: string }[], k: string) => list.find((x) => x.key === k)?.label ?? k;

export interface Draft { city?: string; manager: string; name: string; country: string | null; countryName: string; crest: string; primary: string; secondary: string; pattern: string }
export const EMPTY_DRAFT: Draft = { manager: "", name: "", country: null, countryName: "", crest: "bolt", primary: "cobalt", secondary: "ivory", pattern: "sash" };
/** Carries step 1 to step 2. Transient UI state only; nothing is sent until "Create franchise". */
export const useDraft = create<{ d: Draft; set: (p: Partial<Draft>) => void; clear: () => void }>()((put, get) => ({
  d: EMPTY_DRAFT, set: (p) => put({ d: { ...get().d, ...p } }), clear: () => put({ d: EMPTY_DRAFT }),
}));

/** An emoji flag from an ISO-2 code. Decorative only: the country name is always written beside it. */
export const flagOf = (code: string | null) => code && /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))) : "";

const TEAL_B = "#7396AA";

export function StepHeader({ step, title, onBack }: { step: 1 | 2; title: string; onBack?: () => void }) {
  return (
    <div>
      <BackHeader title={title} onBack={onBack} right={<span className="num" aria-label={`Step ${step} of 2`} style={{ fontSize: 14, fontWeight: 600, color: "var(--muted)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{step}/2</span>} />
      <div role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step} style={{ display: "flex", gap: 12, marginTop: 6 }}>
        <span style={{ flex: 1, height: 4, background: CYAN }} />
        <span style={{ flex: 1, height: 4, background: step === 2 ? CYAN : "rgba(255,255,255,.22)" }} />
      </div>
    </div>
  );
}

export const Heading = ({ children }: { children: ReactNode }) => (
  <h1 className="serif" style={{ margin: "14px 0 0", fontStyle: "italic", textTransform: "uppercase", fontSize: 26, lineHeight: 1.05, fontWeight: 800, letterSpacing: ".01em" }}>{children}</h1>
);

/** A jersey drawn from the same kit choices as the crest. Original art; the chest mark is the chosen crest. */
export function Jersey({ primary, secondary, pattern, crest, size = 120, name }: { primary: string; secondary: string; pattern: string; crest: string; size?: number; name: string }) {
  const clip = useId();
  const a = KIT_HEX[primary] ?? KIT_HEX.cobalt, b = KIT_HEX[secondary] ?? KIT_HEX.ivory;
  const BODY = "M34 8L16 16 3 40l15 8 8-10v56h48V38l8 10 15-8L84 16 66 8Q50 26 34 8z";
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Jersey: ${labelOf(KIT_COLOURS, primary)} with ${labelOf(KIT_COLOURS, secondary)} ${labelOf(PATTERNS, pattern).toLowerCase()} for ${name}`} style={{ display: "block" }}>
        <defs><clipPath id={clip}><path d={BODY} /></clipPath></defs>
        <g clipPath={`url(#${clip})`}>
          <rect width="100" height="100" fill={a} />
          {/* sleeves in the second colour */}
          <rect x="0" y="0" width="26" height="60" fill={b} /><rect x="74" y="0" width="26" height="60" fill={b} />
          {pattern === "stripes" && [38, 48, 58].map((x) => <rect key={x} x={x} y="0" width="4" height="100" fill={b} />)}
          {pattern === "hoops" && [50, 64, 78].map((y) => <rect key={y} x="0" y={y} width="100" height="6" fill={b} />)}
          {pattern === "sash" && <path d="M26 14L44 8 74 70 74 100 60 100 26 40z" fill={b} opacity="0.95" />}
          {pattern === "chevron" && <path d="M26 44l24 16 24-16v12L50 72 26 56z" fill={b} />}
          {pattern === "halves" && <rect x="50" y="0" width="50" height="100" fill={b} />}
          <path d="M34 8Q50 26 66 8" fill="none" stroke={b} strokeWidth="3" />
        </g>
        <path d={BODY} fill="none" stroke="#5F8398" strokeWidth="1" strokeLinejoin="round" />
      </svg>
      <div style={{ position: "absolute", left: "55%", top: "26%", lineHeight: 0 }}><ClubBadge name={name} crest={crest} primary={primary} secondary={secondary} pattern="solid" size={size * 0.17} /></div>
    </div>
  );
}

function Swatches({ label, value, onPick, disabled }: { label: string; value: string; onPick: (k: string) => void; disabled?: string }) {
  const id = useId();
  return (
    <div>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <span id={id} style={{ fontSize: 17, fontWeight: 700 }}>{label}</span>
        <span style={{ fontSize: 16 }}>{labelOf(KIT_COLOURS, value)}</span>
      </div>
      <div role="radiogroup" aria-labelledby={id} style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8, marginTop: 10 }}>
        {KIT_COLOURS.map((c) => {
          const on = c.key === value, off = c.key === disabled;
          const dark = ["ivory", "amber"].includes(c.key);
          return (
            <button key={c.key} type="button" role="radio" aria-checked={on} aria-disabled={off} aria-label={`${c.label}${on ? ", selected" : off ? ", used by the other colour" : ""}`}
              onClick={() => !off && onPick(c.key)}
              style={{ all: "unset", cursor: off ? "not-allowed" : "pointer", boxSizing: "border-box", height: 44, display: "grid", placeItems: "center", background: KIT_HEX[c.key], opacity: off ? 0.35 : 1, position: "relative", border: on ? `3px solid ${CYAN}` : `1px solid ${TEAL_B}` }}>
              {off && <svg aria-hidden width="100%" height="100%" viewBox="0 0 10 10" preserveAspectRatio="none" style={{ position: "absolute", inset: 0 }}><path d="M0 10L10 0" stroke="#fff" strokeWidth="0.6" vectorEffect="non-scaling-stroke" /></svg>}
              {on && <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={dark ? "#0B0C12" : "#fff"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.500l4.500 4.500L19 7" /></svg>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Step 2. Pure view: the parent owns creation, so the canvas prototype and the real server screen share it. */
export function CustomizeFranchise({ busy, err, onBack, onCreate }: { busy: boolean; err: string; onBack: () => void; onCreate: () => void }) {
  const d = useDraft((s) => s.d), set = useDraft((s) => s.set);
  const [patternOpen, setPatternOpen] = useState(false);
  const shown = CRESTS.slice(0, 4);
  const name = d.name || "Your franchise";
  const pickPrimary = (k: string) => set({ primary: k, secondary: d.secondary === k ? (k === "ivory" ? "cobalt" : "ivory") : d.secondary });
  const randomize = () => {
    const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
    const primary = pick(KIT_COLOURS).key;
    set({ crest: pick(CRESTS.slice(0, 4)).key, primary, secondary: pick(KIT_COLOURS.filter((c) => c.key !== primary)).key, pattern: pick(PATTERNS).key });
  };
  return (
    <Phone active="" noTabs>
      <StepHeader step={2} title="Customize franchise" onBack={onBack} />
      <div style={{ border: "1px solid #5F8398", padding: "18px 12px 14px", display: "grid", justifyItems: "center", gap: 6 }}>
        <div className="row" style={{ gap: 18, alignItems: "center", justifyContent: "center" }}>
          <ClubBadge name={name} crest={d.crest} primary={d.primary} secondary={d.secondary} pattern={d.pattern} size={96} />
          <Jersey name={name} crest={d.crest} primary={d.primary} secondary={d.secondary} pattern={d.pattern} size={112} />
        </div>
        <div className="serif" style={{ fontStyle: "italic", textTransform: "uppercase", fontSize: 26, fontWeight: 800, textAlign: "center", lineHeight: 1.1, wordBreak: "break-word" }}>{name}</div>
        <div style={{ fontSize: 16 }}><span aria-hidden style={{ marginRight: 8 }}>{flagOf(d.country)}</span>{d.countryName}</div>
        <button type="button" onClick={randomize} style={{ all: "unset", cursor: "pointer", color: CYAN, fontSize: 16, fontWeight: 600, minHeight: 44, display: "inline-flex", alignItems: "center", gap: 10 }}>
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={CYAN} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>Randomize design
        </button>
      </div>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <span id="crest-label" className="serif" style={{ fontStyle: "italic", textTransform: "uppercase", fontSize: 20, fontWeight: 800 }}>Franchise crest</span>
      </div>
      <div role="radiogroup" aria-labelledby="crest-label" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginTop: -6 }}>
        {shown.map((c) => {
          const on = c.key === d.crest;
          return (
            <button key={c.key} type="button" role="radio" aria-checked={on} aria-label={`${c.label} crest${on ? ", selected" : ""}`} onClick={() => set({ crest: c.key })}
              style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", position: "relative", minHeight: 72, display: "grid", placeItems: "center", border: on ? `3px solid ${CYAN}` : "1px solid #5F8398" }}>
              {on && <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={CYAN} strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", top: 4, right: 4 }}><path d="M5 12.500l4.500 4.500L19 7" /></svg>}
              <ClubBadge name={name} crest={c.key} primary={d.primary} secondary={d.secondary} pattern={d.pattern} size={44} />
            </button>
          );
        })}
      </div>
      <Swatches label="Primary color" value={d.primary} onPick={pickPrimary} />
      <Swatches label="Secondary color" value={d.secondary} onPick={(k) => set({ secondary: k })} disabled={d.primary} />
      <div>
        <button type="button" aria-expanded={patternOpen} onClick={() => setPatternOpen(!patternOpen)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", border: "1px solid #5F8398", minHeight: 56, display: "flex", alignItems: "center", gap: 14, padding: "0 14px" }}>
          <Jersey name={name} crest={d.crest} primary={d.primary} secondary={d.secondary} pattern={d.pattern} size={40} />
          <span aria-hidden style={{ width: 1, alignSelf: "stretch", margin: "10px 0", background: "#5F8398" }} />
          <span style={{ flex: 1, fontSize: 17 }}>Jersey pattern</span>
          <span style={{ fontSize: 17 }}>{labelOf(PATTERNS, d.pattern)}</span>
          <span aria-hidden style={{ fontSize: 22 }}>{patternOpen ? "⌄" : "›"}</span>
        </button>
        {patternOpen && (
          <div role="radiogroup" aria-label="Jersey pattern" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginTop: 8 }}>
            {PATTERNS.map((p) => {
              const on = p.key === d.pattern;
              return (
                <button key={p.key} type="button" role="radio" aria-checked={on} aria-label={`${p.label}${on ? ", selected" : ""}`} onClick={() => set({ pattern: p.key })}
                  style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", minHeight: 84, display: "grid", placeItems: "center", alignContent: "center", border: on ? `3px solid ${CYAN}` : "1px solid #5F8398" }}>
                  <Jersey name={name} crest={d.crest} primary={d.primary} secondary={d.secondary} pattern={p.key} size={48} />
                  <span style={{ fontSize: 13 }}>{p.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {err && <ErrText size={14}>{err}</ErrText>}
      <StickyBar><button className="btn p" disabled={busy} onClick={onCreate} style={{ minHeight: 54, width: "100%", fontSize: 16 }}>{busy ? "Creating…" : "Create franchise"}</button></StickyBar>
    </Phone>
  );
}

export const goStep2 = () => navigate("s04");

/** A game-style field: cut corners, a cobalt edge bar that turns cyan with a cobalt glow while active, a live counter and a check when valid. */
/** Primary action pinned to the bottom of the scrolling screen, on a solid strip so content never shows through. */
export const StickyBar = ({ children }: { children: ReactNode }) => (
  <div style={{ position: "sticky", bottom: -16, marginTop: "auto", zIndex: 2, background: "var(--paper)", margin: "auto -20px -16px", padding: "10px 20px calc(env(safe-area-inset-bottom) + 16px)", boxShadow: "none", borderTop: "1px dashed var(--seam-soft)" }}>{children}</div>
);

export function GameField({ id, label, bad, ok, counter, lead, trail, children }: { id: string; label: string; bad?: boolean; ok?: boolean; counter?: string; lead?: ReactNode; trail?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <label htmlFor={id} className="gf-tag">{label}</label>
      <div className={`gf${bad ? " bad" : ""}`}>
        <div className="gf-o"><div className="gf-i">
          {lead && <span style={{ position: "relative", width: 22, height: 22, marginLeft: 16, flex: "none", display: "grid", placeItems: "center" }}>{lead}</span>}
          {children}
          {counter && !ok && <span className="num" aria-hidden style={{ fontSize: 13, color: "var(--muted)", marginRight: 22 }}>{counter}</span>}
          {ok && !bad && <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={CYAN} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 22, flex: "none" }}><path d="M5 12.500l4.500 4.500L19 7" /></svg>}
          {trail}
        </div></div>
      </div>
    </div>
  );
}

/** Step 1 text field: GameField plus a note (or the problem) below. */
export function TextField({ id, label, note, problem, value, onChange, onEnter, placeholder, autoFocus }: {
  id: string; label: string; note: string; problem?: string | null; value: string; onChange: (v: string) => void; onEnter?: () => void; placeholder?: string; autoFocus?: boolean;
}) {
  const ok = !problem && value.trim().length >= 2;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <GameField id={id} label={label} bad={!!problem} ok={ok} counter={`${value.length}/32`}>
        <input id={id} value={value} maxLength={32} autoComplete="off" autoCapitalize="words" spellCheck={false} placeholder={placeholder} autoFocus={autoFocus}
          aria-invalid={!!problem} aria-describedby={`${id}-note`} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onEnter?.()} />
      </GameField>
      <div id={`${id}-note`} role={problem ? "alert" : undefined} style={{ fontSize: 14, color: problem ? "var(--err)" : "var(--muted)", fontWeight: problem ? 600 : 400 }}>{problem && <span aria-hidden style={{ marginRight: 6 }}>⚠</span>}{problem ?? note}</div>
    </div>
  );
}

export const GlobeIcon = () => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
);
export const ChevronDown = () => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", marginRight: 18, flex: "none", pointerEvents: "none" }}><path d="M5 9l7 7 7-7" /></svg>
);
