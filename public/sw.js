/*
 * Lets the site open without internet. Pages come from the network first, so students always
 * get the latest version when they are online. Nothing from accounts, the database or the
 * tutor is ever stored here.
 */
const CACHE = "opportunities-unlock-v1";
const FONTS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];
const PRIVATE = /^\/(auth|dashboard|admin|account|settings|live-classes|live-quizzes|login|join|forgot-password|reset-password)(\/|$)/;
const LASTING = /^\/(assets|__l5e)\/|\.(png|webmanifest)$/;

const OFFLINE_PAGE = `<!doctype html><html lang="en-GB"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>You are offline</title>
<style>body{font:18px/1.6 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.25rem;color:#28245f}
a{color:#135cad;font-weight:600}</style>
<h1>You are offline</h1><p>This page needs internet, or has not been saved on this device yet.</p>
<p><a href="/practice">Practice</a> &nbsp; <a href="/study-plan">Study plan</a> &nbsp; <a href="/my-notes">My Notes</a></p></html>`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("opportunities-unlock-") && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

async function page(event, url) {
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then((response) => {
    if (response.ok && !response.redirected && !PRIVATE.test(url.pathname)) {
      event.waitUntil(cache.put(url.pathname, response.clone()));
    }
    return response;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, 6000));
  // On a very slow connection, a saved page after six seconds beats waiting longer.
  const first = await Promise.race([network, slow]).catch(() => undefined);
  if (first) return first;
  const saved = await cache.match(url.pathname);
  if (saved) return saved;
  return network.catch(
    () => new Response(OFFLINE_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
  );
}

async function lasting(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (FONTS.includes(url.origin)) return event.respondWith(lasting(request));
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") return event.respondWith(page(event, url));
  if (LASTING.test(url.pathname)) event.respondWith(lasting(request));
});
