// Content Security Policy for the web build, written into dist/_headers by web-postbuild.js.
// Origins come from the same EXPO_PUBLIC_* values the bundle was built with, so the policy always matches the
// API and Supabase project that build talks to. Add an ad network's origins here when one is chosen.
// Scripts: only our own files (no inline script, no eval). Styles allow inline because react-native-web injects
// its style sheet at runtime and the boot splash is an inline <style>.

const origin = (url) => {
  if (!url) return null;
  const u = new URL(url);
  const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
  if (u.protocol !== "https:" && !(local && u.protocol === "http:")) throw new Error(`CSP: refusing non-HTTPS origin ${u.origin}`);
  return u.origin;
};

function buildCsp({ apiUrl, supabaseUrl } = {}) {
  const api = origin(apiUrl);
  const sb = origin(supabaseUrl);
  const connect = ["'self'", api, sb, sb && sb.replace(/^https:/, "wss:").replace(/^http:/, "ws:")].filter(Boolean);
  const img = ["'self'", "data:", "blob:", sb].filter(Boolean);
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${img.join(" ")}`,
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const headerBlock = (csp, mode) => `  Content-Security-Policy${mode === "report-only" ? "-Report-Only" : ""}: ${csp}\n`;

// Expo's own priority for a production export: process env, then .env.production.local, .env.local, .env.production, .env.
function readEnv(readFile, env) {
  const files = [".env.production.local", ".env.local", ".env.production", ".env"];
  const get = (key) => {
    if (env[key]) return env[key];
    for (const f of files) {
      const text = readFile(f);
      if (!text) continue;
      const m = text.match(new RegExp(`^${key}=(.*)$`, "m"));
      if (m && m[1].trim()) return m[1].trim().replace(/^["']|["']$/g, "");
    }
    return undefined;
  };
  return { apiUrl: get("EXPO_PUBLIC_API_URL"), supabaseUrl: get("EXPO_PUBLIC_SUPABASE_URL") };
}

module.exports = { buildCsp, headerBlock, readEnv };
