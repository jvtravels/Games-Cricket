import { expect, test } from "@playwright/test";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildCsp, headerBlock, readEnv } = require("../scripts/csp.js");

const parse = (csp: string) => Object.fromEntries(csp.split(";").map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));

test("CSP allows only this site, the API and Supabase, and blocks framing, plugins and inline scripts", () => {
  const csp = parse(buildCsp({ apiUrl: "https://api.example.test/", supabaseUrl: "https://abc.supabase.co" }));
  expect(csp["default-src"]).toEqual(["'self'"]);
  expect(csp["script-src"]).toEqual(["'self'"]);
  expect(csp["connect-src"]).toEqual(["'self'", "https://api.example.test", "https://abc.supabase.co", "wss://abc.supabase.co"]);
  expect(csp["frame-ancestors"]).toEqual(["'none'"]);
  expect(csp["object-src"]).toEqual(["'none'"]);
  expect(csp["base-uri"]).toEqual(["'self'"]);
  expect(csp["img-src"]).toContain("data:");
  expect(csp["style-src"]).toEqual(["'self'", "'unsafe-inline'"]);
});

test("CSP without an API (local mode) connects only to this site", () => {
  const csp = parse(buildCsp({}));
  expect(csp["connect-src"]).toEqual(["'self'"]);
});

test("CSP rejects a non-HTTPS remote origin but allows localhost for development", () => {
  expect(() => buildCsp({ apiUrl: "http://evil.test" })).toThrow();
  expect(parse(buildCsp({ apiUrl: "http://localhost:8000" }))["connect-src"]).toContain("http://localhost:8000");
});

test("header block: enforced by default, report-only when asked", () => {
  expect(headerBlock("x", "enforce")).toBe("  Content-Security-Policy: x\n");
  expect(headerBlock("x", "report-only")).toBe("  Content-Security-Policy-Report-Only: x\n");
});

test("readEnv: process env wins over files, later-priority files are ignored", () => {
  const files = { ".env.local": "EXPO_PUBLIC_API_URL=https://a.test\nEXPO_PUBLIC_SUPABASE_URL=https://s.supabase.co\n", ".env": "EXPO_PUBLIC_API_URL=https://b.test\n" };
  const env = readEnv((f: string) => (files as Record<string, string>)[f], {});
  expect(env).toEqual({ apiUrl: "https://a.test", supabaseUrl: "https://s.supabase.co" });
  expect(readEnv((f: string) => (files as Record<string, string>)[f], { EXPO_PUBLIC_API_URL: "https://c.test" }).apiUrl).toBe("https://c.test");
});

test("zod never compiles parsers with eval, so the strict CSP (no 'unsafe-eval') holds", async () => {
  const { z } = await import("zod");
  await import("../src/api/client");
  expect(z.config().jitless).toBe(true);
});
