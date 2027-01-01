#!/usr/bin/env node
/* Fails when prototype or demo modules end up in an API-mode web build.

   Usage: node scripts/check-demo-modules.js <dist dir>
   The build must be made with EXPO_PUBLIC_API_URL set and --source-maps, for example:
     EXPO_PUBLIC_API_URL=https://api.invalid npx expo export --platform web --source-maps --output-dir dist-api
   The source maps list every module in each chunk, so this checks the real module graph, not file names. */
const fs = require("fs");
const path = require("path");

// Local-only prototype code: storyboards, state galleries, the tap-routing registry, the client-side match
// engine and the demo game store with the screens that read it. None of it may ship to players of the online game.
const DEMO = [
  /(^|\/)src\/ui\/Group[^/]*$/,
  /(^|\/)src\/ui\/Storyboard[^/]*$/,
  /(^|\/)src\/ui\/protoStates[^/]*$/,
  /(^|\/)src\/registry\.tsx?$/,
  /(^|\/)src\/store\.tsx?$/,
  /(^|\/)src\/game\//,
  /(^|\/)src\/screens\/(squad|market|match|extra)\//,
  /(^|\/)src\/screens\/(squad|market|match|onboarding)\.tsx?$/,
  /(^|\/)src\/screens\/demo\//,
];

/** Returns the demo module paths found in a list of source-map sources. */
function findDemoModules(sources) {
  const hits = new Set();
  for (const s of sources) {
    const p = String(s).replace(/\\/g, "/");
    if (p.includes("/node_modules/")) continue;
    if (DEMO.some((re) => re.test(p))) hits.add(p);
  }
  return [...hits].sort();
}

function mapFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...mapFiles(p));
    else if (e.name.endsWith(".js.map")) out.push(p);
  }
  return out;
}

/** Metro writes indexed maps (one section per module); plain maps list sources directly. */
function sourcesOf(map) {
  if (Array.isArray(map.sections)) return map.sections.flatMap((s) => (s.map ? sourcesOf(s.map) : []));
  return map.sources || [];
}

/** Checks every source map under `dir`. Throws when there are none, so a build without maps cannot pass. */
function checkDist(dir) {
  const maps = mapFiles(dir);
  if (!maps.length) throw new Error(`no .js.map files under ${dir}; build with --source-maps`);
  const found = {};
  let modules = 0;
  for (const m of maps) {
    const sources = sourcesOf(JSON.parse(fs.readFileSync(m, "utf8")));
    modules += sources.length;
    const hits = findDemoModules(sources);
    if (hits.length) found[path.relative(dir, m)] = hits;
  }
  return { maps: maps.length, modules, found };
}

module.exports = { DEMO, findDemoModules, checkDist };

if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) { console.error("usage: check-demo-modules.js <dist dir>"); process.exit(2); }
  let r;
  try { r = checkDist(dir); } catch (e) { console.error(`check-demo-modules: ${e.message}`); process.exit(2); }
  const bad = Object.entries(r.found);
  if (bad.length) {
    console.error("check-demo-modules: demo or prototype modules are in the API build:");
    for (const [file, hits] of bad) for (const h of hits) console.error(`  ${file}: ${h}`);
    process.exit(1);
  }
  console.log(`check-demo-modules: ok, ${r.modules} modules in ${r.maps} chunks, no demo modules`);
}
