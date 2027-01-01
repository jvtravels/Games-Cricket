import { useEffect, useState } from "react";
import { progressApi, type Profile } from "../../api/progress";

/** Manager reputation and achievements. Earned only from results and real actions; cosmetic, no perks. */
export function ProfileCard() {
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => { let on = true; progressApi.profile().then((x) => { if (on) setP(x); }).catch(() => {}); return () => { on = false; }; }, []);
  if (!p) return null;
  const { reputation: r, record } = p;
  const earned = p.achievements.filter((a) => a.earned).length;
  return (
    <section className="raise" aria-label="Manager profile" style={{ padding: 12, display: "grid", gap: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <div>
          <div className="lbl">Reputation</div>
          <div className="serif" style={{ fontSize: 20, fontWeight: 800 }}>{r.tier}</div>
        </div>
        <div className="serif num" style={{ fontSize: 26, fontWeight: 800 }} aria-label={`${r.score} reputation points`}>{r.score}</div>
      </div>
      <div className="num" style={{ fontSize: 12, color: "var(--muted)" }}>
        {r.next_tier_at !== null ? `${r.next_tier_at - r.score} points to the next tier. ` : ""}Played {record.played}, won {record.wins}, titles {record.titles}.
      </div>
      <div style={{ borderTop: "1px dashed var(--line)" }} />
      <div className="lbl">Achievements <span className="num">{earned} / {p.achievements.length}</span></div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 6 }}>
        {p.achievements.map((a) => (
          <li key={a.key} aria-label={`${a.title}, ${a.earned ? "earned" : "not yet"}: ${a.how}`} style={{ padding: 8, borderRadius: 6, border: `1px solid ${a.earned ? "var(--seam)" : "var(--line)"}`, opacity: a.earned ? 1 : 0.6 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: a.earned ? "var(--seam)" : "var(--text)" }}>{a.title}</div>
            <div style={{ fontSize: 11, color: "var(--muted)" }}>{a.earned && a.earned_at ? new Date(a.earned_at).toLocaleDateString() : a.how}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
