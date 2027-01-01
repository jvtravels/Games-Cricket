import type { CSSProperties } from "react";
import { Ico } from "./art";

// Border colour for an input with a problem: the error outline token, never coral (coral is for live state only).
export const problemBorder = (bad: boolean | undefined) => (bad ? "var(--err)" : "var(--line)");

// Small helper under an input: shows the problem with an icon and words once the person has typed something, else a hint.
export function FieldNote({ id, problem, hint, role, style }: { id: string; problem?: string | null; hint?: string; role?: "status"; style?: CSSProperties }) {
  return (
    <div id={id} role={role ?? (problem ? "alert" : undefined)} aria-live={role ? "polite" : undefined}
      className="row" style={{ minHeight: 18, gap: 6, alignItems: "flex-start", fontSize: 13, fontWeight: problem ? 600 : 400, color: problem ? "var(--ink)" : "var(--muted)", ...style }}>
      {problem && <span aria-hidden style={{ color: "var(--err)", flex: "none", lineHeight: 0, marginTop: 1 }}><Ico n="alert" size={16} /></span>}
      <span>{problem || hint || ""}</span>
    </div>
  );
}
