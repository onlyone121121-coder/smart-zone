import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FileText,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PptDeck } from '../types';
import { speakText, stopSpeaking } from '../utils/speech';
import { PptSlideCanvas } from './PptSlideCanvas';

interface PptPresenterOverlayProps {
  deck: PptDeck;
  activeIndex: number;
  onChangeIndex: (idx: number) => void;
  onExit: () => void;
  onOpenShare?: () => void;
}

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function PptPresenterOverlay({
  deck,
  activeIndex,
  onChangeIndex,
  onExit,
  onOpenShare,
}: PptPresenterOverlayProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [laserOn, setLaserOn] = useState(false);
  const [autoPlaySec, setAutoPlaySec] = useState<number>(0);
  const [speakNotes, setSpeakNotes] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const laserDotRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const safeIndex = Math.max(0, Math.min(activeIndex, deck.slides.length - 1));
  const activeSlide = deck.slides[safeIndex] || deck.slides[0];
  const speechLang: 'hi-IN' | 'en-IN' = deck.language === 'english' ? 'en-IN' : 'hi-IN';

  const goPrev = useCallback(() => {
    onChangeIndex(Math.max(0, safeIndex - 1));
  }, [onChangeIndex, safeIndex]);

  const goNext = useCallback(() => {
    onChangeIndex(Math.min(deck.slides.length - 1, safeIndex + 1));
  }, [onChangeIndex, safeIndex, deck.slides.length]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore if browser or iframe restricts fullscreen
    }
  }, []);

  const handleExit = useCallback(() => {
    setAutoPlaySec(0);
    stopSpeaking();
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
    onExit();
  }, [onExit]);

  // Sync fullscreen indicator on Escape exit
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Elapsed presentation timer
  useEffect(() => {
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showGrid) setShowGrid(false);
        else handleExit();
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') {
        if (showGrid) return;
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (showGrid) return;
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      } else if (e.key.toLowerCase() === 'g') {
        setShowGrid((v) => !v);
      } else if (e.key.toLowerCase() === 'l') {
        setLaserOn((v) => !v);
      } else if (e.key.toLowerCase() === 'p') {
        setAutoPlaySec((s) => (s > 0 ? 0 : 5));
      } else if (e.key.toLowerCase() === 'f') {
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, handleExit, showGrid, toggleFullscreen]);

  // Auto-play timer
  useEffect(() => {
    if (autoPlaySec <= 0 || showGrid) return;
    const timer = window.setInterval(() => {
      onChangeIndex(safeIndex + 1 < deck.slides.length ? safeIndex + 1 : 0);
    }, autoPlaySec * 1000);
    return () => window.clearInterval(timer);
  }, [autoPlaySec, showGrid, safeIndex, deck.slides.length, onChangeIndex]);

  // Voice narration
  useEffect(() => {
    if (!speakNotes) {
      stopSpeaking();
      return;
    }
    const text = activeSlide?.speakerNotes?.trim() || `${activeSlide?.title || ''}. ${(activeSlide?.bullets || []).join('. ')}`;
    if (text) speakText(text, speechLang);
  }, [speakNotes, safeIndex, activeSlide, speechLang]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!laserOn || !stageRef.current || !laserDotRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    laserDotRef.current.style.opacity = '1';
    laserDotRef.current.style.transform = `translate3d(${x - 8}px, ${y - 8}px, 0)`;
  };

  const handleStagePointerLeave = () => {
    if (laserDotRef.current) laserDotRef.current.style.opacity = '0';
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 42) return;
    if (dx < 0) goNext();
    else goPrev();
  };

  const handleSlideClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (laserOn || showGrid || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.25) goPrev();
    else goNext();
  };

  const progressRatio = useMemo(
    () => (deck.slides.length > 0 ? (safeIndex + 1) / deck.slides.length : 0),
    [safeIndex, deck.slides.length]
  );

  if (!activeSlide) return null;

  return (
    <div
      ref={rootRef}
      className="sz-no-print fixed inset-0 z-[100] flex flex-col bg-[#07090F] text-white"
    >
      {/* Subtle Top Show Bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-2.5 text-xs text-white/80 sm:px-6">
        <span className="truncate font-display text-sm font-semibold text-white">
          {deck.title}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setElapsedSec(0)}
            title="Click to reset timer"
            className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-white/75 hover:text-white"
          >
            <span>{formatTimer(elapsedSec)}</span>
            <RotateCcw className="h-3 w-3 opacity-70" />
          </button>
          <span className="hidden text-[11px] text-white/45 lg:inline">
            ← → slide · L laser · G grid · N notes · Esc exit
          </span>
        </div>
      </div>

      {/* Main Stage or All-Slides Grid */}
      {showGrid ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm font-semibold text-white">
                All Slides ({deck.slides.length}) — click any slide to show
              </p>
              <button
                type="button"
                onClick={() => setShowGrid(false)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
                <span>Back to Slide</span>
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {deck.slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onChangeIndex(idx);
                    setShowGrid(false);
                  }}
                  className={`group rounded-xl border p-2 text-left transition-colors ${
                    idx === safeIndex
                      ? 'border-[#6366F1] bg-[#6366F1]/20'
                      : 'border-white/10 bg-white/5 hover:border-white/35'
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
                      showFooter={false}
                      showSlideNumbers={false}
                    />
                  </div>
                  <p className="mt-2 truncate font-mono text-[11px] tabular-nums text-white/80">
                    {String(idx + 1).padStart(2, '0')} · {s.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="flex min-h-0 flex-1 items-center justify-center px-3 py-2 sm:px-8"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            ref={stageRef}
            onPointerMove={handleStagePointerMove}
            onPointerLeave={handleStagePointerLeave}
            onClick={handleSlideClick}
            className={`relative w-full overflow-hidden rounded-xl shadow-2xl ${
              deck.aspectRatio === '4:3' ? 'max-w-[min(94vw,106vh)]' : 'max-w-[min(95vw,144vh)]'
            } ${laserOn ? 'cursor-crosshair' : 'cursor-pointer'}`}
          >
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
              animateKey={`present-${activeSlide.id}-${safeIndex}`}
            />
            {laserOn && (
              <div
                ref={laserDotRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 z-30 h-4 w-4 rounded-full bg-red-500 opacity-0 ring-4 ring-red-500/35"
              />
            )}
          </div>
        </div>
      )}

      {/* Optional Speaker Notes Drawer */}
      {showNotes && !showGrid && (
        <div className="mx-auto mb-2 w-[calc(100%-24px)] max-w-4xl rounded-xl border border-white/15 bg-white/10 px-5 py-3 text-xs leading-relaxed text-white/90 backdrop-blur-md">
          <span className="font-semibold text-white">Speaker Notes: </span>
          {activeSlide.speakerNotes?.trim() || 'Is slide ke liye koi speaker notes nahi hain.'}
        </div>
      )}

      {/* Progress Hairline (compositor-only transform) */}
      <div className="h-0.5 w-full overflow-hidden bg-white/10">
        <div
          className="h-full w-full origin-left bg-[#6366F1] transition-transform duration-200"
          style={{ transform: `scaleX(${progressRatio})` }}
        />
      </div>

      {/* Bottom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 text-xs sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={goPrev}
            aria-label="Previous slide"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[68px] text-center font-mono text-xs font-semibold tabular-nums">
            {String(safeIndex + 1).padStart(2, '0')} / {String(deck.slides.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            disabled={safeIndex >= deck.slides.length - 1}
            onClick={goNext}
            aria-label="Next slide"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setAutoPlaySec((s) => (s > 0 ? 0 : 5))}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap ${
              autoPlaySec > 0 ? 'bg-[#6366F1] text-white' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {autoPlaySec > 0 ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoPlaySec > 0 ? `Auto (${autoPlaySec}s)` : 'Auto Play'}</span>
          </button>
          {autoPlaySec > 0 && (
            <select
              value={autoPlaySec}
              onChange={(e) => setAutoPlaySec(Number(e.target.value))}
              aria-label="Auto play interval"
              className="min-h-[36px] rounded-lg bg-white/10 px-2 font-mono text-xs text-white focus:outline-none"
            >
              <option value={3} className="bg-[#0E131F]">3s</option>
              <option value={5} className="bg-[#0E131F]">5s</option>
              <option value={8} className="bg-[#0E131F]">8s</option>
              <option value={12} className="bg-[#0E131F]">12s</option>
            </select>
          )}
          <button
            type="button"
            onClick={() => setLaserOn((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap ${
              laserOn ? 'bg-red-600 text-white' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Laser</span>
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap ${
              showGrid ? 'bg-white text-[#07090F]' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Grid</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !speakNotes;
              setSpeakNotes(next);
              if (!next) stopSpeaking();
            }}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap ${
              speakNotes ? 'bg-[#6366F1] text-white' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {speakNotes ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Voice</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap ${
              showNotes ? 'bg-white text-[#07090F]' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Notes</span>
          </button>
          {onOpenShare && (
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/10 px-3 font-medium hover:bg-white/20 whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/15 px-3.5 font-semibold hover:bg-white/25 whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            <span>Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
