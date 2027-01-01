import { useEffect, useState } from "react";
import { scoutApi, type ScoutStatus } from "../../api/scout";
import { navigate } from "../../nav";
import { Ico } from "../../ui/art";
import { days } from "./Scout";

/** Club-tab entry to the Scouting screen, with one line on where this week stands.
 *  Hidden while the server flag is off (the call 404s) or the server cannot be reached. */
export function ScoutCard() {
  const [st, setSt] = useState<ScoutStatus | null>(null);
  useEffect(() => { let on = true; scoutApi.status().then((s) => { if (on) setSt(s); }, () => { if (on) setSt(null); }); return () => { on = false; }; }, []);
  if (!st) return null;

  const waiting = st.trips.some((t) => t.open);
  const line = waiting ? "Prospects are waiting. You can sign one before the week ends."
    : st.weekly_trip_available ? `Your weekly scout is ready. A trip costs ${st.fee_coins} Coins.`
    : `Your scout has been out this week. The next trip opens in ${days(st.week_ends_in_seconds)}.`;
  return (
    <button type="button" onClick={() => navigate("scout")} aria-label={`Open scouting. ${line}`} className="raise row"
      style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 12, padding: 12, minHeight: 64, borderRadius: 6, border: "1px solid var(--line)" }}>
      <span style={{ color: "var(--pitch-t)" }}><Ico n="scout" size={24} /></span>
      <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
        <span className="serif" style={{ fontSize: 17, fontWeight: 800 }}>Scouting</span>
        <span style={{ fontSize: 13, color: "var(--muted)" }}>{line}</span>
      </span>
      <span aria-hidden style={{ color: "var(--muted)" }}>›</span>
    </button>
  );
}
