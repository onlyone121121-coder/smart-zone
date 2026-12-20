import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';

interface RemoteVersionPayload {
  version?: string;
  buildId?: string;
  updatedAt?: string;
  title?: string;
  message?: string;
}

export const OPEN_UPDATE_CENTER_EVENT = 'sz-open-update-center';
export const UPDATE_STATUS_EVENT = 'sz-update-status';

export const CLIENT_APP_VERSION =
  typeof __SZ_APP_VERSION__ === 'string' && __SZ_APP_VERSION__ ? __SZ_APP_VERSION__ : '1.0.0';
const CLIENT_BUILD_ID =
  typeof __SZ_BUILD_ID__ === 'string' && __SZ_BUILD_ID__ ? __SZ_BUILD_ID__ : '';

const APPLIED_GUARD_KEY = 'sz_update_applied_guard';
const CHECK_INTERVAL_MS = 30 * 1000;

export function openAppUpdateCenter(): void {
  window.dispatchEvent(new CustomEvent(OPEN_UPDATE_CENTER_EVENT));
}

function readAppliedGuard(buildId: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(APPLIED_GUARD_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { buildId?: string; at?: number };
    if (parsed.buildId === buildId && typeof parsed.at === 'number') {
      return Date.now() - parsed.at < 25 * 1000;
    }
    return false;
  } catch {
    return false;
  }
}

function writeAppliedGuard(buildId: string): void {
  try {
    window.sessionStorage.setItem(
      APPLIED_GUARD_KEY,
      JSON.stringify({ buildId, at: Date.now() })
    );
  } catch {
    // ignore storage quota errors
  }
}

async function prepareServiceWorkerUpdate(): Promise<{ ok: boolean; error?: string }> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { ok: true };
  }
  const ctrl = navigator.serviceWorker.controller;
  if (!ctrl) {
    return { ok: true };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: { ok: boolean; error?: string }) => {
      if (settled) return;
      settled = true;
      navigator.serviceWorker.removeEventListener('message', onMsg);
      window.clearTimeout(timer);
      resolve(result);
    };

    const onMsg = (event: MessageEvent) => {
      const data = event.data as { type?: string; ok?: boolean; error?: string } | null;
      if (data && data.type === 'SZ_UPDATE_PREPARED') {
        finish({ ok: Boolean(data.ok), error: data.error || undefined });
      }
    };

    const timer = window.setTimeout(() => {
      finish({ ok: true });
    }, 9000);

    navigator.serviceWorker.addEventListener('message', onMsg);
    try {
      ctrl.postMessage({ type: 'APPLY_APP_UPDATE' });
    } catch {
      finish({ ok: true });
    }
  });
}

async function activateWaitingServiceWorker(): Promise<void> {
  if (window.__szApplySwUpdate) {
    try {
      await window.__szApplySwUpdate();
    } catch {
      // continue to fallback skipWaiting
    }
  }

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  try {
    const reg = window.__szSwRegistration || (await navigator.serviceWorker.getRegistration());
    if (reg?.waiting) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          navigator.serviceWorker.removeEventListener('controllerchange', finish);
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(finish, 2500);
        navigator.serviceWorker.addEventListener('controllerchange', finish);
        reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
      });
    }
  } catch {
    // ignore SW activation error and proceed with cache-busted reload
  }
}

async function verifyFreshServerHtml(): Promise<boolean> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`/?_sz_upd=${Date.now()}`, {
      cache: 'no-store',
      credentials: 'same-origin',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html')) return false;
    const html = await res.text();
    return html.includes('id="root"') || html.includes("id='root'");
  } catch {
    window.clearTimeout(timer);
    return false;
  }
}

