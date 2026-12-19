import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileCode2,
  LayoutGrid,
  Loader2,
  Play,
  Share2,
} from 'lucide-react';
import { PptDeck } from '../types';
import { exportDeckToHtmlSlideshow, exportDeckToPptx } from '../utils/pptEngine';
import { PptPresenterOverlay } from './PptPresenterOverlay';
import { PptShareModal } from './PptShareModal';
import { PptSlideCanvas } from './PptSlideCanvas';

interface SharedPptViewerProps {
  deck: PptDeck | null;
  isLoading: boolean;
  error: string;
  isOnline: boolean;
  onEditCopy: (deck: PptDeck) => void;
  onCloseToApp: () => void;
}

export function SharedPptViewer({
  deck,
  isLoading,
  error,
  isOnline,
  onEditCopy,
  onCloseToApp,
}: SharedPptViewerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'single' | 'grid'>('single');
  const [isPresenting, setIsPresenting] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
  }, [deck?.id]);

  useEffect(() => {
    if (!deck || isPresenting || showShare || viewMode !== 'single') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deck, isPresenting, showShare, viewMode]);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#0B0E17] px-4 text-white">
        <Loader2 className="h-7 w-7 animate-spin text-[#818CF8]" />
        <p className="text-sm text-white/80">Shared PPT Slideshow load ho rahi hai...</p>
      </div>
    );
  }

  if (error || !deck) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#F6F7FB] px-4 text-center dark:bg-[#0B0E17]">
        <div className="max-w-md space-y-3 rounded-2xl border border-[#E5E8F0] bg-white p-6 dark:border-[#232A3E] dark:bg-[#131724]">
          <h1 className="font-display text-xl font-semibold text-[#111827] dark:text-white">
            Presentation Nahi Mili
          </h1>
          <p className="text-sm text-[#525B6D] dark:text-[#94A3B8]">
            {error || 'Yeh link invalid hai ya expire ho chuka hai.'}
          </p>
          <button
            type="button"
            onClick={onCloseToApp}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#4338CA] px-4 text-xs font-semibold text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Smart Zone Kholein</span>
          </button>
        </div>
      </div>
    );
  }

  const safeIndex = Math.max(0, Math.min(activeIndex, deck.slides.length - 1));
  const activeSlide = deck.slides[safeIndex] || deck.slides[0];

  const handleDownloadPptx = async () => {
    setIsExporting(true);
    try {
      await exportDeckToPptx(deck);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#0B0E17] text-white">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#111626] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onCloseToApp}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>App</span>
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold text-white">
              {deck.title}
            </h1>
            <p className="truncate font-mono text-[11px] tabular-nums text-white/60">
              {deck.author || 'Presenter'} · {deck.slides.length} slides · {deck.aspectRatio}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'single' ? 'grid' : 'single'))}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap ${
              viewMode === 'grid'
                ? 'border-[#6366F1] bg-[#6366F1]/25 text-white'
                : 'border-white/15 bg-white/5 text-white/90 hover:bg-white/10'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>{viewMode === 'grid' ? 'Single View' : 'All Slides'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowShare(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={() => exportDeckToHtmlSlideshow(deck)}
            className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 whitespace-nowrap"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>.HTML</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleDownloadPptx()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 disabled:opacity-60 whitespace-nowrap"
          >
            {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>.PPTX</span>
          </button>
          <button
            type="button"
            onClick={() => onEditCopy(deck)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/10 whitespace-nowrap"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Copy</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPresenting(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#6366F1] px-4 text-xs font-semibold text-white hover:bg-[#4F46E5] whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Show Full Screen</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      {viewMode === 'grid' ? (
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {deck.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setViewMode('single');
                }}
                className={`rounded-xl border p-2 text-left transition-colors ${
                  idx === safeIndex
                    ? 'border-[#6366F1] bg-[#6366F1]/15'
                    : 'border-white/10 bg-white/5 hover:border-white/30'
                }`}
              >
                <div className="overflow-hidden rounded-lg">
                  <PptSlideCanvas
                    slide={s}
                    slideIndex={idx}
                    totalSlides={deck.slides.length}
                    themeId={deck.themeId}
                    aspectRatio={deck.aspectRatio}
                    language={deck.language}
                    author={deck.author}
                    footerText={deck.footerText}
                    showFooter={deck.showFooter}
                    showSlideNumbers={deck.showSlideNumbers}
                  />
                </div>
                <p className="mt-2 truncate font-mono text-xs tabular-nums text-white/80">
                  {String(idx + 1).padStart(2, '0')} · {s.title}
                </p>
              </button>
            ))}
          </div>
        </main>
      ) : (
        <main className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-6 sm:px-8">
          <div
            className={`w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl ${
              deck.aspectRatio === '4:3' ? 'max-w-[820px]' : 'max-w-[1040px]'
            }`}
          >
            {activeSlide && (
              <PptSlideCanvas
                slide={activeSlide}
                slideIndex={safeIndex}
                totalSlides={deck.slides.length}
                themeId={deck.themeId}
                aspectRatio={deck.aspectRatio}
                language={deck.language}
                author={deck.author}
                footerText={deck.footerText}
                showFooter={deck.showFooter}
                showSlideNumbers={deck.showSlideNumbers}
                transition={deck.transition}
                animateKey={`shared-${activeSlide.id}-${safeIndex}`}
              />
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-medium hover:bg-white/10 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>
            <span className="min-w-[74px] text-center font-mono text-sm font-semibold tabular-nums">
              {String(safeIndex + 1).padStart(2, '0')} / {String(deck.slides.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              disabled={safeIndex >= deck.slides.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-medium hover:bg-white/10 disabled:opacity-35"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </main>
      )}

      {isPresenting && (
        <PptPresenterOverlay
          deck={deck}
          activeIndex={safeIndex}
          onChangeIndex={setActiveIndex}
          onExit={() => setIsPresenting(false)}
          onOpenShare={() => setShowShare(true)}
        />
      )}

      {showShare && (
        <PptShareModal
          deck={deck}
          isOnline={isOnline}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  );
}
