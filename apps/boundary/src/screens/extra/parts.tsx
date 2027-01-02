import type { ReactNode } from "react";
import { navigate } from "../../nav";
import { Btn, Empty } from "../match/common";
import { Portrait } from "../../ui/game";
import { useGame } from "../../store";
import { useFocus } from "../../prefs";

export const Back = ({ to, label = "Back" }: { to: string; label?: string }) => (
  <div className="row"><Btn kind="g" label={label} onClick={() => navigate(to)}>{label}</Btn></div>
);

// Feature is off by policy or waits on the backend. Says why and where to go instead.
export const Off = ({ title, why, to = "club", toLabel = "Back to club" }: { title: string; why: string; to?: string; toLabel?: string }) => (
  <Empty title={title} text={why}><Btn kind="s" label={toLabel} onClick={() => navigate(to)}>{toLabel}</Btn></Empty>
);

export const Row = ({ children, label, onClick }: { children: ReactNode; label?: string; onClick?: () => void }) => {
  const st = { padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", fontSize: 14, minHeight: 48 } as const;
  return onClick
    ? <button type="button" className="raise" aria-label={label} onClick={onClick} style={{ ...st, appearance:"none" as const, font:"inherit", color:"inherit", textAlign:"left" as const, boxSizing:"border-box" as const, width:"100%", cursor:"pointer" }}>{children}</button>
    : <div className="raise" style={st}>{children}</div>;
};

export const Switch = ({ label, on, set, hint }: { label: string; on: boolean; set: (v: boolean) => void; hint?: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} className="raise" style={{ appearance:"none" as const, font:"inherit", color:"inherit", textAlign:"left" as const, boxSizing:"border-box" as const, width:"100%", cursor:"pointer", display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", minHeight: 56 }}>
    <span style={{ flex: 1 }}><span style={{ display: "block", fontWeight: 700, fontSize: 15 }}>{label}</span>{hint && <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{hint}</span>}</span>
    <span aria-hidden style={{ width: 48, height: 28, borderRadius: 14, background: on ? "var(--pitch)" : "var(--chip2)", position: "relative", flex: "none" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: 11, background: "var(--on-pitch)", transition: "left .12s" }} />
    </span>
    <span style={{ fontSize: 12, fontWeight: 700, width: 24, color: on ? "var(--pitch-t)" : "var(--muted)" }}>{on ? "On" : "Off"}</span>
  </button>
);

// Player chooser used by the profile and training screens.
export function usePlayer() {
  const squad = useGame((s) => s.squad);
  const f = useFocus();
  const p = squad.find((x) => x.id === f.id) ?? [...squad].sort((a, b) => b.ovr - a.ovr)[0];
  return { p, squad, pick: f.set };
}
export function Picker() {
  const { p, squad, pick } = usePlayer();
  return (
    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }} role="listbox" aria-label="Choose player">
      {squad.map((x) => (
        <button key={x.id} type="button" role="option" aria-selected={x.id === p.id} aria-label={x.name} onClick={() => pick(x.id)} style={{ all: "unset", cursor: "pointer", flex: "none", borderRadius: 6, padding: 3, outline: x.id === p.id ? "2px solid var(--pitch-t)" : "2px solid transparent" }}>
          <Portrait n={x.name} size={48} />
        </button>
      ))}
    </div>
  );
}