export const AppUpdateGate: React.FC<{ isOnline: boolean }> = ({ isOnline }) => {
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionPayload | null>(null);
  const [latestServerInfo, setLatestServerInfo] = useState<RemoteVersionPayload | null>(null);
  const [swUpdatePending, setSwUpdatePending] = useState<boolean>(
    () => typeof window !== 'undefined' && Boolean(window.__szSwUpdateReady)
  );
  const [manualOpen, setManualOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string>('');
  const [isApplying, setIsApplying] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorText, setErrorText] = useState('');
  const isCheckingRef = useRef(false);

  const hasUpdate = Boolean(updateInfo) || swUpdatePending;

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(UPDATE_STATUS_EVENT, {
        detail: { hasUpdate, version: CLIENT_APP_VERSION, latestVersion: updateInfo?.version || latestServerInfo?.version },
      })
    );
  }, [hasUpdate, updateInfo?.version, latestServerInfo?.version]);

  // Clean ?__sz_v= cache-buster from the address bar right after reloading into an updated build
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('__sz_v')) {
        url.searchParams.delete('__sz_v');
        const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, '', cleanUrl || '/');
      }
    } catch {
      // ignore URL cleanup errors
    }
  }, []);

  const checkForAppUpdate = useCallback(
    async (userInitiated = false) => {
      if (isCheckingRef.current || isApplying) return;
      if (!navigator.onLine) {
        if (userInitiated) {
          setErrorText('Internet connect nahi hai — online hokar dobara check karein.');
        }
        return;
      }

      isCheckingRef.current = true;
      if (userInitiated) {
        setIsChecking(true);
        setErrorText('');
      }

      try {
        // Also ask the Service Worker to check for a new build in parallel
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          try {
            const reg = window.__szSwRegistration || (await navigator.serviceWorker.getRegistration());
            reg?.update().catch(() => {});
            if (reg?.waiting) {
              setSwUpdatePending(true);
            }
          } catch {
            // ignore SW update check errors
          }
        }

        let data: RemoteVersionPayload | null = null;
        const endpoints = ['/api/app-version', '/version.json'];

        for (const endpoint of endpoints) {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 5000);
          try {
            const res = await fetch(`${endpoint}?t=${Date.now()}`, {
              cache: 'no-store',
              credentials: 'same-origin',
              signal: controller.signal,
            });
            window.clearTimeout(timer);
            if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
              const parsed = (await res.json()) as RemoteVersionPayload;
              if (parsed && typeof parsed.buildId === 'string' && parsed.buildId.length > 0) {
                data = parsed;
                break;
              }
            }
          } catch {
            window.clearTimeout(timer);
          }
        }

        if (data) {
          setLatestServerInfo(data);
          setLastCheckedAt(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          );
          if (data.buildId && CLIENT_BUILD_ID && data.buildId !== CLIENT_BUILD_ID) {
            if (userInitiated || !readAppliedGuard(data.buildId)) {
              setUpdateInfo(data);
            }
          }
        } else if (userInitiated) {
          setErrorText('Server se version check nahi ho paya. Thodi der baad dobara try karein.');
        }
      } finally {
        isCheckingRef.current = false;
        if (userInitiated) {
          setIsChecking(false);
        }
      }
    },
    [isApplying]
  );

  useEffect(() => {
    const onSwUpdate = () => {
      setSwUpdatePending(true);
      void checkForAppUpdate(false);
    };
    const onOpenManual = () => {
      setErrorText('');
      setManualOpen(true);
      void checkForAppUpdate(true);
    };

    window.addEventListener('sz-sw-update-available', onSwUpdate);
    window.addEventListener(OPEN_UPDATE_CENTER_EVENT, onOpenManual);

    const bootTimer = window.setTimeout(() => void checkForAppUpdate(false), 1200);
    const interval = window.setInterval(() => void checkForAppUpdate(false), CHECK_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkForAppUpdate(false);
      }
    };
    const onFocusOrOnline = () => {
      void checkForAppUpdate(false);
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);

    return () => {
      window.removeEventListener('sz-sw-update-available', onSwUpdate);
      window.removeEventListener(OPEN_UPDATE_CENTER_EVENT, onOpenManual);
      window.clearTimeout(bootTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
    };
  }, [checkForAppUpdate]);

  const isVisible = hasUpdate || manualOpen;
  if (!isVisible) return null;

  const handleApplyUpdate = async () => {
    if (!navigator.onLine) {
      setErrorText('Internet connect karke dobara "Update Karein" dabayein.');
      return;
    }

    setIsApplying(true);
    setErrorText('');
    setStatusText('Naya version verify ho raha hai...');

    try {
      const serverHealthy = await verifyFreshServerHtml();
      if (!serverHealthy) {
        setIsApplying(false);
        setStatusText('');
        setErrorText('Server abhi ready nahi hai. Thodi der baad dobara "Update Karein" dabayein.');
        return;
      }

      setStatusText('Nayi app files download ho rahi hain...');
      const prep = await prepareServiceWorkerUpdate();
      if (!prep.ok) {
        setIsApplying(false);
        setStatusText('');
        setErrorText(prep.error || 'Update download nahi ho paya. Dobara koshish karein.');
        return;
      }

      setStatusText('Update lagaya ja raha hai, app abhi on hoga...');
      await activateWaitingServiceWorker();

      const targetBuildId = updateInfo?.buildId || `sw-${Date.now().toString(36)}`;
      writeAppliedGuard(targetBuildId);

      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('__sz_v', targetBuildId);
      window.location.replace(nextUrl.toString());
    } catch {
      setIsApplying(false);
      setStatusText('');
      setErrorText('Update complete nahi ho paya. Ek baar dobara "Update Karein" dabayein.');
    }
  };

  const title = hasUpdate
    ? updateInfo?.title || 'Naya Update Aaya Hai!'
    : 'App Update';
  const message = hasUpdate
    ? updateInfo?.message ||
      'Smart Zone ka naya update ready hai. Update karke app dobara on karne ke liye neeche Update button dabayein.'
    : 'Aapka Smart Zone abhi bilkul latest version par hai. Jab bhi naya update aayega, yahi message automatically screen par aa jayega aur button dabane par hi app update hokar on hoga.';

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sz-update-title"
      aria-describedby="sz-update-desc"
      className="sz-no-print fixed inset-0 z-[200] flex items-center justify-center bg-[#0B0E17]/75 p-4 backdrop-blur-md"
      onClick={() => {
        if (!hasUpdate && !isApplying) {
          setManualOpen(false);
        }
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E5E8F0] bg-white p-6 shadow-2xl dark:border-[#232A3E] dark:bg-[#131724]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white ${
              hasUpdate
                ? 'bg-[#4338CA] dark:bg-[#6366F1]'
                : 'bg-[#059669] dark:bg-[#059669]'
            }`}
          >
            {hasUpdate ? (
              <RefreshCw className={`h-6 w-6 ${isApplying ? 'animate-spin' : ''}`} />
            ) : (
              <CheckCircle2 className="h-6 w-6" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="sz-update-title"
              className="font-display text-xl font-bold tracking-tight text-[#111827] dark:text-white"
            >
              {title}
            </h2>
            <p
              id="sz-update-desc"
              className="mt-1.5 text-sm leading-relaxed text-[#525B6D] dark:text-[#CBD5E1]"
            >
              {message}
            </p>
          </div>
          {!hasUpdate && !isApplying && (
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              aria-label="Close"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F3F9] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1C2235] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-5 space-y-2 border-y border-[#E5E8F0] py-3 text-xs dark:border-[#232A3E]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#525B6D] dark:text-[#94A3B8]">Installed Version</span>
            <span className="font-mono font-medium text-[#111827] tabular-nums dark:text-[#E2E8F0]">
              v{CLIENT_APP_VERSION}
              {hasUpdate && updateInfo?.version && updateInfo.version !== CLIENT_APP_VERSION && (
                <>
                  <span className="mx-1.5 text-[#94A3B8]">→</span>
                  <span className="text-[#4338CA] dark:text-[#A5B4FC]">v{updateInfo.version}</span>
                </>
              )}
            </span>
          </div>
          {lastCheckedAt && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#525B6D] dark:text-[#94A3B8]">Last Check</span>
              <span className="font-mono text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {lastCheckedAt}
              </span>
            </div>
          )}
        </div>

        {!isOnline && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>Internet connect karein aur phir check / update karein.</span>
          </div>
        )}

        {errorText && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200">
            {errorText}
          </p>
        )}

        {isApplying && statusText && (
          <p className="mt-4 text-center text-xs font-medium text-[#4338CA] dark:text-[#A5B4FC]">
            {statusText}
          </p>
        )}

        {hasUpdate ? (
          <button
            type="button"
            onClick={handleApplyUpdate}
            disabled={isApplying}
            className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3730A3] focus:outline-none focus:ring-2 focus:ring-[#4338CA]/40 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
          >
            {isApplying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Update Ho Raha Hai...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Update Karein</span>
              </>
            )}
          </button>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void checkForAppUpdate(true)}
              disabled={isChecking}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-70 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
            >
              {isChecking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>{isChecking ? 'Check Ho Raha Hai...' : 'Dobara Check Karein'}</span>
            </button>
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-4 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
            >
              Band Karein
            </button>
          </div>
        )}

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#34D399]" />
          <span>Aapke saved notes, songs, PPT aur reminders safe rahenge.</span>
        </div>
      </div>
    </div>
  );
};
