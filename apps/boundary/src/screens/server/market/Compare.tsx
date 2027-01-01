import { useLocalSearchParams } from "expo-router";
import { Phone } from "../../../ui/kit";
import { navigate } from "../../../nav";
import { intelApi, type ComparePlayer } from "../../../api/intel";
import { skillName } from "../profile/shared";
import { BackBtn, State, useFetched } from "./shared";

// MI-08: side-by-side comparison of two or three players. Only your own players or players in an open auction.
const ATTRS = ["batting", "power", "pace_handling", "spin_handling", "bowling", "accuracy", "fielding", "composure"] as const;
const ROWS: { k: keyof ComparePlayer; label: string }[] = [{ k: "rating", label: "Rating" }, { k: "potential", label: "Potential" }, { k: "age", label: "Age" },
  ...ATTRS.map((a) => ({ k: a, label: skillName(a) }))];

export function ServerCompare() {
  const { ids } = useLocalSearchParams<{ ids: string }>();
  const list = String(ids ?? "").split(",").filter(Boolean);
  const r = useFetched(() => intelApi.compare(list), [ids]);
  const ps = r.data?.players ?? [];
  const best = (k: keyof ComparePlayer) => (k === "age" ? null : Math.max(...ps.map((p) => Number(p[k]))));
  const cols = `minmax(96px, 1.2fr) repeat(${Math.max(ps.length, 1)}, 1fr)`;
  return (
    <Phone active="Market" title="Compare players" sub="Your players and players up for auction">
      <BackBtn label="previous screen" />
      {list.length < 2 ? <State icon="user" label="Pick players" title="Choose two or three players to compare">Open an auction and use Compare, or compare from a player profile.</State>
        : r.error ? <State tone="err" icon="clock" label="Not available" title="These players can't be compared">{r.error}</State>
        : !r.data ? <div style={{ color: "var(--muted)" }}>Loading…</div> : (
          <section className="card" aria-label="Comparison" style={{ padding: "10px 12px" }}>
            <div role="table" aria-label="Player comparison" style={{ display: "grid", gap: 0 }}>
              <div role="row" style={{ display: "grid", gridTemplateColumns: cols, gap: 6, paddingBottom: 8 }}>
                <span role="columnheader" className="lbl">Player</span>
                {ps.map((p) => (
                  <button role="columnheader" key={p.id} type="button" onClick={() => navigate(`player?p=${p.id}`)} style={{ all: "unset", cursor: "pointer", fontSize: 13, fontWeight: 800, color: "#8FB0FF", overflowWrap: "anywhere", minHeight: 44 }}>
                    {p.name}<br /><span style={{ fontSize: 11, fontWeight: 400, color: "var(--muted)" }}>{p.role}{p.mine ? ", yours" : p.auction_id ? ", on sale" : ""}</span>
                  </button>
                ))}
              </div>
              {ROWS.map(({ k, label }) => {
                const top = best(k);
                return (
                  <div role="row" key={k} style={{ display: "grid", gridTemplateColumns: cols, gap: 6, borderTop: "1px dashed var(--line)", padding: "6px 0" }}>
                    <span role="rowheader" style={{ fontSize: 13, color: "var(--muted)" }}>{label}</span>
                    {ps.map((p) => {
                      const v = Number(p[k]);
                      const lead = top != null && v === top && ps.some((o) => Number(o[k]) !== top);
                      return <span role="cell" key={p.id} className="num" style={{ fontSize: 15, fontWeight: lead ? 800 : 500, color: lead ? "#8FB0FF" : undefined }}>{v}{lead && <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}> (highest)</span>}</span>;
                    })}
                  </div>
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>Highest value in each row is highlighted. Rating is the overall; match strength depends on the phase, see the auction page.</div>
          </section>
        )}
      {ps.filter((p) => p.auction_id).map((p) => <button key={p.id} type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => navigate(`bid?l=${p.auction_id}`)}>Open auction for {p.name}</button>)}
    </Phone>
  );
}
