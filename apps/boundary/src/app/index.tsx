import { Redirect } from "expo-router";
import { Suspense, lazy } from "react";
import { Platform } from "react-native";
import { useSession } from "../session";
import { useWide } from "../ui/kit";
import { ScreenLoading } from "../ui/NotAvailable";

const DesktopLanding = lazy(() => import("../screens/desktop/Landing").then((m) => ({ default: m.DesktopLanding })));

export default function Index() {
  const onboarded = useSession((s) => s.onboarded);
  const wide = useWide();
  // Signed-out visitors on a wide web viewport see the landing page; everyone else goes straight in.
  if (!onboarded && wide && Platform.OS === "web") return <Suspense fallback={<ScreenLoading />}><DesktopLanding /></Suspense>;
  return <Redirect href={(onboarded ? "/home" : "/s01") as never} />;
}
