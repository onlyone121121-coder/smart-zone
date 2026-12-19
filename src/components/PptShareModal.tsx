import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  Play,
  Share2,
  X,
} from 'lucide-react';
import { PptDeck } from '../types';
import {
  buildPptxFile,
  encodeDeckToShareHash,
  exportDeckToHtmlSlideshow,
  exportDeckToMarkdown,
  exportDeckToPptx,
} from '../utils/pptEngine';

interface PptShareModalProps {
  deck: PptDeck;
  isOnline: boolean;
  onClose: () => void;
  onPreviewShared?: (deck: PptDeck) => void;
}

export function PptShareModal({
  deck,
  isOnline,
  onClose,
  onPreviewShared,
}: PptShareModalProps) {
  const [shareUrl, setShareUrl] = useState('');
  const [shareModeLabel, setShareModeLabel] = useState('');
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [isSharingFile, setIsSharingFile] = useState(false);

  const buildBaseUrl = () => {
    try {
      const u = new URL(window.location.href);
      u.search = '';
      u.hash = '';
      return u.toString();
    } catch {
      return `${window.location.origin}/`;
    }
  };

  const generateShareLink = useCallback(async () => {
    setIsCreatingLink(true);
    setLinkError('');
    setActionMsg('');
    const base = buildBaseUrl();

    try {
      if (isOnline) {
        const res = await fetch('/api/ppt/share', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deck }),
        });
        const data = (await res.json()) as { shareId?: string; error?: string };
        if (res.ok && data.shareId) {
          setShareUrl(`${base}?show-ppt=${encodeURIComponent(data.shareId)}`);
          setShareModeLabel('Live Show Link (photos aur sab slides ke saath)');
          return;
        }
        setLinkError(data.error || 'Server link ban nahi paya — offline link bana raha hu.');
      }

      const encoded = encodeDeckToShareHash(deck);
      if (encoded) {
        setShareUrl(`${base}#ppt-share=${encoded}`);
        setShareModeLabel('Offline Direct Link (text-only, bina server ke khulega)');
      } else {
        setLinkError('Presentation bahut badi hai — niche se .HTML Slideshow ya .PPTX file share karein.');
      }
    } catch {
      const encoded = encodeDeckToShareHash(deck);
      if (encoded) {
        setShareUrl(`${base}#ppt-share=${encoded}`);
        setShareModeLabel('Offline Direct Link (bina internet ke bhi khulega)');
      } else {
        setLinkError('Share link nahi ban paya. Aap .HTML Slideshow ya .PPTX download karke bhej sakte hain.');
      }
    } finally {
      setIsCreatingLink(false);
    }
  }, [deck, isOnline]);

  useEffect(() => {
    void generateShareLink();
  }, [generateShareLink]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setActionMsg('Link box mein click karke Ctrl+C / Copy kar lein.');
    }
  };

  const handleCopyText = async () => {
    const summary = shareUrl
      ? `${deck.title}\nSlideshow dekhein: ${shareUrl}\n\n${exportDeckToMarkdown(deck)}`
      : exportDeckToMarkdown(deck);
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      setActionMsg('Copy karne ki permission nahi mili.');
    }
  };

  const handleNativeShare = async () => {
    setActionMsg('');
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setActionMsg('Is browser mein direct share menu available nahi hai — upar se Copy Link, WhatsApp ya .PPTX use karein.');
      return;
    }
    setIsSharingFile(true);
    try {
      const file = await buildPptxFile(deck);
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: deck.title,
          text: `${deck.title} (${deck.slides.length} slides)`,
          files: [file],
        });
        setActionMsg('PPTX file share ho gayi!');
        return;
      }
      await navigator.share({
        title: deck.title,
        text: `${deck.title} — ${deck.slides.length} slides presentation`,
        url: shareUrl || undefined,
      });
      setActionMsg('Share complete!');
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setActionMsg('Direct share cancel/block hua — Copy Link ya Download use karein.');
      }
    } finally {
      setIsSharingFile(false);
    }
  };

  const handleDownloadHtml = () => {
    exportDeckToHtmlSlideshow(deck);
    setActionMsg('Standalone .HTML slideshow download ho gayi — ise kisi ko bhi bhej kar bina PowerPoint/internet show karein!');
  };

  const handleDownloadPptx = async () => {
    setActionMsg('');
    try {
      await exportDeckToPptx(deck);
      setActionMsg('Editable .PPTX download ho gayi!');
    } catch {
      setActionMsg('.PPTX download mein dikkat aayi.');
    }
  };

  const whatsappText = encodeURIComponent(
    shareUrl
      ? `PPT Slideshow: *${deck.title}* (${deck.slides.length} slides)\nScreen par dekhne ke liye kholein:\n${shareUrl}`
      : `PPT Slideshow: *${deck.title}* (${deck.slides.length} slides)`
  );
  const mailSubject = encodeURIComponent(`PPT Presentation: ${deck.title}`);
  const mailBody = encodeURIComponent(
    `Hello,\n\nYeh meri presentation "${deck.title}" (${deck.slides.length} slides) hai.${
      shareUrl ? `\n\nSlideshow Link:\n${shareUrl}` : ''
    }\n\n— ${deck.author || 'Smart Zone'}`
  );

  return (
    <div
      className="sz-no-print fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ppt-share-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E5E8F0] bg-white p-5 shadow-xl dark:border-[#232A3E] dark:bg-[#131724]">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E8F0] pb-3.5 dark:border-[#232A3E]">
          <div className="min-w-0">
            <h2
              id="ppt-share-title"
              className="flex items-center gap-2 font-display text-lg font-semibold text-[#111827] dark:text-white"
            >
              <Share2 className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
              <span>Share &amp; Show PPT</span>
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#525B6D] dark:text-[#94A3B8]">
              {deck.title} · <span className="font-mono tabular-nums">{deck.slides.length} slides</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#525B6D] hover:bg-[#F1F3F9] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1C2235] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Shareable Live Link */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-white">
              <Link2 className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
              <span>Live Slideshow Link</span>
            </span>
            {shareModeLabel && (
              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{shareModeLabel}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={isCreatingLink ? 'Share link ban raha hai...' : shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Shareable presentation URL"
              className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 font-mono text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            />
            <button
              type="button"
              disabled={!shareUrl || isCreatingLink}
              onClick={() => void handleCopyLink()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#4338CA] px-4 text-xs font-semibold text-white hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#6366F1]"
            >
              {isCreatingLink ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : copiedLink ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
          </div>
          {onPreviewShared && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreviewShared(deck);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline dark:text-[#A5B4FC]"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Abhi Show View mein preview dekhein (jaisa receiver ko dikhega)</span>
            </button>
          )}
          {linkError && (
            <p className="text-xs text-amber-700 dark:text-amber-300">{linkError}</p>
          )}
        </div>

        {/* Share & Export Options Grid */}
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={isSharingFile}
            onClick={() => void handleNativeShare()}
            className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-left text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] disabled:opacity-60 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            {isSharingFile ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#4338CA]" />
            ) : (
              <Share2 className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
            )}
            <span className="truncate">Share via Device Apps</span>
          </button>

          <a
            href={`https://wa.me/?text=${whatsappText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#059669] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <span className="flex items-center gap-2.5 truncate">
              <MessageCircle className="h-4 w-4 shrink-0 text-[#059669]" />
              <span>Share on WhatsApp</span>
            </span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-50" />
          </a>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-left text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <FileCode2 className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="min-w-0 truncate">Offline .HTML Slideshow</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPptx()}
            className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-left text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Download className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">Download .PPTX File</span>
          </button>

          <a
            href={`mailto:?subject=${mailSubject}&body=${mailBody}`}
            className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Mail className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">Send via Email</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-left text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            {copiedText ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
            )}
            <span className="truncate">{copiedText ? 'Outline Copied!' : 'Copy Outline & Link'}</span>
          </button>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
          Tip: <strong>Offline .HTML Slideshow</strong> ek single file hai — kisi ko bhi WhatsApp/Telegram par bhejein, woh bina internet ya PowerPoint ke seedha screen par full slideshow dekh sakta hai.
        </p>

        {actionMsg && (
          <p className="mt-2.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]">
            {actionMsg}
          </p>
        )}
      </div>
    </div>
  );
}
