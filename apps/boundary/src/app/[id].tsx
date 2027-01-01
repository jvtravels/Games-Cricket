import { useLocalSearchParams } from "expo-router";
import { Suspense, lazy } from "react";
import { ApiRoute } from "../screens/routes";
import { ScreenLoading } from "../ui/NotAvailable";

// The local prototype route is only loaded without an API. The condition reads process.env directly so the
// bundler inlines it and drops the prototype import from the online build (checked by `npm run check:demo`).
const DemoRoute = process.env.EXPO_PUBLIC_API_URL ? null : lazy(() => import("../screens/demo/DemoRoute"));

// One route renders any screen by registry id.
export default function ScreenRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (DemoRoute) return <Suspense fallback={<ScreenLoading />}><DemoRoute id={id} /></Suspense>;
  return <ApiRoute id={id} />;
}
