import { API_ENABLED } from "../api/client";
import { useServer } from "../api/server";
import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { setNav } from "../nav";
import { useGame } from "../store";

// Tabs replace each other, everything else pushes so the browser back button works.
const TAB_IDS = ["home", "market", "squad", "leagues", "club"];
setNav({
  go: (id) => (TAB_IDS.includes(id) ? router.replace(`/${id}` as never) : router.push(`/${id}` as never)),
  back: () => (router.canGoBack() ? router.back() : router.replace("/home" as never)),
});

export default function Layout() {
  useEffect(() => { if (API_ENABLED && useGame.getState().user) void useServer.getState().load(); }, []);
  useEffect(() => { const t = setInterval(() => useGame.getState().tick(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const s = document.createElement("style");
    s.textContent = "html,body,#root{height:100%;background:#0B0C12;margin:0}body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent}.appscroll::-webkit-scrollbar{display:none}.appphone .btn,.appphone .row,.appphone .card,.appphone .raise,.appphone .chip{cursor:pointer}.appphone .btn:active{filter:brightness(1.15)}:focus-visible{outline:2px solid #8FB0FF!important;outline-offset:2px} (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}";
    document.head.appendChild(s);
    return () => { s.remove(); };
  }, []);
  return <Stack screenOptions={{ headerShown: false, animation: "none", contentStyle: { backgroundColor: "#0B0C12" } }} />;
}
