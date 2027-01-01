import { API_ENABLED } from "../api/client";
import { loadAccount } from "../api/server";
import { queryClient } from "../api/queries";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, router, type ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { setNav } from "../nav";
import { useSession } from "../session";
import { usePrefs } from "../prefs";
import { CrashScreen } from "../ui/CrashScreen";

// Tabs replace each other, everything else pushes so the browser back button works.
const TAB_IDS = ["home", "market", "squad", "leagues", "club"];
setNav({
  go: (id) => (TAB_IDS.includes(id) ? router.replace(`/${id}` as never) : router.push(`/${id}` as never)),
  back: () => (router.canGoBack() ? router.back() : router.replace("/home" as never)),
});

/** Expo Router shows this instead of a blank page when any screen throws while rendering. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <CrashScreen onRetry={() => void retry()} />;
}

export default function Layout() {
  useEffect(() => { if (API_ENABLED && useSession.getState().user) loadAccount().catch(() => {}); }, []);
  const rm = usePrefs((p) => p.reduceMotion);
  const lt = usePrefs((p) => p.largeText);
  useEffect(() => { if (Platform.OS === "web") (document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom = lt ? "1.3" : ""; document.documentElement.style.setProperty("--zoom", lt ? "1.3" : "1"); }, [lt]);
  useEffect(() => { if (Platform.OS === "web") { if (rm) document.documentElement.setAttribute("data-rm", ""); else document.documentElement.removeAttribute("data-rm"); } }, [rm]);
  useEffect(() => { if (Platform.OS === "web" && !__DEV__ && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const s = document.createElement("style");
    s.textContent = "@font-face{font-family:'Inter Ext';font-weight:400;font-style:normal;font-display:swap;unicode-range:U+20A0-20C0;src:url(/fonts/inter-latin-ext-400-normal.woff2) format('woff2')}@font-face{font-family:'Inter Ext';font-weight:500;font-style:normal;font-display:swap;unicode-range:U+20A0-20C0;src:url(/fonts/inter-latin-ext-500-normal.woff2) format('woff2')}@font-face{font-family:'Inter Ext';font-weight:700;font-style:normal;font-display:swap;unicode-range:U+20A0-20C0;src:url(/fonts/inter-latin-ext-700-normal.woff2) format('woff2')}@font-face{font-family:'Barlow Condensed';font-weight:600;font-style:normal;font-display:swap;src:url(/fonts/barlow-condensed-latin-600-normal.woff2) format('woff2')}@font-face{font-family:'Barlow Condensed';font-weight:700;font-style:normal;font-display:swap;src:url(/fonts/barlow-condensed-latin-700-normal.woff2) format('woff2')}@font-face{font-family:'Barlow Condensed';font-weight:800;font-style:normal;font-display:swap;src:url(/fonts/barlow-condensed-latin-800-normal.woff2) format('woff2')}@font-face{font-family:'Inter';font-weight:400;font-style:normal;font-display:swap;src:url(/fonts/inter-latin-400-normal.woff2) format('woff2')}@font-face{font-family:'Inter';font-weight:500;font-style:normal;font-display:swap;src:url(/fonts/inter-latin-500-normal.woff2) format('woff2')}@font-face{font-family:'Inter';font-weight:700;font-style:normal;font-display:swap;src:url(/fonts/inter-latin-700-normal.woff2) format('woff2')}html,body,#root{height:100%;background:#0B0C12;margin:0}body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent}.appscroll::-webkit-scrollbar{display:none}.appphone .btn,.appphone .row,.appphone .card,.appphone .raise,.appphone .chip{cursor:pointer}.appphone .btn:active{filter:brightness(1.15)}:focus-visible{outline:2px solid #8FB0FF!important;outline-offset:2px}html[data-rm] *,html[data-rm] *::before,html[data-rm] *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}";
    document.head.appendChild(s);
    return () => { s.remove(); };
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false, animation: "none", contentStyle: { backgroundColor: "#0B0C12" } }} />
    </QueryClientProvider>
  );
}
