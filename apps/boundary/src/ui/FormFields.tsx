import type { ReactNode } from "react";

const CYAN = "#08D5EC";

/** Primary action pinned to the bottom of the scrolling screen, on a solid strip so content never shows through. */
export const StickyBar = ({ children }: { children: ReactNode }) => (
  <div style={{ position: "sticky", bottom: -16, zIndex: 2, background: "var(--paper)", margin: "auto -20px -16px", padding: "10px 20px calc(env(safe-area-inset-bottom) + 16px)", borderTop: "1px solid rgba(255,255,255,.08)" }}>{children}</div>
);

/** The one field shell for the app: label tag above, panel with optional lead icon, counter and valid check. */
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

/** Text field with a note (or the problem) below. Defaults suit a name; pass type/inputMode/lead/counter for email, codes and so on. */
export function TextField({ id, label, note, problem, value, onChange, onEnter, onBlur, placeholder, autoFocus, type, inputMode, autoComplete = "off", autoCapitalize = "words", maxLength = 32, minOk = 2, showCounter = true, lead, ariaLabel }: {
  id: string; label: string; note?: string; problem?: string | null; value: string; onChange: (v: string) => void; onEnter?: () => void; onBlur?: () => void; placeholder?: string; autoFocus?: boolean;
  type?: string; inputMode?: "text" | "email" | "numeric"; autoComplete?: string; autoCapitalize?: string; maxLength?: number; minOk?: number; showCounter?: boolean; lead?: ReactNode; ariaLabel?: string;
}) {
  const ok = !problem && value.trim().length >= minOk;
  return (
    <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
      <GameField id={id} label={label} bad={!!problem} ok={ok} lead={lead} counter={showCounter && value.length >= maxLength - 8 ? `${value.length}/${maxLength}` : undefined}>
        <input id={id} type={type} inputMode={inputMode} value={value} maxLength={maxLength} autoComplete={autoComplete} autoCapitalize={autoCapitalize} autoCorrect="off" spellCheck={false} placeholder={placeholder} autoFocus={autoFocus} aria-label={ariaLabel}
          aria-invalid={!!problem} aria-describedby={problem || note ? `${id}-note` : undefined} onBlur={onBlur} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onEnter?.()} />
      </GameField>
      {(problem || note) && <div id={`${id}-note`} role={problem ? "alert" : undefined} style={{ fontSize: 14, color: problem ? "var(--err)" : "var(--muted)", fontWeight: problem ? 600 : 400 }}>{problem && <span aria-hidden style={{ marginRight: 6 }}>⚠</span>}{problem ?? note}</div>}
    </div>
  );
}

export const GlobeIcon = () => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
);
export const MailIcon = () => (
  <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5l8.5 6.500 8.500-6.500" /></svg>
);
export const ChevronDown = () => (
  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", marginRight: 18, flex: "none", pointerEvents: "none" }}><path d="M5 9l7 7 7-7" /></svg>
);
