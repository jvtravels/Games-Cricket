#!/usr/bin/env node
// Fails (exit 1) if a JWT-shaped string (three base64url segments, the first starting "eyJ") is in the web build.
// A dev/e2e bearer token or a Supabase service key must never ship in a published bundle.
// The one allowed shape is Supabase's legacy public anon key (payload role "anon"), which is public by design.
// Usage: node scripts/check-dist-secrets.mjs [dir]   (default: dist). Never prints a token, only a redacted hint.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "dist");
const JWT = /eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g;
const TEXT = /\.(js|mjs|cjs|html|json|map|txt|css|webmanifest|svg)$/i;

function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (TEXT.test(e.name)) yield p;
  }
}

function publicAnonKey(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return payload && payload.role === "anon";
  } catch {
    return false;
  }
}

if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  console.error(`check-dist-secrets: ${root} is not a directory (build first)`);
  process.exit(2);
}

let scanned = 0;
const hits = [];
for (const f of files(root)) {
  scanned += 1;
  const body = fs.readFileSync(f, "utf8");
  for (const m of body.matchAll(JWT)) {
    if (!publicAnonKey(m[0])) hits.push(`${path.relative(root, f)}: token-shaped string (${m[0].length} chars)`);
  }
}

if (hits.length) {
  console.error(`check-dist-secrets: FAIL, ${hits.length} token-shaped string(s) in ${path.relative(process.cwd(), root) || root}`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log(`check-dist-secrets: ok, ${scanned} files scanned, no tokens`);
