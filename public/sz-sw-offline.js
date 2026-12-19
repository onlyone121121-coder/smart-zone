/* Smart Zone Instant Cold-Boot & Offline App Shell Service Worker */
(function () {
  var SZ_CACHE = 'sz-offline-shell-v3';
  var CORE_URLS = [
    '/',
    '/index.html',
    '/manifest.webmanifest',
    '/smart-zone-icon.png',
    '/pwa-192x192.png',
    '/pwa-512x512.png',
    '/pwa-maskable-512x512.png',
    '/apple-touch-icon.png',
    '/favicon.ico',
    '/assets/aistudio/image_1ebb357b.png',
  ];

  function isValidSameOriginResponse(res) {
    if (!res || !res.ok || res.redirected) return false;
    if (res.type !== 'basic' && res.type !== 'default') return false;
    try {
      return new URL(res.url).origin === self.location.origin;
    } catch (e) {
      return false;
    }
  }

  async function validateAppShellHtml(res) {
    if (!isValidSameOriginResponse(res)) return false;
    var ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html')) return false;
    try {
      var html = await res.clone().text();
      return (
        (html.indexOf('id="root"') !== -1 || html.indexOf("id='root'") !== -1) &&
        html.indexOf('src=') !== -1
      );
    } catch (e) {
      return false;
    }
  }

  function isExpectedStaticResponse(pathname, res) {
    if (!isValidSameOriginResponse(res)) return false;
    if (pathname.indexOf('/api/') === 0 || /\.pdf$/i.test(pathname)) return false;
    var ct = (res.headers.get('content-type') || '').toLowerCase();
    // Never let an auth proxy HTML redirect/login page overwrite a JS/CSS/image/manifest cache entry
    if (
      /\.(js|mjs|ts|tsx|css|png|jpg|jpeg|webp|ico|svg|woff2?|json|webmanifest)$/i.test(pathname) ||
      pathname.indexOf('/@vite/') === 0 ||
      pathname.indexOf('/@react-refresh') === 0 ||
      pathname.indexOf('/@id/') === 0 ||
      pathname.indexOf('/@fs/') === 0 ||
      pathname.indexOf('/node_modules/') === 0 ||
      pathname.indexOf('/src/') === 0
    ) {
      if (ct.includes('text/html')) return false;
    }
    return true;
  }

  function extractHtmlAssetUrls(html) {
    var urls = [];
    var attrRegex = /(?:src|href)=["']([^"']+)["']/gi;
    var match;
    while ((match = attrRegex.exec(html)) !== null) {
      var raw = match[1];
      if (!raw || raw.indexOf('data:') === 0 || raw.indexOf('mailto:') === 0) continue;
      try {
        var resolved = new URL(raw, self.location.origin);
        if (
          resolved.origin === self.location.origin &&
          resolved.pathname.indexOf('/api/') !== 0 &&
          !/\.pdf$/i.test(resolved.pathname)
        ) {
          urls.push(resolved.href);
        }
      } catch (e) {
        // ignore invalid URL
      }
    }
    return Array.from(new Set(urls));
  }

  async function warmAssetUrlList(urls, forceRefresh) {
    if (!Array.isArray(urls) || !urls.length) return 0;
    var cache = await caches.open(SZ_CACHE);
    var savedCount = 0;
    await Promise.allSettled(
      urls.slice(0, 600).map(async function (rawUrl) {
        try {
          var u = new URL(rawUrl, self.location.origin);
          if (u.origin !== self.location.origin) return;
          if (u.pathname.indexOf('/api/') === 0 || /\.pdf$/i.test(u.pathname)) return;
          if (!forceRefresh) {
            var existing = await cache.match(u.href);
            if (existing) {
              savedCount++;
              return;
            }
          }
          var res = await fetch(u.href, { credentials: 'same-origin', redirect: 'manual' });
          if (isExpectedStaticResponse(u.pathname, res)) {
            await cache.put(u.href, res);
            savedCount++;
          }
        } catch (e) {
          // ignore single failure
        }
      })
    );
    return savedCount;
  }

  async function warmCoreUrls() {
    var cache = await caches.open(SZ_CACHE);
    await Promise.allSettled(
      CORE_URLS.map(async function (url) {
        try {
          var res = await fetch(url, {
            credentials: 'same-origin',
            cache: 'no-cache',
            redirect: 'manual',
          });
          if (url === '/' || url === '/index.html') {
            if (await validateAppShellHtml(res)) {
              var html = await res.clone().text();
              var deps = extractHtmlAssetUrls(html);
              if (deps.length) {
                await warmAssetUrlList(deps, false);
              }
              await cache.put('/index.html', res.clone());
              await cache.put('/', res);
            }
          } else if (isExpectedStaticResponse(url, res)) {
            await cache.put(url, res);
          }
        } catch (e) {
          // Ignore failure while offline or sleeping
        }
      })
    );
  }

  async function revalidateNavigationShell(req) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, 4500)
      : null;

    try {
      var netRes = await fetch(req, {
        credentials: 'same-origin',
        redirect: 'manual',
        signal: controller ? controller.signal : undefined,
      });
      if (timer) clearTimeout(timer);

      if (await validateAppShellHtml(netRes)) {
        var html = await netRes.clone().text();
        var deps = extractHtmlAssetUrls(html);
        if (deps.length) {
          // Warm new scripts/styles BEFORE updating HTML so cache stays atomic
          await warmAssetUrlList(deps, false);
        }
        var cache = await caches.open(SZ_CACHE);
        await cache.put('/', netRes.clone());
        await cache.put('/index.html', netRes.clone());
        await cache.put(req.url, netRes);
        return true;
      }
    } catch (e) {
      if (timer) clearTimeout(timer);
    }
    return false;
  }

  function isViteDevUtilityPath(pathname) {
    return (
      pathname === '/@vite/client' ||
      pathname === '/@react-refresh' ||
      pathname.indexOf('/@vite/') === 0
    );
  }

  function makeDevClientFallbackResponse(pathname) {
    if (pathname === '/@react-refresh') {
      return new Response(
        'export function injectIntoGlobalHook() {} export function register() {} export function createSignatureFunctionForTransform() { return function() {}; } export default {};',
        { status: 200, headers: { 'Content-Type': 'application/javascript; charset=utf-8' } }
      );
    }
    return new Response('export function createHotContext() { return { accept(){}, dispose(){}, prune(){}, invalidate(){}, on(){}, off(){} }; } export function updateStyle() {} export function removeStyle() {}', {
      status: 200,
      headers: { 'Content-Type': 'application/javascript; charset=utf-8' },
    });
  }

  self.addEventListener('install', function (event) {
    self.skipWaiting();
    event.waitUntil(warmCoreUrls());
  });

  self.addEventListener('activate', function (event) {
    event.waitUntil(
      (async function () {
        var keys = await caches.keys();
        await Promise.all(
          keys.map(function (k) {
            if (k.indexOf('sz-offline-shell-') === 0 && k !== SZ_CACHE) {
              return caches.delete(k);
            }
            return Promise.resolve();
          })
        );
        var cache = await caches.open(SZ_CACHE);
        var hasRoot = await cache.match('/');
        if (!hasRoot) {
          await warmCoreUrls();
        }
        if (self.clients && self.clients.claim) {
          await self.clients.claim();
        }
      })()
    );
  });

  self.addEventListener('message', function (event) {
    var data = event.data;
    if (!data) return;

    if (data.type === 'WARM_OFFLINE_SHELL') {
      event.waitUntil(
        (async function () {
          await warmAssetUrlList(data.urls, Boolean(data.force));
          if (event.source && event.source.postMessage) {
            var cache = await caches.open(SZ_CACHE);
            var keys = await cache.keys();
            event.source.postMessage({ type: 'SZ_CACHE_READY', count: keys.length });
          }
        })()
      );
    } else if (data.type === 'GET_CACHE_STATUS') {
      event.waitUntil(
        (async function () {
          var cache = await caches.open(SZ_CACHE);
          var keys = await cache.keys();
          var hasRoot = Boolean((await cache.match('/')) || (await cache.match('/index.html')));
          if (event.source && event.source.postMessage) {
            event.source.postMessage({
              type: 'SZ_CACHE_STATUS',
              ready: hasRoot && keys.length >= 3,
              hasRoot: hasRoot,
              count: keys.length,
            });
          }
        })()
      );
    }
  });

  self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (!req || req.method !== 'GET') return;

    var url;
    try {
      url = new URL(req.url);
    } catch (e) {
      return;
    }

    // Cache-first Google Fonts so slow/blocked fonts never freeze cold PC boot
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
      event.respondWith(
        (async function () {
          var fontCache = await caches.open(SZ_CACHE);
          var hit = await fontCache.match(req);
          if (hit) return hit;

          var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          var timer = controller
            ? setTimeout(function () {
                controller.abort();
              }, 2200)
            : null;
          try {
            var res = await fetch(req, { signal: controller ? controller.signal : undefined });
            if (timer) clearTimeout(timer);
            if (res && (res.ok || res.type === 'opaque')) {
              fontCache.put(req, res.clone()).catch(function () {});
              return res;
            }
          } catch (e) {
            if (timer) clearTimeout(timer);
          }
          if (url.hostname === 'fonts.googleapis.com') {
            return new Response('', { status: 200, headers: { 'Content-Type': 'text/css' } });
          }
          return new Response('', { status: 504 });
        })()
      );
      return;
    }

    if (url.origin !== self.location.origin) return;

    var pathname = url.pathname;
    if (
      pathname.indexOf('/api/') === 0 ||
      pathname === '/sw.js' ||
      pathname === '/dev-sw.js' ||
      pathname === '/sz-sw-offline.js' ||
      pathname.indexOf('/workbox-') === 0 ||
      pathname === '/__vite_ping' ||
      /\.pdf$/i.test(pathname)
    ) {
      return;
    }

    // INSTANT COLD-BOOT NAVIGATION HANDLER (Cache-First + Safe Background Revalidate)
    // Ensures clicking the saved Windows 11 / Mobile app icon after full PC shutdown
    // ALWAYS opens Smart Zone immediately in <50ms, even when backend/AI Studio is sleeping or offline.
    if (req.mode === 'navigate') {
      event.respondWith(
        (async function () {
          var cache = await caches.open(SZ_CACHE);
          var cachedShell =
            (await cache.match('/')) ||
            (await cache.match('/index.html')) ||
            (await cache.match(req.url)) ||
            (await caches.match('/index.html'));

          if (cachedShell) {
            // Serve cached app shell immediately; quietly update in background only if healthy
            event.waitUntil(revalidateNavigationShell(req));
            return cachedShell;
          }

          // First-ever launch before cache exists: fetch from network and cache atomically
          try {
            var firstRes = await fetch(req, { credentials: 'same-origin' });
            if (await validateAppShellHtml(firstRes)) {
              var html = await firstRes.clone().text();
              var deps = extractHtmlAssetUrls(html);
              if (deps.length) {
                event.waitUntil(warmAssetUrlList(deps, false));
              }
              await cache.put('/', firstRes.clone());
              await cache.put('/index.html', firstRes.clone());
              await cache.put(req.url, firstRes.clone());
            }
            return firstRes;
          } catch (e) {
            return new Response(
              '<!doctype html><html><body style="font-family:sans-serif;padding:24px;text-align:center"><h2>Smart Zone</h2><p>App pehli baar load ho raha hai — kripya internet connect karke Refresh karein.</p><button onclick="location.reload()">Retry</button></body></html>',
              { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          }
        })()
      );
      return;
    }

    // Same-origin static modules, scripts, CSS, icons, wallpapers & manifest (Cache-First)
    event.respondWith(
      (async function () {
        var cache = await caches.open(SZ_CACHE);
        var cached =
          (await cache.match(req)) ||
          (await cache.match(url.pathname)) ||
          (await cache.match(req, { ignoreSearch: true })) ||
          (await caches.match(req));

        var networkPromise = fetch(req, {
          credentials: 'same-origin',
          redirect: 'manual',
        })
          .then(function (netRes) {
            if (isExpectedStaticResponse(pathname, netRes)) {
              cache.put(req, netRes.clone()).catch(function () {});
              if (url.search && pathname.indexOf('/src/') === 0) {
                cache.put(url.pathname, netRes.clone()).catch(function () {});
              }
              return netRes;
            }
            return null;
          })
          .catch(function () {
            return null;
          });

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        var live = await networkPromise;
        if (live) return live;

        if (isViteDevUtilityPath(pathname)) {
          return makeDevClientFallbackResponse(pathname);
        }

        return new Response('Offline asset unavailable', {
          status: 503,
          statusText: 'Offline',
        });
      })()
    );
  });
})();
