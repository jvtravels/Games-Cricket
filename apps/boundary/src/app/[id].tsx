import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { S, route } from "../registry";
import { navigate } from "../nav";
import { useGame } from "../store";
import { OVERRIDES } from "../screens";
import { API_ENABLED } from "../api/client";
import { useServer } from "../api/server";
import { needsAgeGate } from "../api/age";
import { AgeGate } from "../screens/AgeGate";

// One route renders any screen by id. Taps are resolved to the next screen by the registry rules until each screen is wired to real state.
export default function ScreenRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const known = typeof id === "string" && !!S[id];
  const want = known ? (id as string) : "home";
  // Screens not yet connected to the backend are not reachable; only wired screens and onboarding render.
  const wired = !!OVERRIDES[want] || S[want].group === "Onboarding" || S[want].group === "Tabs";
  const cur = wired ? want : "home";
  const missing = !known || !wired;
  const [toast, setToast] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finish = useGame((s) => s.finish);
  const say = (m: string) => { setToast(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(""), 2200); };

  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    let el = e.target as HTMLElement | null;
    const root = e.currentTarget;
    for (let i = 0; i < 9 && el && el !== root; i++, el = el.parentElement) {
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!t || t.length > 80) continue;
      const to = route(t, cur);
      if (to === cur) return;
      if (to) { if (cur === "s04" && to === "home") finish(); navigate(to); return; }
    }
  };

  const real = !!OVERRIDES[cur];
  const gtoast = useGame((st) => st.toast);
  useEffect(() => { if (!gtoast) return; const t = setTimeout(() => useGame.getState().say(null), 2400); return () => clearTimeout(t); }, [gtoast]);
  const { C } = S[cur];
  // Minimum age 13+: an account the server says never confirmed it waits here (the start screen asks on its own).
  const ageGate = useServer((st) => API_ENABLED && cur !== "s01" && needsAgeGate(st.me));
  if (ageGate) return <AgeGate />;
  if (missing) return (
    <div role="main" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--bg, #0B0C12)", color: "#F2F4FA", textAlign: "center" }}>
      <div style={{ maxWidth: 360 }}>
        <h1 style={{ fontSize: 28, margin: "0 0 8px", fontWeight: 800 }}>{known ? "Not available yet" : "Page not found"}</h1>
        <p style={{ fontSize: 15, opacity: 0.8, margin: "0 0 20px" }}>{known ? "This screen is not part of this build." : "That link does not lead anywhere in Boundary."}</p>
        <button onClick={() => navigate("home")} style={{ minHeight: 48, padding: "0 24px", borderRadius: 6, border: 0, background: "#3D63F5", color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>Back to Home</button>
      </div>
    </div>
  );
  return (
    <div onClickCapture={real ? undefined : (e) => { e.stopPropagation(); onTap(e); }} style={{ position: "relative" }}>
      <C />
      {(toast || gtoast) && <div role="status" style={{ position: "fixed", left: 24, right: 24, bottom: 100, maxWidth: 432, margin: "0 auto", padding: "12px 14px", borderRadius: 6, background: "#F2F4FA", color: "#0B0C12", fontWeight: 600, fontSize: 14, textAlign: "center", zIndex: 10 }}>{toast || gtoast}</div>}
    </div>
  );
}
