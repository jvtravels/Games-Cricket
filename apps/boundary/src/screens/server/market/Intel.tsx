import { useState } from "react";
import { intelApi, type AuctionInsight } from "../../../api/intel";
import { navigate } from "../../../nav";
import { skillName } from "../profile/shared";
import { KV, lakh, useFetched } from "./shared";

// Market intelligence on the auction page (MI-01..11). Guidance from public sales and the public engine
// rules; the server never sends rivals' bids, maxima or a player's retirement age.
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const seam = { borderTop: "1px dashed var(--line)" } as const;
const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function Section({ title, children, label }: { title: string; label?: string; children: React.ReactNode }) {
  return (
    <section className="card" aria-label={label ?? title} style={{ padding: "10px 14px", display: "grid", gap: 6 }}>
      <div className="lbl">{title}</div>
      {children}
    </section>
  );
}

function Risks({ i }: { i: AuctionInsight }) {
  if (i.risks.length === 0) return <Section title="Recruitment risk"><div style={{ fontSize: 14 }}>No risks flagged for your club.</div></Section>;
  return (
    <Section title="Recruitment risk">
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
        {i.risks.map((r) => (
          <li key={r.code} className="row" style={{ gap: 8, alignItems: "flex-start", fontSize: 14 }}>
            <span aria-hidden style={{ marginTop: 6, width: 8, height: 8, borderRadius: 8, flex: "none", background: r.severity === "warn" ? "var(--seam)" : "var(--line)" }} />
            <span><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{r.severity === "warn" ? "Warning: " : "Note: "}</span>{r.text}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Budget({ i, max }: { i: AuctionInsight; max: number }) {
  const b = i.budget;
  const elsewhere = Math.max(0, b.purse_reserved - b.held_here);
  const after = b.purse_available + b.held_here - max;
  return (
    <Section title="Bid budget">
      <KV k="Available purse" v={lakh(b.purse_available)} />
      {b.held_here > 0 && <KV k="Held on this auction" v={lakh(b.held_here)} />}
      <KV k="Held in your other bids" v={lakh(elsewhere)} />
      <div style={seam} />
      <KV k={`Left if ${lakh(max)} is held`} v={<span style={{ color: after < 0 ? "var(--err)" : undefined }}>{after < 0 ? `Short by ${lakh(-after)}` : lakh(after)}</span>} />
      <KV k="Squad places" v={`${b.squad_size} of ${b.squad_max}`} />
    </Section>
  );
}

function Fit({ i }: { i: AuctionInsight }) {
  const f = i.fit, rep = i.replacement;
  const need = f.owned_in_role < f.template_in_role;
  const top = Object.entries(rep?.deltas ?? {}).filter(([, d]) => d !== 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4);
  return (
    <Section title="Squad fit">
      <div style={{ fontSize: 14 }}>
        {need ? `You are short of ${f.role} players (${f.owned_in_role} of ${f.template_in_role}).` : `You have ${f.owned_in_role} ${f.role} players.`}{" "}
        By rating this player would be your {ord(f.rank_in_role)} {f.role.toLowerCase()}.
      </div>
      {i.signals.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid" }} aria-label="Match strengths compared with your squad">
          {i.signals.map((s, n) => (
            <li key={s.key} style={{ ...(n ? seam : {}), padding: "6px 0", display: "grid", gap: 2 }}>
              <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
                <b style={{ fontSize: 14 }}>{s.label}</b>
                <span className="num" style={{ fontSize: 14, fontWeight: 700, color: s.rank === 1 ? "#8FB0FF" : undefined }}>
                  {s.rank === 1 ? "Best in your squad" : `${ord(s.rank)} in your squad`}
                </span>
              </div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{s.why} Score {Math.round(s.value)}{s.squad_best != null ? `, your best ${Math.round(s.squad_best)}` : ""}.</div>
            </li>
          ))}
        </ul>
      )}
      {rep && (
        <>
          <div style={seam} />
          <div style={{ fontSize: 14 }}>Replaces <b>{rep.name}</b> ({rep.rating}, age {rep.age}), your lowest rated {f.role.toLowerCase()}.</div>
          {top.length > 0 && <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{top.map(([k, d]) => `${skillName(k)} ${signed(d)}`).join(", ")}</div>}
          <button type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => navigate(`compare?ids=${i.player_id},${rep.player_id}`)}>Compare with {rep.name}</button>
        </>
      )}
    </Section>
  );
}

function Development({ i }: { i: AuctionInsight }) {
  const d = i.development;
  return (
    <Section title="Development">
      <KV k="Room to grow" v={d.room > 0 ? `${d.rating} to ${d.potential}` : "At potential"} />
      <KV k="Training per session" v={`${d.xp_per_session} XP`} />
      <KV k="Years before decline" v={d.declining ? "Declining now" : String(d.prime_years_left)} />
      <div style={{ fontSize: 13, color: "var(--muted)" }}>{d.note}</div>
    </Section>
  );
}

function Comparables({ i }: { i: AuctionInsight }) {
  const [all, setAll] = useState(false);
  const rows = all ? i.comparables : i.comparables.slice(0, 3);
  return (
    <Section title="Comparable sales">
      {i.comparables.length === 0 ? <div style={{ fontSize: 14, color: "var(--muted)" }}>No similar player has sold in the last {i.valuation.window_days ?? 30} days.</div> : (
        <>
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid" }}>
            {rows.map((c, n) => (
              <li key={`${c.player_id}-${c.sold_at}`} className="row" style={{ ...(n ? seam : {}), gap: 10, padding: "6px 0" }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}><button type="button" onClick={() => navigate(`player?p=${c.player_id}`)} style={{ all: "unset", cursor: "pointer", fontWeight: 700, color: "#8FB0FF" }}>{c.name}</button><br /><span style={{ fontSize: 12, color: "var(--muted)" }}>{c.role}, {c.rating} now, age {c.age}. {day(c.sold_at)}</span></span>
                <span className="num" style={{ fontWeight: 700 }}>{lakh(c.price_lakh)}</span>
              </li>
            ))}
          </ol>
          {i.comparables.length > 3 && <button type="button" className="btn s" style={{ minHeight: 44 }} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${i.comparables.length}`}</button>}
        </>
      )}
    </Section>
  );
}

/** The intelligence panel for a live auction. `max` is the maximum the manager is typing. */
export function BidIntel({ auctionId, max, version }: { auctionId: string; max: number; version: number }) {
  const r = useFetched(() => intelApi.insight(auctionId), [auctionId, version]);
  const i = r.data;
  if (!i) return r.error ? <div role="alert" style={{ fontSize: 13, color: "var(--muted)" }}>Market insight didn&apos;t load. {r.error}</div> : <div style={{ fontSize: 13, color: "var(--muted)" }}>Loading market insight…</div>;
  return (
    <>
      <Budget i={i} max={max} />
      <Risks i={i} />
      <Fit i={i} />
      <Development i={i} />
      <Comparables i={i} />
    </>
  );
}
