import { navigate } from "../nav";

/** A screen the design has but this build does not (`known`), or a link that leads nowhere. Never demo data. */
export function NotAvailable({ known }: { known: boolean }) {
  return (
    <div role="main" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--bg, #0B0C12)", color: "#F2F4FA", textAlign: "center" }}>
      <div style={{ maxWidth: 360 }}>
        <h1 style={{ fontSize: 28, margin: "0 0 8px", fontWeight: 800 }}>{known ? "Not available yet" : "Page not found"}</h1>
        <p style={{ fontSize: 15, opacity: 0.8, margin: "0 0 20px" }}>{known ? "This screen is not part of this build." : "That link does not lead anywhere in Boundary."}</p>
        <button onClick={() => navigate("home")} style={{ minHeight: 48, padding: "0 24px", borderRadius: 6, border: 0, background: "#3D63F5", color: "#fff", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>Back to Home</button>
      </div>
    </div>
  );
}

/** Shown for the moment a screen's code is still downloading. */
export function ScreenLoading() {
  return <div role="status" aria-label="Loading" style={{ minHeight: "100vh", background: "var(--bg, #0B0C12)" }} />;
}
