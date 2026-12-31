import { Redirect } from "expo-router";
import { useGame } from "../store";

export default function Index() {
  const onboarded = useGame((s) => s.onboarded);
  return <Redirect href={(onboarded ? "/home" : "/s01") as never} />;
}
