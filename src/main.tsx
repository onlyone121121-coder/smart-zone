import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const sentUrls = new Set<string>();

async function collectAndWarmAllAssets(force = false): Promise<number> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return 0;
  const ctrl = navigator.serviceWorker.controller;
  if (!ctrl) return 0;

  const batch = new Set<string>();
  batch.add(window.location.origin + '/');
  batch.add(window.location.origin + '/index.html');
  batch.add(window.location.origin + '/manifest.webmanifest');

  try {
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    for (const entry of entries) {
      if (
        entry.name.startsWith(window.location.origin) &&
        !entry.name.includes('/api/') &&
        !/\.pdf(\?|$)/i.test(entry.name)
      ) {
        if (force || !sentUrls.has(entry.name)) {
          batch.add(entry.name);
        }
      }
    }
  } catch {
    // ignore
  }

  if (force || sentUrls.size < 10) {
    try {
      const res = await fetch('/api/offline-manifest', { cache: 'no-store' });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const data = (await res.json()) as { urls?: string[] };
        if (Array.isArray(data.urls)) {
          for (const rel of data.urls) {
            const abs = new URL(rel, window.location.origin).href;
            batch.add(abs);
          }
        }
      }
    } catch {
      // offline or sleeping server — still warm performance entries
    }
  }

  const urls = Array.from(batch);
  if (urls.length === 0) return sentUrls.size;
  for (const u of urls) sentUrls.add(u);

  ctrl.postMessage({
    type: 'WARM_OFFLINE_SHELL',
    urls,
    force,
  });
  return urls.length;
}

declare global {
  interface Window {
    __szWarmOfflineShell?: (force?: boolean) => Promise<number>;
  }
}

window.__szWarmOfflineShell = collectAndWarmAllAssets;

function setupContinuousOfflineWarming() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  window.setTimeout(() => void collectAndWarmAllAssets(false), 600);
  window.setTimeout(() => void collectAndWarmAllAssets(false), 2800);
  window.setTimeout(() => void collectAndWarmAllAssets(false), 7500);

  if (typeof PerformanceObserver !== 'undefined') {
    let timer: number | null = null;
    try {
      const observer = new PerformanceObserver(() => {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => void collectAndWarmAllAssets(false), 900);
      });
      observer.observe({ entryTypes: ['resource'] });
    } catch {
      // ignore unsupported observer
    }
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    window.setTimeout(() => void collectAndWarmAllAssets(false), 500);
  });
}

setupContinuousOfflineWarming();

// Do NOT force-reload the window on background SW updates during cold boot.
// Updates apply cleanly while cached shell keeps instant startup active.
registerSW({
  immediate: true,
  onNeedRefresh() {
    // Silent update — next launch uses refreshed assets cleanly
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    void collectAndWarmAllAssets(false);
    window.setInterval(() => {
      registration.update().catch(() => {});
    }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        registration.update().catch(() => {});
      }
    });
  },
});

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/dev-sw.js?dev-sw', {
      scope: '/',
      type: 'classic',
      updateViaCache: 'none',
    })
    .then((reg) => {
      reg.update().catch(() => {});
      void collectAndWarmAllAssets(false);
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
