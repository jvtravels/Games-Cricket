import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { S, route } from "../registry";
import { navigate } from "../nav";
import { useGame } from "../store";
import { OVERRIDES } from "../screens";

// One route renders any screen by id. Taps are resolved to the next screen by the registry rules until each screen is wired to real state.
export default function ScreenRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const want = typeof id === "string" && S[id] ? id : "home";
  // Screens not yet connected to the backend are not reachable; only wired screens and onboarding render.
  const wired = !!OVERRIDES[want] || S[want].group === "Onboarding" || S[want].group === "Tabs";
  const cur = wired ? want : "home";
  useEffect(() => { if (!wired) navigate("home"); }, [wired]);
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
  return (
    <div onClickCapture={real ? undefined : (e) => { e.stopPropagation(); onTap(e); }} style={{ position: "relative" }}>
      <C />
      {(toast || gtoast) && <div role="status" style={{ position: "fixed", left: 24, right: 24, bottom: 100, maxWidth: 432, margin: "0 auto", padding: "12px 14px", borderRadius: 8, background: "#F2F4FA", color: "#0B0C12", fontWeight: 600, fontSize: 14, textAlign: "center", zIndex: 10 }}>{toast || gtoast}</div>}
    </div>
  );
}
