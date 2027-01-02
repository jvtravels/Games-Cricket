#!/usr/bin/env node
/* Floodlight colour guard (quality plan phase 5, PRI-166).
   Fails when:
   1. a coral or amber colour is written as a raw value (hex, rgb() or rgba()) outside the token file,
   2. the coral tokens var(--ball) / var(--ball-t) are used outside the files listed below as live state,
   3. any green colour appears (hue 70 to 170 degrees with real saturation), or a named green is used.
   Usage: node scripts/ds-colors.js [dir]   (default: src). Exit code 1 on any finding. No dependencies. */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", process.argv[2] || "src");

// Raw coral and amber values. Lowercase, no spaces.
const CORAL = ["d93a26", "ff8a78", "ff8a7a", "3b1d18"];
const AMBER = ["ffb020"];
const RGB = { "217,58,38": "coral", "255,138,120": "coral", "255,138,122": "coral", "59,29,24": "coral", "255,176,32": "amber" };

// Files that may hold raw coral or amber values. Every entry needs a reason.
const RAW_ALLOW = {
  "ui/kit.tsx": "token file: defines --ball, --ball-t, --bail, --seam, --seam-soft, and the Coins coin gradient",
  "ui/art.tsx": "illustration: cricket-ball leather (coral is the ball itself) and ball seams in amber",
  "ui/art3d.tsx": "illustration: cricket-ball leather and Coins/trophy metal gradients; no UI state",
  "ui/ClubBadge.tsx": "club kit palette: colours a manager picks for their own crest and kit illustration; no UI state",
};

// Files that may use the coral tokens, because what they colour is live state. Every entry needs a reason.
const CORAL_TOKEN_ALLOW = {
  "ui/kit.tsx": ".chip.live badge and the brand logo ball",
  "ui/art.tsx": "cricket-ball illustration",
  "ui/game.tsx": "Field view: the ball in play on the live field",
  "ui/GroupStates.tsx": "prototype: live auction final minute and live decision countdown",
  "screens/server/league/Match.tsx": "live match: decision countdown in its final 5 seconds",
  "screens/server/market/Bid.tsx": "live auction: final-minute countdown",
  "screens/server/market/AuctionRow.tsx": "live auction row: closes within a minute",
  "screens/desktop/Bid.tsx": "live auction: final-minute countdown",
  "screens/desktop/Market.tsx": "live auction row: closes within a minute",
  "screens/market/Bid.tsx": "live auction: final-minute countdown (offline prototype)",
  "screens/market/Market.tsx": "live auction row: closes within a minute (offline prototype)",
};

// Files whose green-hue check is skipped. Every entry needs a reason. One entry only, the official Google mark: no green anywhere else.
const GREEN_ALLOW = {
  "ui/GoogleMark.tsx": "Google's official four-colour G; its brand colours must not be altered (owner direction 2027-01-02, pending founder confirmation)",
};

const NAMED_GREENS = ["green", "lime", "limegreen", "lawngreen", "forestgreen", "darkgreen", "seagreen", "mediumseagreen", "springgreen", "olive", "olivedrab", "yellowgreen", "chartreuse", "palegreen", "lightgreen", "darkolivegreen", "greenyellow", "teal"];

function hue(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60; if (h < 0) h += 360;
  return { h, s, l };
}
const isGreen = (r, g, b) => { const { h, s, l } = hue(r, g, b); return h >= 70 && h <= 170 && s >= 0.25 && l > 0.08 && l < 0.97; };

function hexToRgb(hex) {
  let x = hex.toLowerCase();
  if (x.length === 3 || x.length === 4) x = x.slice(0, 3).split("").map((c) => c + c).join("");
  if (x.length === 8) x = x.slice(0, 6);
  if (x.length !== 6) return null;
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?|css)$/.test(e.name)) out.push(p);
  }
  return out;
}

const findings = [];
for (const file of walk(root)) {
  const rel = path.relative(root, file).split(path.sep).join("/");
  const lines = fs.readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    const at = `${rel}:${i + 1}`;
    for (const m of line.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g)) {
      const h = m[1].toLowerCase();
      const six = h.length === 8 ? h.slice(0, 6) : h;
      if (!RAW_ALLOW[rel] && CORAL.includes(six)) findings.push(`${at}  raw coral ${m[0]}: use var(--ball) for live state or var(--err) for errors`);
      if (!RAW_ALLOW[rel] && AMBER.includes(six)) findings.push(`${at}  raw amber ${m[0]}: use var(--bail) (Coins) or var(--seam) (seams)`);
      const rgb = hexToRgb(h);
      if (rgb && !GREEN_ALLOW[rel] && isGreen(...rgb)) findings.push(`${at}  green ${m[0]}: Floodlight has no green`);
    }
    for (const m of line.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
      const key = `${m[1]},${m[2]},${m[3]}`;
      if (!RAW_ALLOW[rel] && RGB[key]) findings.push(`${at}  raw ${RGB[key]} ${m[0]}): use a kit token`);
      if (!GREEN_ALLOW[rel] && isGreen(+m[1], +m[2], +m[3])) findings.push(`${at}  green ${m[0]}): Floodlight has no green`);
    }
    if (!CORAL_TOKEN_ALLOW[rel] && /var\(--ball(-t)?\)/.test(line)) findings.push(`${at}  coral token outside live state: use var(--err) plus an icon and words for errors, or add the file to CORAL_TOKEN_ALLOW with a reason`);
    const named = line.match(new RegExp(`["'\`:\\s](${NAMED_GREENS.join("|")})["'\`;,]`, "i"));
    if (named && /color|background|fill|stroke|border/i.test(line) && !GREEN_ALLOW[rel]) findings.push(`${at}  named green "${named[1]}": Floodlight has no green`);
  });
}

if (findings.length) {
  console.error(`Floodlight colour check failed with ${findings.length} finding(s):`);
  for (const f of findings) console.error("  " + f);
  process.exit(1);
}
console.log(`Floodlight colour check passed: ${walk(root).length} files, no raw coral or amber outside ${Object.keys(RAW_ALLOW).length} allow-listed files, coral tokens only in ${Object.keys(CORAL_TOKEN_ALLOW).length} live-state files, no green.`);
