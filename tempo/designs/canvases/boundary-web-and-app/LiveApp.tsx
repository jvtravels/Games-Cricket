// Renders a screen of the real app (apps/boundary) live in a 390x844 frame, straight from the production registry.
// It is the same component, store and navigation the app uses: tap through it, place bids, watch the timers run.
// Each board keeps its own screen history; the offline store is shared, like one player using the app.
import { useEffect, useMemo, useState, type ComponentType, type MouseEvent } from "react";
import { S, route } from "../../../../apps/boundary/src/registry";
import { OVERRIDES } from "../../../../apps/boundary/src/screens";
import { ParamsCtx, setNav } from "../../../../apps/boundary/src/nav";
import { useGame } from "../../../../apps/boundary/src/store";
import { FrameCtx } from "../../../../apps/boundary/src/ui/kit";

type Loc = { id: string; params: Record<string, string> };
const parse = (to: string): Loc => {
  const [id, q = ""] = to.split("?");
  return { id, params: Object.fromEntries(new URLSearchParams(q)) };
};

// The app's navigate() is global, so route it to whichever board the player last touched.
let activeGo: (to: string) => void = () => {};
let activeBack: () => void = () => {};
setNav({ go: (to) => activeGo(to), back: () => activeBack() });

let started = false;
function start() {
  if (started) return;
  started = true;
  useGame.setState({ onboarded: true, user: { email: "demo@boundary.test", provider: "email" } });
  // The app root ticks once a second so auction and match clocks run.
  setInterval(() => useGame.getState().tick(Date.now()), 1000);
}

const FRAME = { w: 390, h: 844 };
const FIRST_PARAMS: Record<string, Record<string, string>> = { bid: { l: "L1_0" }, s09: { l: "L1_0" }, s16: { p: "p1" }, player: { p: "p1" } };
const cache: Record<string, ComponentType> = {};

export function live(start0: string): ComponentType {
  return (cache[start0] ??= function ProdScreen() {
    start();
    const [stack, setStack] = useState<Loc[]>([{ id: start0, params: FIRST_PARAMS[start0] ?? {} }]);
    const cur = stack[stack.length - 1];
    const claim = () => {
      activeGo = (to) => setStack((s) => [...s, parse(to)]);
      activeBack = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    };
    const frame = useMemo(() => FRAME, []);
    const known = !!S[cur.id];
    const C = (OVERRIDES[cur.id] ?? S[cur.id]?.C) as ComponentType | undefined;
    // Screens not yet wired to real state resolve taps by the registry rules, exactly as the app route does.
    const real = !!OVERRIDES[cur.id];
    const onTap = (e: MouseEvent<HTMLDivElement>) => {
      let el = e.target as HTMLElement | null;
      for (let i = 0; i < 9 && el && el !== e.currentTarget; i++, el = el.parentElement) {
        const t = (el.textContent || "").replace(/\s+/g, " ").trim();
        if (!t || t.length > 80) continue;
        const to = route(t, cur.id);
        if (to === cur.id) return;
        if (to) { setStack((s) => [...s, parse(to)]); return; }
      }
    };
    useEffect(() => { claim(); }, []);
    return (
      <FrameCtx.Provider value={frame}>
        <ParamsCtx.Provider value={cur.params}>
          <div
            onPointerDownCapture={claim}
            onClickCapture={real ? undefined : (e) => { e.stopPropagation(); onTap(e); }}
            style={{ width: 390, height: 844, overflow: "hidden", position: "relative", background: "#0B0C12", border: "1px solid #2A2D3A" }}
          >
            {known && C ? <C key={cur.id + JSON.stringify(cur.params)} /> : <div style={{ padding: 24, color: "#F2F4FA" }}>Screen “{cur.id}” is not in the app.</div>}
          </div>
        </ParamsCtx.Provider>
      </FrameCtx.Provider>
    );
  });
}
