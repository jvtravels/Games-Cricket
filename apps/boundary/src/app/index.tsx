import { Redirect } from "expo-router";
import { Platform } from "react-native";
import { useGame } from "../store";
import { useWide } from "../ui/kit";
import { DesktopLanding } from "../screens/desktop";

export default function Index() {
  const onboarded = useGame((s) => s.onboarded);
  const wide = useWide();
  // Signed-out visitors on a wide web viewport see the landing page; everyone else goes straight in.
  if (!onboarded && wide && Platform.OS === "web") return <DesktopLanding />;
  return <Redirect href={(onboarded ? "/home" : "/s01") as never} />;
}
