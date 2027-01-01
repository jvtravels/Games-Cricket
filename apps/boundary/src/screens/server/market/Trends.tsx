import { useState } from "react";
import { Phone } from "../../../ui/kit";
import { intelApi, type MarketTrends } from "../../../api/intel";
import { BackBtn, State, lakh, useFetched } from "./shared";

// MI-05: market trends. Median sale price by role and rating band, last four weeks. Aggregates only, never clubs.
type Cell = MarketTrends["cells"][number];
const BANDS = ["<60", "60-69", "70-79", "80+"];

function Row({ c, min }: { c: Cell; min: number }) {
  const wk = c.by_week.filter((w) => w.median_lakh != null);
  const first = wk[0]?.median_lakh ?? null, last = wk[wk.length - 1]?.median_lakh ?? null;
  const move = first != null && last != null && wk.length >= 2 ? Math.round(((last - first) / first) * 100) : null;
  return (
    <li style={{ borderTop: "1px dashed var(--line)", padding: "8px 0", display: "grid", gap: 4 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: 14 }}><b>Rated {c.band}</b> <span style={{ color: "var(--muted)", fontSize: 12 }}>{c.sales} sale{c.sales === 1 ? "" : "s"}</span></span>
        <span className="num" style={{ fontWeight: 800 }}>{c.median_lakh == null ? "Too few sales" : lakh(c.median_lakh)}</span>
      </div>
      <div className="row" style={{ gap: 4 }} aria-label={`Weekly medians, oldest first: ${c.by_week.map((w) => (w.median_lakh == null ? "not enough sales" : lakh(w.median_lakh))).join(", ")}`}>
        {c.by_week.map((w) => (
          <span key={w.weeks_ago} className="num" aria-hidden style={{ flex: 1, textAlign: "center", fontSize: 12, padding: "4px 0", borderRadius: 6, border: "1px solid var(--line)", color: w.median_lakh == null ? "var(--muted)" : undefined }}>
            {w.weeks_ago === 0 ? "This wk" : `${w.weeks_ago}w ago`}<br />{w.median_lakh == null ? "–" : lakh(w.median_lakh)}
          </span>
        ))}
      </div>
      {move != null && <div style={{ fontSize: 12, color: move > 0 ? "var(--seam)" : "#8FB0FF" }}>{move === 0 ? "Steady" : move > 0 ? `Up ${move}% over the period` : `Down ${-move}% over the period`}</div>}
      {c.median_lakh == null && <div style={{ fontSize: 12, color: "var(--muted)" }}>A median shows once there are {min} sales.</div>}
    </li>
  );
}

export function ServerTrends() {
  const r = useFetched(() => intelApi.trends(), []);
  const [role, setRole] = useState<string | null>(null);
  const cells = r.data?.cells ?? [];
  const roles = [...new Set(cells.map((c) => c.role))];
  const pick = role ?? roles[0] ?? null;
  const shown = cells.filter((c) => c.role === pick).sort((a, b) => BANDS.indexOf(a.band) - BANDS.indexOf(b.band));
  return (
    <Phone active="Market" title="Market trends" sub={r.data ? `Last ${r.data.weeks} weeks of completed sales` : ""}>
      <BackBtn label="previous screen" />
      {r.error ? <State tone="err" icon="clock" label="Not available" title="Trends didn't load">{r.error}</State>
        : !r.data ? <div style={{ color: "var(--muted)" }}>Loading…</div>
        : cells.length === 0 ? <State icon="gavel" label="No sales yet" title="No completed sales in the last four weeks">Trends appear as auctions complete.</State> : (
          <>
            <div role="tablist" aria-label="Role" className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              {roles.map((x) => <button key={x} role="tab" aria-selected={x === pick} type="button" className={x === pick ? "btn p" : "btn s"} style={{ minHeight: 44, padding: "0 12px" }} onClick={() => setRole(x)}>{x}</button>)}
            </div>
            <section className="card" aria-label={`${pick} prices`} style={{ padding: "4px 14px 8px" }}>
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{shown.map((c) => <Row key={c.band} c={c} min={r.data!.min_sales} />)}</ul>
            </section>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>Median of completed sales. Rating bands use each player&apos;s rating today. Prices are guidance, not a prediction.</div>
          </>
        )}
    </Phone>
  );
}
