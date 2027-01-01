import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { Bp } from "./kit";

/** Plain fallback when a screen crashes. Neutral and cobalt only (coral is for live state).
 *  Shows no error text: it can hold server or account detail, and it is not actionable for a player. */
export function CrashScreen({ onRetry }: { onRetry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Move focus to the heading so a screen reader announces what happened.
  useEffect(() => { heading.current?.focus(); }, []);
  const reload = () => { if (Platform.OS === "web" && typeof window !== "undefined") window.location.reload(); else onRetry(); };
  return (
    <Bp style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <main role="alert" aria-labelledby="crash-title" className="card" style={{ maxWidth: 420, width: "100%", padding: 20, display: "grid", gap: 12 }}>
        <h1 id="crash-title" ref={heading} tabIndex={-1} className="serif" style={{ margin: 0, fontSize: 26, outline: "none" }}>Something went wrong</h1>
        <p style={{ margin: 0, fontSize: 15, color: "var(--muted)" }}>This screen stopped working. Your club and any bids or saved changes are safe on the server.</p>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn p" onClick={onRetry} aria-label="Try again: show this screen again">Try again</button>
          <button type="button" className="btn s" onClick={reload} aria-label="Reload the app">Reload</button>
        </div>
      </main>
    </Bp>
  );
}
