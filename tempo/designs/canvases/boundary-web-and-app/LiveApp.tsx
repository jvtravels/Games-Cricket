// Renders a screen of the real running app (apps/boundary) instead of the static mock.
// Start it with: cd apps/boundary && npx expo start --web --port 8200
import type { ComponentType } from "react";

const BASE = "https://staging.boundary-web.pages.dev";
const cache: Record<string, ComponentType> = {};

export function live(id: string): ComponentType {
  return (cache[id] ??= function LiveApp() {
    return (
      <iframe
        title={`Live app: ${id}`}
        src={`${BASE}/${id}`}
        style={{ width: 390, height: 844, border: "1px solid #2A2D3A", borderRadius: 0, background: "#0B0C12", display: "block" }}
      />
    );
  });
}
