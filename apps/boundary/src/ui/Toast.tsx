import { useEffect } from "react";
import { useSession } from "../session";

/** The app-wide toast (useSession.say). `local` is an extra message a route wants to show. */
export function Toast({ local }: { local?: string }) {
  const toast = useSession((s) => s.toast);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => useSession.getState().say(null), 2400); return () => clearTimeout(t); }, [toast]);
  const text = local || toast;
  if (!text) return null;
  return <div role="status" style={{ position: "fixed", left: 24, right: 24, bottom: 100, maxWidth: 432, margin: "0 auto", padding: "12px 14px", borderRadius: 6, background: "#F2F4FA", color: "#0B0C12", fontWeight: 600, fontSize: 14, textAlign: "center", zIndex: 10 }}>{text}</div>;
}
