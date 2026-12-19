import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  HardDriveDownload,
  Laptop,
  Loader2,
  MonitorDown,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { DevicePlatform } from '../hooks/usePWAInstall';

interface InstallAppModalProps {
  isOpen: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  platform: DevicePlatform;
  inIframe: boolean;
  hasChatMessages: boolean;
  offlineCacheReady: boolean;
  offlineCacheCount: number;
  isWarmingCache: boolean;
  onRefreshOfflineCache: () => Promise<boolean>;
  onInstallNative: () => Promise<boolean>;
  onDownloadChatTranscript: () => void;
  onClose: () => void;
}

export function InstallAppModal({
  isOpen,
  isInstallable,
  isInstalled,
  isIOS,
  platform,
  inIframe,
  hasChatMessages,
  offlineCacheReady,
  offlineCacheCount,
  isWarmingCache,
  onRefreshOfflineCache,
  onInstallNative,
  onDownloadChatTranscript,
  onClose,
}: InstallAppModalProps) {
  const defaultTab = platform === 'android' || platform === 'ios' ? 'mobile' : 'pc';
  const [tab, setTab] = useState<'pc' | 'mobile'>(defaultTab);
  const [installedNow, setInstalledNow] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [cacheRefreshedNow, setCacheRefreshedNow] = useState(false);

  if (!isOpen) return null;

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const standaloneInstallUrl = appOrigin ? `${appOrigin}/?install=smartzone` : '/?install=smartzone';
  const isDevWorkspaceOrigin =
    typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-');

  const handleInstallClick = async () => {
    const ok = await onInstallNative();
    if (ok) {
      setInstalledNow(true);
    }
  };

  const handleCopyUrl = async () => {
    if (!appOrigin) return;
    try {
      await navigator.clipboard.writeText(appOrigin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleRefreshCache = async () => {
    const ok = await onRefreshOfflineCache();
    if (ok) {
      setCacheRefreshedNow(true);
      window.setTimeout(() => setCacheRefreshedNow(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-modal-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5E8F0] bg-white shadow-xl dark:border-[#232A3E] dark:bg-[#131724]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E8F0] px-5 py-4 dark:border-[#232A3E]">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/smart-zone-icon.png"
              alt="Smart Zone Icon"
              className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-xs"
            />
            <div className="min-w-0">
              <h2
                id="install-modal-title"
                className="font-display text-lg font-semibold text-[#111827] dark:text-white"
              >
                Smart Zone App Install (Windows 11 / Mobile)
              </h2>
              <p className="mt-0.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                PC shutdown ke baad bhi 1-click mein turant khulne wala standalone Desktop &amp; Phone App.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download dialog"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#525B6D] transition-colors hover:bg-[#F1F3F9] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1C2235] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {/* PC Shutdown / Cold-Boot Instant Startup Cache Card */}
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              offlineCacheReady
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100'
                : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <HardDriveDownload className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    {offlineCacheReady
                      ? `PC Shutdown Instant-Open Ready (${offlineCacheCount} files saved locally)`
                      : 'PC Instant-Open Cache taiyaar ho raha hai...'}
                  </p>
                  <p className="mt-0.5 leading-relaxed opacity-90">
                    Ab aapka computer shutdown ho ya AI Studio band ho — saved app icon click karte hi Smart Zone bina wait kiye seedha PC storage se turant khulega.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isWarmingCache}
                onClick={handleRefreshCache}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-current/20 bg-white/80 px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-white disabled:opacity-60 dark:bg-black/25 dark:hover:bg-black/40"
              >
                {isWarmingCache ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : cacheRefreshedNow ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>
                  {isWarmingCache
                    ? 'Saving...'
                    : cacheRefreshedNow
                      ? 'Cache Updated!'
                      : 'Update PC Cache'}
                </span>
              </button>
            </div>
          </div>

          {/* Primary Windows 11 / Native App Install Section */}
          {isInstalled || installedNow ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Smart Zone aapke PC / device par asli standalone app ki tarah install hai! Yeh Desktop, Start Menu aur Taskbar se click karte hi seedha khulega.
              </span>
            </div>
          ) : isInstallable ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#4338CA]/35 bg-[#EEF2FF] p-4 dark:border-[#6366F1]/45 dark:bg-[#191F38]">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#111827] dark:text-white">
                  1-Click Windows 11 / Device App Install
                </p>
                <p className="mt-0.5 text-xs text-[#525B6D] dark:text-[#CBD5E1]">
                  Seedha Start Menu, Desktop aur Taskbar mein Smart Zone software app ke roop mein save karein.
                </p>
              </div>
              <button
                type="button"
                onClick={handleInstallClick}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#3730A3] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                <MonitorDown className="h-4 w-4" />
                <span>Install Smart Zone</span>
              </button>
            </div>
          ) : inIframe ? (
            <div className="space-y-3 rounded-xl border border-[#4338CA]/30 bg-[#EEF2FF] p-4 dark:border-[#6366F1]/40 dark:bg-[#191F38]">
              <div className="flex items-start gap-2.5">
                <MonitorDown className="mt-0.5 h-5 w-5 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111827] dark:text-white">
                    Windows 11 App ke roop mein Save karein
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                    Preview frame ke andar Windows App Installer button disabled rehta hai. Naye Chrome / Edge window mein kholte hi aapko seedha{' '}
                    <strong className="text-[#111827] dark:text-white">Install Smart Zone</strong> option mil jayega aur yeh PC shutdown ke baad bhi 1-click mein chalega.
                  </p>
                </div>
              </div>
              <a
                href={standaloneInstallUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#3730A3] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                <Download className="h-4 w-4" />
                <span>Open Standalone Window &amp; Install App</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-4 text-xs leading-relaxed text-[#334155] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]">
              <p className="font-semibold text-[#111827] dark:text-white">
                Browser Install Button Abhi Show Nahi Hua? Yeh Karein:
              </p>
              <p>
                Address bar ke right side par{' '}
                <strong className="text-[#111827] dark:text-white">Install Smart Zone</strong> icon dabayein, ya page ko{' '}
                <strong className="text-[#111827] dark:text-white">1 baar Refresh (F5)</strong> karke dobara dekhein. Agar aap{' '}
                <strong className="text-[#111827] dark:text-white">Microsoft Edge</strong> mein kholna chahte hain to neeche se link copy karein:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#3730A3] dark:bg-[#6366F1]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Refresh &amp; Check Install</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUrl ? 'Link Copy Ho Gaya!' : 'Copy App Link (Edge/Mobile)'}</span>
                </button>
              </div>
            </div>
          )}

          {isDevWorkspaceOrigin && (() => {
            const alwaysOnOrigin = appOrigin.replace('://ais-dev-', '://ais-pre-');
            const alwaysOnInstallUrl = `${alwaysOnOrigin}/?install=smartzone`;
            return (
              <div className="space-y-2.5 rounded-xl border border-[#4338CA]/30 bg-[#EEF2FF]/70 p-3.5 text-xs leading-relaxed text-[#1E293B] dark:border-[#6366F1]/40 dark:bg-[#191F38] dark:text-[#E2E8F0]">
                <p className="font-semibold text-[#111827] dark:text-white">
                  Online + Offline Dono PC Shutdown ke baad Bina Editor Chale:
                </p>
                <p>
                  Abhi aap editor preview link par hain (ispar PC band hone par Online AI sleep ho jata hai).{' '}
                  <strong className="text-[#111827] dark:text-white">Offline</strong> to yahan bhi 1-click chalega, lekin agar{' '}
                  <strong className="text-[#111827] dark:text-white">Online AI + Offline Dono</strong> bina My Apps khole hamesha chalein, to neeche ke Always-On App button se kholkar install karein:
                </p>
                <a
                  href={alwaysOnInstallUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-[#4338CA] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Always-On App Kholo (Online + Offline Save)</span>
                </a>
              </div>
            );
          })()}

          {/* Device Tabs: PC (Windows 11) vs Mobile */}
          <div>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
              <button
                type="button"
                onClick={() => setTab('pc')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'pc'
                    ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
                }`}
              >
                <Laptop className="h-4 w-4" />
                <span>Windows 11 / PC</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('mobile')}
                className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  tab === 'mobile'
                    ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>Mobile (Android / iPhone)</span>
              </button>
            </div>

            {tab === 'pc' ? (
              <div className="mt-3.5 space-y-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-4 text-xs leading-relaxed text-[#334155] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]">
                <p className="font-semibold text-[#111827] dark:text-white">
                  Windows 11 mein Link nahi — Mukammal App kaise Save karein:
                </p>
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>
                    <strong className="text-[#111827] dark:text-white">Create shortcut / Bookmark mat chunein</strong> (wo link banata hai). Iske bajaye address bar ke right side par{' '}
                    <strong className="text-[#111827] dark:text-white">Install Smart Zone</strong> icon dabayein ya upar neele{' '}
                    <strong className="text-[#111827] dark:text-white">Install Smart Zone</strong> button par click karein.
                  </li>
                  <li>
                    <strong className="text-[#111827] dark:text-white">Microsoft Edge:</strong> Top-right{' '}
                    <strong className="text-[#111827] dark:text-white">Menu (⋯) → Apps → Install Smart Zone</strong> chunein.
                  </li>
                  <li>
                    <strong className="text-[#111827] dark:text-white">Google Chrome:</strong> Top-right{' '}
                    <strong className="text-[#111827] dark:text-white">Menu (⋮) → Cast, save, and share → Install Smart Zone</strong> par click karein.
                  </li>
                  <li>
                    Popup mein <strong className="text-[#111827] dark:text-white">Create Desktop shortcut / Pin to Taskbar / Pin to Start</strong> tick karke{' '}
                    <strong className="text-[#111827] dark:text-white">Allow</strong> kar dein.
                  </li>
                  <li>
                    Agar pehle purana app save kiya tha, to 1 baar upar{' '}
                    <strong className="text-[#111827] dark:text-white">Update PC Cache</strong> daba dein — ab PC shutdown ke baad bhi 1 click par seedha open hoga!
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-3.5 space-y-3 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-4 text-xs leading-relaxed text-[#334155] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]">
                <div>
                  <p className="font-semibold text-[#111827] dark:text-white">
                    Android Phone (Chrome — Poori App Install):
                  </p>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>
                      Chrome ke top-right <strong className="text-[#111827] dark:text-white">⋮</strong>{' '}
                      menu mein <strong className="text-[#111827] dark:text-white">Add to Home screen → Install app</strong> chunein (Create shortcut nahi!).
                    </li>
                    <li>
                      Confirmation dialog mein <strong className="text-[#111827] dark:text-white">Install</strong> tap karein — yeh aapke phone ke App Drawer mein bina browser badge ke asli app ban kar save hoga.
                    </li>
                  </ol>
                </div>
                <div className="border-t border-[#E5E8F0] pt-2.5 dark:border-[#232A3E]">
                  <p className="font-semibold text-[#111827] dark:text-white">
                    iPhone / iPad (Safari){isIOS ? ' — Aapka Device' : ''}:
                  </p>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>
                      Safari ke neeche <strong className="text-[#111827] dark:text-white">Share</strong>{' '}
                      button par tap karein.
                    </li>
                    <li>
                      Neeche scroll karke{' '}
                      <strong className="text-[#111827] dark:text-white">Add to Home Screen</strong>{' '}
                      par tap karein.
                    </li>
                  </ol>
                </div>
              </div>
            )}
          </div>

          {/* Chat Transcript Backup */}
          <div className="border-t border-[#E5E8F0] pt-4 dark:border-[#232A3E]">
            <button
              type="button"
              disabled={!hasChatMessages}
              onClick={onDownloadChatTranscript}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] whitespace-nowrap transition-colors hover:border-[#4338CA] hover:bg-[#EEF2FF]/60 disabled:opacity-45 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0] dark:hover:border-[#6366F1]"
            >
              <FileDown className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
              <span>Chat History Save (.txt)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
