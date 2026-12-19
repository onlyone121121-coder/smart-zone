import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __szDeferredPrompt?: BeforeInstallPromptEvent | null;
    __szWarmOfflineShell?: (force?: boolean) => Promise<number>;
  }
}

export type DevicePlatform = 'android' | 'ios' | 'windows' | 'mac' | 'desktop';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__szDeferredPrompt ?? null : null
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [platform, setPlatform] = useState<DevicePlatform>('desktop');
  const [inIframe, setInIframe] = useState(false);
  const [offlineCacheReady, setOfflineCacheReady] = useState(false);
  const [offlineCacheCount, setOfflineCacheCount] = useState(0);
  const [isWarmingCache, setIsWarmingCache] = useState(false);

  const checkOfflineCache = useCallback(async () => {
    try {
      if (typeof caches !== 'undefined') {
        const cache = await caches.open('sz-offline-shell-v3');
        const keys = await cache.keys();
        const hasRoot = Boolean((await cache.match('/')) || (await cache.match('/index.html')));
        setOfflineCacheCount(keys.length);
        setOfflineCacheReady(hasRoot && keys.length >= 3);
        return;
      }
    } catch {
      // ignore
    }
    if (typeof navigator !== 'undefined' && navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'GET_CACHE_STATUS' });
    }
  }, []);

  const refreshOfflineCache = useCallback(async (): Promise<boolean> => {
    setIsWarmingCache(true);
    try {
      if (typeof window !== 'undefined' && window.__szWarmOfflineShell) {
        await window.__szWarmOfflineShell(true);
      }
      await new Promise((r) => setTimeout(r, 900));
      await checkOfflineCache();
      return true;
    } catch {
      return false;
    } finally {
      setIsWarmingCache(false);
    }
  }, [checkOfflineCache]);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIOS(isIOSDevice(ua));

    if (iosDevice) {
      setPlatform('ios');
    } else if (/android/.test(ua)) {
      setPlatform('android');
    } else if (/win/.test(ua)) {
      setPlatform('windows');
    } else if (/mac/.test(ua)) {
      setPlatform('mac');
    } else {
      setPlatform('desktop');
    }

    const syncFromWindow = () => {
      if (window.__szDeferredPrompt) {
        setDeferredPrompt(window.__szDeferredPrompt);
      }
    };

    syncFromWindow();
    void checkOfflineCache();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__szDeferredPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      window.__szDeferredPrompt = null;
      setDeferredPrompt(null);
      void refreshOfflineCache();
    };

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        count?: number;
        ready?: boolean;
      } | null;
      if (!data) return;
      if (data.type === 'SZ_CACHE_READY') {
        void checkOfflineCache();
      } else if (data.type === 'SZ_CACHE_STATUS') {
        if (typeof data.count === 'number') setOfflineCacheCount(data.count);
        if (typeof data.ready === 'boolean') setOfflineCacheReady(data.ready);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('sz-beforeinstallprompt', syncFromWindow);
    window.addEventListener('appinstalled', handleAppInstalled);
    navigator.serviceWorker?.addEventListener('message', handleSwMessage);

    const timer = window.setTimeout(() => void checkOfflineCache(), 3200);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('sz-beforeinstallprompt', syncFromWindow);
      window.removeEventListener('appinstalled', handleAppInstalled);
      navigator.serviceWorker?.removeEventListener('message', handleSwMessage);
    };
  }, [checkOfflineCache, refreshOfflineCache]);

  const install = async (): Promise<boolean> => {
    const promptTarget = deferredPrompt ?? window.__szDeferredPrompt ?? null;
    if (!promptTarget) return false;
    try {
      await promptTarget.prompt();
      const { outcome } = await promptTarget.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        window.__szDeferredPrompt = null;
        setDeferredPrompt(null);
        void refreshOfflineCache();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    platform,
    inIframe,
    offlineCacheReady,
    offlineCacheCount,
    isWarmingCache,
    refreshOfflineCache,
    install,
  };
}

function isIOSDevice(ua: string): boolean {
  return /iphone|ipad|ipod/.test(ua);
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
