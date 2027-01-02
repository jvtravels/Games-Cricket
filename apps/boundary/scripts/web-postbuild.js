/* global __dirname -- a CommonJS build script run by Node, where __dirname exists */
// Expo's single-page web export ignores +html.tsx, so add the install manifest links here.
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'dist', 'index.html');
let html = fs.readFileSync(file, 'utf8');
if (!html.includes('rel="manifest"')) {
  html = html.replace(
    '</head>',
    '<link rel="manifest" href="/manifest.webmanifest">\n<link rel="apple-touch-icon" href="/icon-192.png">\n</head>',
  );
  fs.writeFileSync(file, html);
}
console.log('web-postbuild: manifest linked');

const sw = path.join(__dirname, '..', 'dist', 'sw.js');
if (fs.existsSync(sw)) { fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__BUILD__', String(Date.now()))); console.log('web-postbuild: service worker stamped'); }

// First-load speed: the app is client-rendered, so nothing paints until ~0.5 MB of gzipped JS arrives. Start the
// critical fonts in parallel with the script, set the dark background before JS, and show a static wordmark that React replaces.
{
  let h = fs.readFileSync(file, 'utf8');
  if (!h.includes('data-boot')) {
    const face = (fam, w, f) => `@font-face{font-family:'${fam}';font-weight:${w};font-style:normal;font-display:swap;src:url(/fonts/${f}.woff2) format('woff2')}`;
    const css = [face('Barlow Condensed', 800, 'barlow-condensed-latin-800-normal'), face('Barlow Condensed', 700, 'barlow-condensed-latin-700-normal'),
      face('Inter', 400, 'inter-latin-400-normal'), face('Inter', 700, 'inter-latin-700-normal')].join('') +
      'html,body{background:#0B0C12}#boot{position:fixed;inset:0;display:grid;place-items:center;font:800 40px "Barlow Condensed",system-ui,sans-serif;letter-spacing:.04em;color:#F2F4FA}';
    const pre = ['barlow-condensed-latin-800-normal', 'inter-latin-400-normal'].map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/${f}.woff2">`).join('');
    h = h.replace('</head>', `${pre}<style data-boot>${css}</style>\n</head>`);
    h = h.replace('<div id="root"></div>', '<div id="root"><div id="boot" role="status" aria-label="Loading Boundary">BOUNDARY</div></div>');
    fs.writeFileSync(file, h);
    console.log('web-postbuild: boot splash and font preload added');
  }
}

// A chunk that no longer exists (an old tab after a deploy, or the deploy itself still propagating) must fail as a 404.
// Without this, Pages answers with the app's index.html, status 200, under the "immutable" cache header for
// /_expo/static/*, and the browser keeps that HTML as the script: the app stays blank until the cache is cleared.
// Pages serves a 404.html for missing files in its own folder and below, and only there.
{
  const nf = path.join(__dirname, '..', 'dist', '_expo', 'static', '404.html');
  fs.writeFileSync(nf, '<!doctype html><meta charset="utf-8"><title>Not found</title><p>Not found. Reload the app to get the current version.</p>\n');
  console.log('web-postbuild: _expo/static/404.html written');
}

// Content Security Policy, built from the API and Supabase origins this bundle was built with (see scripts/csp.js).
// BOUNDARY_CSP_MODE=report-only sends it as Content-Security-Policy-Report-Only for a trial on a live origin.
{
  const { buildCsp, headerBlock, readEnv } = require('./csp.js');
  const root = path.join(__dirname, '..');
  const env = readEnv((f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return undefined; } }, process.env);
  const mode = process.env.BOUNDARY_CSP_MODE === 'report-only' ? 'report-only' : 'enforce';
  const hf = path.join(root, 'dist', '_headers');
  const h = fs.readFileSync(hf, 'utf8');
  if (!h.includes('Content-Security-Policy')) {
    const out = h.replace(/^\/\*\n/m, `/*\n${headerBlock(buildCsp(env), mode)}`);
    if (out === h) throw new Error('web-postbuild: no "/*" block in _headers for the CSP');
    fs.writeFileSync(hf, out);
  }
  console.log(`web-postbuild: CSP (${mode}); API ${env.apiUrl ? new URL(env.apiUrl).host : 'NONE: local mode, no server'}`);
}
