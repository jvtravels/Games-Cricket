import { useEffect, type MouseEvent } from "react";
import { S, route } from "../../registry";
import { navigate } from "../../nav";
import { useGame } from "../../store";
import { useSession } from "../../session";
import { NotAvailable } from "../../ui/NotAvailable";
import { Toast } from "../../ui/Toast";
import { OVERRIDES } from "./overrides";
import { setDemoCr } from "../../ui/kit";

setDemoCr(useGame);

/* The local prototype's single route (no EXPO_PUBLIC_API_URL). Taps on screens that are still storyboards are
   resolved to the next screen by the registry rules. This file and everything it imports stay out of the online
   build: app/[id].tsx only loads it when no API is configured. */
export default function DemoRoute({ id }: { id: string | undefined }) {
  const known = typeof id === "string" && !!S[id];
  const want = known ? (id as string) : "home";
  // Only wired screens, onboarding and the tabs render; other storyboards are not reachable.
  const wired = !!OVERRIDES[want] || S[want].group === "Onboarding" || S[want].group === "Tabs";
  const cur = wired ? want : "home";
  const finish = useSession((s) => s.finish);
  // The prototype's auctions and matches advance on a local clock.
  useEffect(() => { const t = setInterval(() => useGame.getState().tick(Date.now()), 1000); return () => clearInterval(t); }, []);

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

  if (!known || !wired) return <NotAvailable known={known} />;
  const real = !!OVERRIDES[cur];
  const { C } = S[cur];
  return (
    <div onClickCapture={real ? undefined : (e) => { e.stopPropagation(); onTap(e); }} style={{ position: "relative" }}>
      <C />
      <Toast />
    </div>
  );
}
