/// <reference types="node" />
import { expect, test } from "@playwright/test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findDemoModules, checkDist } = require("../scripts/check-demo-modules.js") as {
  findDemoModules: (s: string[]) => string[];
  checkDist: (d: string) => { maps: number; modules: number; found: Record<string, string[]> };
};
const SCRIPT = join(__dirname, "..", "scripts", "check-demo-modules.js");

const real = ["/app/src/app/_layout.tsx", "/app/src/screens/server/squad/Home.tsx", "/app/src/api/client.ts", "/app/node_modules/zod/index.js",
  "/app/src/screens/auth.tsx", "/app/src/screens/server/market/Bid.tsx", "/app/src/ui/kit.tsx"];
const demo = ["/app/src/ui/GroupStates.tsx", "/app/src/ui/Storyboard7.tsx", "/app/src/ui/protoStates.tsx", "/app/src/registry.ts",
  "/app/src/store.ts", "/app/src/game/engine.ts", "/app/src/screens/market/Bid.tsx", "/app/src/screens/extra/More.tsx", "/app/src/screens/squad.ts"];

// Metro writes indexed maps: one section per module, each with its own sources.
function dist(sources: string[]): string {
  const d = mkdtempSync(join(tmpdir(), "demo-check-"));
  mkdirSync(join(d, "_expo", "static", "js", "web"), { recursive: true });
  const sections = sources.map((s, i) => ({ offset: { line: i, column: 0 }, map: { version: 3, sources: [s], mappings: "" } }));
  writeFileSync(join(d, "_expo", "static", "js", "web", "entry-abc.js.map"), JSON.stringify({ version: 3, sections }));
  return d;
}

test("server screens and libraries are not flagged", () => {
  expect(findDemoModules(real)).toEqual([]);
});

test("every kind of demo module is flagged", () => {
  expect(findDemoModules(demo)).toEqual([...demo].sort());
});

test("a build with a planted demo import fails, a clean one passes", () => {
  const clean = dist(real), planted = dist([...real, "/app/src/ui/GroupMarket.tsx"]);
  try {
    expect(checkDist(clean).found).toEqual({});
    expect(checkDist(planted).found).toEqual({ [join("_expo", "static", "js", "web", "entry-abc.js.map")]: ["/app/src/ui/GroupMarket.tsx"] });
    // The CLI exit code is what CI relies on.
    expect(() => execFileSync("node", [SCRIPT, clean], { stdio: "pipe" })).not.toThrow();
    let code = 0;
    try { execFileSync("node", [SCRIPT, planted], { stdio: "pipe" }); } catch (e) { code = (e as { status: number }).status; }
    expect(code).toBe(1);
  } finally { rmSync(clean, { recursive: true }); rmSync(planted, { recursive: true }); }
});

test("a build without source maps cannot pass", () => {
  const d = mkdtempSync(join(tmpdir(), "demo-check-"));
  try {
    let code = 0;
    try { execFileSync("node", [SCRIPT, d], { stdio: "pipe" }); } catch (e) { code = (e as { status: number }).status; }
    expect(code).toBe(2);
  } finally { rmSync(d, { recursive: true }); }
});
