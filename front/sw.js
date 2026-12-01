const CACHE_NAME = "fittrack-pro-v1";

const APP_FILES = [
  "/",
  "/index.html"
];

// تثبيت ملفات التطبيق الأساسية
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// تفعيل النسخة الجديدة وتنظيف الكاش القديم
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key.startsWith("fittrack-pro-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// التعامل مع طلبات الملفات والصفحات
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  // لا نحفظ طلبات الذكاء الاصطناعي أو API
  if (url.pathname.startsWith("/api/")) return;

  // لا نتدخل في الطلبات الخارجية مثل Firebase وGemini
  if (url.origin !== self.location.origin) return;

  // الصفحات: الإنترنت أولاً، والكاش عند انقطاعه
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache =>
              cache.put("/index.html", copy)
            );
          }
          return response;
        })
        .catch(async () => {
          return (
            await caches.match("/index.html")
          ) || Response.error();
        })
    );
    return;
  }

  // الملفات المحلية: الكاش أولاً
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache =>
            cache.put(request, copy)
          );
        }
        return response;
      });
    })
  );
});