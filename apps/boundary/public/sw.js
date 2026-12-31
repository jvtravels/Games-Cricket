// App-shell cache only. Never caches API calls, tokens or competitive data (other origins and /v1 pass through).
const V = "boundary-shell-__BUILD__";
self.addEventListener("install", (e) => {
  // Precache the shell and every script/style/icon the HTML references, so the very first visit works offline too.
  e.waitUntil((async () => {
    const c = await caches.open(V);
    const res = await fetch("/", { cache: "reload" });
    const html = await res.clone().text();
    await c.put("/", res);
    const urls = new Set(["/manifest.webmanifest", "/icon-192.png"]);
    for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]+\.(?:js|css|png|webmanifest))"/g)) urls.add(m[1]);
    await Promise.all([...urls].map((u) => c.add(u).catch(() => {})));
    // Lazy route chunks are named inside the entry bundles; follow them (a few levels) so every screen works offline.
    const seen = new Set(urls);
    let queue = [...urls].filter((u) => u.endsWith(".js"));
    for (let depth = 0; depth < 4 && queue.length; depth++) {
      const next = [];
      for (const u of queue) {
        const hit = await c.match(u); if (!hit) continue;
        for (const m of (await hit.text()).matchAll(/([\w\[\]-]+-[0-9a-f]{32}\.js)/g)) {
          const w = "/_expo/static/js/web/" + m[1];
          if (!seen.has(w)) { seen.add(w); next.push(w); }
        }
      }
      await Promise.all(next.map((u) => c.add(u).catch(() => {})));
      queue = next;
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("boundary-shell-") && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin || u.pathname.startsWith("/v1")) return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => { const cp = res.clone(); caches.open(V).then((c) => c.put("/", cp)); return res; }).catch(() => caches.match("/")));
    return;
  }
  e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; })));
});
