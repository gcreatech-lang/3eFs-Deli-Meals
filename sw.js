/* ==========================================================================
   3eFs Deli Meals — Service Worker
   Provides offline support and caching for the PWA
   ========================================================================== */

const CACHE_NAME = "3efs-delimeals-v29";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/menu.html",
  "/about.html",
  "/reservations.html",
  "/visit.html",
  "/faq.html",
  "/cookies.html",
  "/terms.html",
  "/privacy.html",
  "/account.html",
  "/customer-dashboard.html",
  "/admin-dashboard.html",
  "/styles.css",
  "/script.js",
  "/site-nav.js",
  "/legal-ui.js",
  "/account.js",
  "/customer-dashboard.js",
  "/admin-dashboard.js",
  "/supabase-config.js",
  "/supabase-client.js",
  "/manifest.json",
  "/assets/favicon.svg?v=29",
  "/assets/3efs-kitchen.png",
  "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap",
  "https://fonts.gstatic.com/",
];

// Install event — cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn("Some assets failed to cache:", err);
      });
    })
  );
  self.skipWaiting();
});

// Activate event — clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Fetch event — serve from cache, fall back to network
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") return;

  // Skip external API calls (forms, etc.)
  if (!url.hostname.includes("3efsdelimeals.com") && !url.hostname.includes("googleapis.com") && !url.hostname.includes("gstatic.com") && !url.hostname.includes("unsplash.com")) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((networkResponse) => {
        // Don't cache non-successful responses
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== "basic") {
          return networkResponse;
        }
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseClone);
        });
        return networkResponse;
      }).catch(() => {
        // Offline fallback — could return a cached offline page
        return new Response("You appear to be offline.", {
          status: 503,
          statusText: "Service Unavailable",
          headers: new Headers({ "Content-Type": "text/plain" }),
        });
      });
    })
  );
});