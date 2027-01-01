import { navigate } from "../../nav";
import { Btn, Empty } from "../match/common";
import { Portrait } from "../../ui/game";
import { useGame } from "../../store";
import { useFocus } from "../../prefs";

export { Back, Row, Switch } from "../../ui/parts";

// Feature is off by policy or waits on the backend. Says why and where to go instead.
export const Off = ({ title, why, to = "club", toLabel = "Back to club" }: { title: string; why: string; to?: string; toLabel?: string }) => (
  <Empty title={title} text={why}><Btn kind="s" label={toLabel} onClick={() => navigate(to)}>{toLabel}</Btn></Empty>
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
