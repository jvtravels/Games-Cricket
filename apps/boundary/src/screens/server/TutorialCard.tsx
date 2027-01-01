import { useEffect, useState } from "react";
import { progressApi, type Tutorial } from "../../api/progress";
import { navigate } from "../../nav";

const ROUTE: Record<string, string> = { club: "club", squad: "squad", market: "market", league: "leagues" };

/** First-week checklist. Each tick comes from the server seeing the real action; hidden once all done. */
export function TutorialCard() {
  const [t, setT] = useState<Tutorial | null>(null);
  useEffect(() => { let on = true; progressApi.tutorial().then((x) => { if (on) setT(x); }).catch(() => {}); return () => { on = false; }; }, []);
  if (!t || t.done === t.total) return null;
  return (
    <section className="raise" aria-label={`Getting started, ${t.done} of ${t.total} done`} style={{ padding: 12, display: "grid", gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="serif" style={{ fontSize: 17, fontWeight: 800 }}>Getting started</div>
        <div className="num" style={{ fontSize: 13, color: "var(--muted)" }}>{t.done} / {t.total}</div>
      </div>
      <div aria-hidden style={{ height: 6, borderRadius: 6, background: "var(--line)", overflow: "hidden" }}>
        <div style={{ width: `${(100 * t.done) / t.total}%`, height: "100%", background: "#3D63F5" }} />
      </div>
      {t.steps.map((s) => (
        <button key={s.key} disabled={s.state !== "todo"} onClick={() => navigate(ROUTE[s.tab] ?? "home")}
          aria-label={`${s.title}: ${s.state === "done" ? "done" : s.state === "locked" ? "add an email to unlock" : s.hint}`}
          className="row" style={{ all: "unset", boxSizing: "border-box", width: "100%", display: "flex", gap: 10, alignItems: "center", minHeight: 44, borderTop: "1px dashed var(--line)", cursor: s.state === "todo" ? "pointer" : "default", opacity: s.state === "locked" ? 0.55 : 1 }}>
          <span aria-hidden style={{ width: 20, height: 20, borderRadius: 20, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 800, background: s.state === "done" ? "#3D63F5" : "transparent", border: s.state === "done" ? "none" : "1px solid var(--line)", color: "#fff" }}>{s.state === "done" ? "✓" : ""}</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: 14, textDecoration: s.state === "done" ? "line-through" : "none" }}>{s.title}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--muted)" }}>{s.state === "locked" ? "Add an email to unlock." : s.hint}</span>
          </span>
          {s.state === "todo" && <span aria-hidden style={{ color: "var(--muted)" }}>›</span>}
        </button>
      ))}
    </section>
  );
}
