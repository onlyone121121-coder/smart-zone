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
    __szSwUpdateReady?: boolean;
    __szSwRegistration?: ServiceWorkerRegistration | null;
    __szApplySwUpdate?: (() => Promise<void>) | null;
  }
}

window.__szWarmOfflineShell = collectAndWarmAllAssets;
window.__szSwUpdateReady = false;
window.__szSwRegistration = null;
window.__szApplySwUpdate = null;

function notifySwUpdateAvailable(registration: ServiceWorkerRegistration | null, applyFn: () => Promise<void>) {
  window.__szSwUpdateReady = true;
  window.__szSwRegistration = registration;
  window.__szApplySwUpdate = applyFn;
  window.dispatchEvent(new CustomEvent('sz-sw-update-available'));
}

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

// Prompt-based updates: never force-reload or silently swap versions behind the user's back.
// The full-screen AppUpdateGate overlay activates the new SW ONLY when the user presses "Update Karein".
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    notifySwUpdateAvailable(window.__szSwRegistration ?? null, async () => {
      await updateSW(true);
    });
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    window.__szSwRegistration = registration;
    void collectAndWarmAllAssets(false);

    if (registration.waiting) {
      notifySwUpdateAvailable(registration, async () => {
        registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
      });
    }

    const triggerCheck = () => {
      if (navigator.onLine) {
        registration.update().catch(() => {});
      }
    };

    window.setInterval(triggerCheck, 45 * 1000);
    window.addEventListener('online', triggerCheck);
    window.addEventListener('focus', triggerCheck);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerCheck();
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
      window.__szSwRegistration = reg;
      if (reg.waiting) {
        notifySwUpdateAvailable(reg, async () => {
          reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
        });
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            notifySwUpdateAvailable(reg, async () => {
              reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
            });
          }
        });
      });
      if (navigator.onLine) {
        reg.update().catch(() => {});
      }
      void collectAndWarmAllAssets(false);
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
