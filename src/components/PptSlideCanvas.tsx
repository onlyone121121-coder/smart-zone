import React, { useEffect, useRef } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Cpu,
  Globe,
  ImagePlus,
  Layers,
  Leaf,
  Lightbulb,
  Moon,
  Presentation,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PptLanguage, PptSlide, PptThemeId, PptTransition } from '../types';
import { isRtlLanguage, splitBulletLead } from '../utils/pptEngine';

interface ThemeClassSet {
  bg: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  primaryText: string;
  primaryBg: string;
  primarySoftBg: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  titleBg: string;
  titleText: string;
  titleMuted: string;
  titleCorner: string;
  titleCard: string;
  tableHeaderBg: string;
  tableAltBg: string;
}

const THEME_CLASSES: Record<PptThemeId, ThemeClassSet> = {
  indigo_executive: {
    bg: 'bg-[#FFFFFF]',
    surface: 'bg-[#F4F6FB]',
    border: 'border-[#DDE2EE]',
    text: 'text-[#111827]',
    muted: 'text-[#4B5563]',
    primaryText: 'text-[#3730A3]',
    primaryBg: 'bg-[#3730A3]',
    primarySoftBg: 'bg-[#EEF2FF]',
    accentText: 'text-[#4F46E5]',
    accentBg: 'bg-[#4F46E5]',
    accentBorder: 'border-[#4F46E5]',
    titleBg: 'bg-[#1E1B4B]',
    titleText: 'text-[#FFFFFF]',
    titleMuted: 'text-[#C7D2FE]',
    titleCorner: 'bg-[#4F46E5]/20',
    titleCard: 'bg-white/8 border-white/15',
    tableHeaderBg: 'bg-[#3730A3]',
    tableAltBg: 'bg-[#F4F6FB]',
  },
  midnight_obsidian: {
    bg: 'bg-[#0E131F]',
    surface: 'bg-[#161D2E]',
    border: 'border-[#263147]',
    text: 'text-[#F8FAFC]',
    muted: 'text-[#94A3B8]',
    primaryText: 'text-[#38BDF8]',
    primaryBg: 'bg-[#38BDF8]',
    primarySoftBg: 'bg-[#0C2438]',
    accentText: 'text-[#818CF8]',
    accentBg: 'bg-[#818CF8]',
    accentBorder: 'border-[#38BDF8]',
    titleBg: 'bg-[#090D16]',
    titleText: 'text-[#F8FAFC]',
    titleMuted: 'text-[#CBD5E1]',
    titleCorner: 'bg-[#38BDF8]/12',
    titleCard: 'bg-white/6 border-white/12',
    tableHeaderBg: 'bg-[#1E293B]',
    tableAltBg: 'bg-[#161D2E]',
  },
  emerald_islamic: {
    bg: 'bg-[#FBFDFB]',
    surface: 'bg-[#EEF6F1]',
    border: 'border-[#D1E4D9]',
    text: 'text-[#0F241D]',
    muted: 'text-[#3F5E53]',
    primaryText: 'text-[#065F46]',
    primaryBg: 'bg-[#065F46]',
    primarySoftBg: 'bg-[#E1F2E8]',
    accentText: 'text-[#B45309]',
    accentBg: 'bg-[#B45309]',
    accentBorder: 'border-[#B45309]',
    titleBg: 'bg-[#064E3B]',
    titleText: 'text-[#FFFFFF]',
    titleMuted: 'text-[#D1FAE5]',
    titleCorner: 'bg-[#D97706]/18',
    titleCard: 'bg-white/8 border-white/15',
    tableHeaderBg: 'bg-[#065F46]',
    tableAltBg: 'bg-[#EEF6F1]',
  },
  editorial_ivory: {
    bg: 'bg-[#FAF9F6]',
    surface: 'bg-[#F1EFEA]',
    border: 'border-[#E2DFD7]',
    text: 'text-[#18181B]',
    muted: 'text-[#52525B]',
    primaryText: 'text-[#1F2937]',
    primaryBg: 'bg-[#1F2937]',
    primarySoftBg: 'bg-[#EAE6DE]',
    accentText: 'text-[#9A3412]',
    accentBg: 'bg-[#9A3412]',
    accentBorder: 'border-[#9A3412]',
    titleBg: 'bg-[#18181B]',
    titleText: 'text-[#FAF9F6]',
    titleMuted: 'text-[#D4D4D8]',
    titleCorner: 'bg-[#9A3412]/20',
    titleCard: 'bg-white/8 border-white/14',
    tableHeaderBg: 'bg-[#18181B]',
    tableAltBg: 'bg-[#F1EFEA]',
  },
  ocean_cobalt: {
    bg: 'bg-[#FFFFFF]',
    surface: 'bg-[#F0F7FF]',
    border: 'border-[#D4E6F5]',
    text: 'text-[#0F172A]',
    muted: 'text-[#475569]',
    primaryText: 'text-[#0369A1]',
    primaryBg: 'bg-[#0369A1]',
    primarySoftBg: 'bg-[#E0F2FE]',
    accentText: 'text-[#0284C7]',
    accentBg: 'bg-[#0284C7]',
    accentBorder: 'border-[#0284C7]',
    titleBg: 'bg-[#0C4A6E]',
    titleText: 'text-[#FFFFFF]',
    titleMuted: 'text-[#BAE6FD]',
    titleCorner: 'bg-[#38BDF8]/18',
    titleCard: 'bg-white/8 border-white/15',
    tableHeaderBg: 'bg-[#0369A1]',
    tableAltBg: 'bg-[#F0F7FF]',
  },
  terracotta_warm: {
    bg: 'bg-[#FFFDFB]',
    surface: 'bg-[#F9F1EA]',
    border: 'border-[#E9D9CC]',
    text: 'text-[#1C1917]',
    muted: 'text-[#57534E]',
    primaryText: 'text-[#9A3412]',
    primaryBg: 'bg-[#9A3412]',
    primarySoftBg: 'bg-[#FDECE2]',
    accentText: 'text-[#C2410C]',
    accentBg: 'bg-[#C2410C]',
    accentBorder: 'border-[#C2410C]',
    titleBg: 'bg-[#431407]',
    titleText: 'text-[#FFF7ED]',
    titleMuted: 'text-[#FED7AA]',
    titleCorner: 'bg-[#EA580C]/20',
    titleCard: 'bg-white/8 border-white/15',
    tableHeaderBg: 'bg-[#9A3412]',
    tableAltBg: 'bg-[#F9F1EA]',
  },
  slate_minimal: {
    bg: 'bg-[#FFFFFF]',
    surface: 'bg-[#F4F5F7]',
    border: 'border-[#DCE0E6]',
    text: 'text-[#0F172A]',
    muted: 'text-[#475569]',
    primaryText: 'text-[#0F172A]',
    primaryBg: 'bg-[#0F172A]',
    primarySoftBg: 'bg-[#E8EBEF]',
    accentText: 'text-[#334155]',
    accentBg: 'bg-[#334155]',
    accentBorder: 'border-[#0F172A]',
    titleBg: 'bg-[#0F172A]',
    titleText: 'text-[#FFFFFF]',
    titleMuted: 'text-[#CBD5E1]',
    titleCorner: 'bg-[#FFFFFF]/8',
    titleCard: 'bg-white/8 border-white/14',
    tableHeaderBg: 'bg-[#0F172A]',
    tableAltBg: 'bg-[#F4F5F7]',
  },
  royal_plum: {
    bg: 'bg-[#161118]',
    surface: 'bg-[#221A26]',
    border: 'border-[#382B3E]',
    text: 'text-[#FAF5F7]',
    muted: 'text-[#C4B5C9]',
    primaryText: 'text-[#FB7185]',
    primaryBg: 'bg-[#E11D48]',
    primarySoftBg: 'bg-[#341A29]',
    accentText: 'text-[#FBBF24]',
    accentBg: 'bg-[#F59E0B]',
    accentBorder: 'border-[#F59E0B]',
    titleBg: 'bg-[#2D0A1B]',
    titleText: 'text-[#FFF1F2]',
    titleMuted: 'text-[#FECDD3]',
    titleCorner: 'bg-[#F59E0B]/15',
    titleCard: 'bg-white/7 border-white/14',
    tableHeaderBg: 'bg-[#4C1D35]',
    tableAltBg: 'bg-[#221A26]',
  },
};

export const THEME_SWATCH_CLASSES: Record<PptThemeId, { cover: string; body: string; accent: string }> = {
  indigo_executive: { cover: 'bg-[#1E1B4B]', body: 'bg-[#FFFFFF]', accent: 'bg-[#4F46E5]' },
  midnight_obsidian: { cover: 'bg-[#090D16]', body: 'bg-[#161D2E]', accent: 'bg-[#38BDF8]' },
  emerald_islamic: { cover: 'bg-[#064E3B]', body: 'bg-[#FBFDFB]', accent: 'bg-[#B45309]' },
  editorial_ivory: { cover: 'bg-[#18181B]', body: 'bg-[#FAF9F6]', accent: 'bg-[#9A3412]' },
  ocean_cobalt: { cover: 'bg-[#0C4A6E]', body: 'bg-[#FFFFFF]', accent: 'bg-[#0284C7]' },
  terracotta_warm: { cover: 'bg-[#431407]', body: 'bg-[#FFFDFB]', accent: 'bg-[#C2410C]' },
  slate_minimal: { cover: 'bg-[#0F172A]', body: 'bg-[#FFFFFF]', accent: 'bg-[#334155]' },
  royal_plum: { cover: 'bg-[#2D0A1B]', body: 'bg-[#221A26]', accent: 'bg-[#F59E0B]' },
};

const WIDTH_BUCKETS = [
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-full',
];

function extractPercentWidthClass(value: string): string | null {
  const m = value.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num <= 0 || num > 100) return null;
  const idx = Math.max(0, Math.min(WIDTH_BUCKETS.length - 1, Math.round(num / 5) - 1));
  return WIDTH_BUCKETS[idx];
}

function statValueSizeClass(value: string): string {
  const len = value.trim().length;
  if (len <= 5) return 'text-[44px]';
  if (len <= 8) return 'text-[34px]';
  if (len <= 12) return 'text-[28px]';
  return 'text-[22px]';
}

function renderRichBullet(text: string, leadClass: string, restClass: string) {
  const { lead, rest } = splitBulletLead(text);
  if (!lead) {
    return <span className={restClass}>{text}</span>;
  }
  return (
    <span className={restClass}>
      <strong className={`font-semibold ${leadClass}`}>{lead}:</strong> {rest}
    </span>
  );
}

function renderVisualIcon(key?: string, className = 'h-16 w-16') {
  switch (key) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'trending':
      return <TrendingUp className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
    case 'lightbulb':
      return <Lightbulb className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'presentation':
    default:
      return <Presentation className={className} />;
  }
}

interface PptSlideCanvasProps {
  slide: PptSlide;
  slideIndex: number;
  totalSlides: number;
  themeId: PptThemeId;
  aspectRatio: '16:9' | '4:3';
  language: PptLanguage;
  author?: string;
  footerText?: string;
  showFooter?: boolean;
  showSlideNumbers?: boolean;
  transition?: PptTransition;
  animateKey?: string;
  onRequestImageUpload?: () => void;
  className?: string;
}

export function PptSlideCanvas({
  slide,
  slideIndex,
  totalSlides,
  themeId,
  aspectRatio,
  language,
  author,
  footerText,
  showFooter = true,
  showSlideNumbers = true,
  transition = 'none',
  animateKey,
  onRequestImageUpload,
  className = '',
}: PptSlideCanvasProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  const virtualW = 960;
  const virtualH = aspectRatio === '4:3' ? 720 : 540;
  const t = THEME_CLASSES[themeId] || THEME_CLASSES.indigo_executive;
  const rtl = isRtlLanguage(language);
  const fontScriptClass = rtl ? 'font-arabic' : '';
  const isDarkNodeText = themeId === 'midnight_obsidian' ? 'text-[#090D16]' : 'text-white';
  const isBookend = slide.layout === 'title' || slide.layout === 'conclusion';

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const applyScale = () => {
      const rect = outer.getBoundingClientRect();
      if (rect.width <= 0) return;
      const scale = rect.width / virtualW;
      inner.style.transform = `scale(${scale})`;
    };

    applyScale();
    const ro = new ResizeObserver(applyScale);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [virtualW, virtualH, animateKey]);

  const animClass =
    transition === 'fade'
      ? 'sz-ppt-anim-fade'
      : transition === 'slide'
        ? 'sz-ppt-anim-slide'
        : transition === 'zoom'
          ? 'sz-ppt-anim-zoom'
          : '';

  const coverTitleSize =
    slide.title.length > 52 ? 'text-[36px]' : slide.title.length > 34 ? 'text-[42px]' : 'text-[48px]';
  const contentTitleSize = slide.title.length > 62 ? 'text-[25px]' : slide.title.length > 44 ? 'text-[28px]' : 'text-[32px]';

  const statsCount = Math.min(4, Math.max(1, slide.stats?.length || 1));
  const statsGridClass =
    statsCount === 4
      ? 'grid-cols-4'
      : statsCount === 3
        ? 'grid-cols-3'
        : statsCount === 2
          ? 'grid-cols-2 max-w-[680px] mx-auto w-full'
          : 'grid-cols-1 max-w-md mx-auto w-full';

  const stepsCount = Math.min(5, Math.max(1, slide.steps?.length || 1));
  const stepsGridClass =
    stepsCount === 5
      ? 'grid-cols-5'
      : stepsCount === 4
        ? 'grid-cols-4'
        : stepsCount === 3
          ? 'grid-cols-3'
          : stepsCount === 2
            ? 'grid-cols-2'
            : 'grid-cols-1';

  const bulletList = (slide.bullets || []).filter(Boolean);
  const conclusionGridClass = bulletList.length >= 4 ? 'grid-cols-2 gap-4' : 'grid-cols-1 gap-3 max-w-[680px]';

  return (
    <div
      ref={outerRef}
      className={`relative w-full overflow-hidden select-none ${
        aspectRatio === '4:3' ? 'aspect-[4/3]' : 'aspect-video'
      } ${className}`}
    >
      <div
        ref={innerRef}
        key={animateKey}
        dir={rtl ? 'rtl' : 'ltr'}
        className={`absolute top-0 left-0 origin-top-left overflow-hidden ${
          aspectRatio === '4:3' ? 'h-[720px] w-[960px]' : 'h-[540px] w-[960px]'
        } ${isBookend ? t.titleBg : t.bg} ${fontScriptClass} ${animClass}`}
      >
        {slide.layout === 'title' ? (
          <div className="relative flex h-full w-full flex-col justify-between px-16 py-12">
            {/* Top accent hairline */}
            <div aria-hidden="true" className={`absolute top-0 right-0 left-0 h-1.5 ${t.accentBg}`} />

            {/* Architectural geometric right panel */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 bottom-0 w-[300px] ${
                rtl ? 'left-0' : 'right-0'
              } ${t.titleCorner}`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 flex h-[216px] w-[216px] -translate-y-1/2 items-center justify-center rounded-3xl border ${
                rtl ? 'left-11' : 'right-11'
              } ${t.titleCard}`}
            >
              <div className="absolute inset-4 rounded-2xl border border-white/10" />
              <div className={`relative z-10 flex flex-col items-center gap-3 ${t.titleText}`}>
                {renderVisualIcon(slide.visualIcon, 'h-20 w-20 opacity-95')}
                <span className={`font-mono text-[11px] font-semibold tracking-[0.18em] uppercase tabular-nums ${t.titleMuted}`}>
                  {String(totalSlides).padStart(2, '0')} Slides
                </span>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-3">
              <div className={`h-1.5 w-12 rounded-full ${t.accentBg}`} />
              {slide.kicker && (
                <p className={`font-mono text-[12px] font-semibold tracking-[0.12em] uppercase ${t.titleMuted}`}>
                  {slide.kicker}
                </p>
              )}
            </div>

            <div className="relative z-10 max-w-[565px] space-y-5">
              <h1
                className={`font-display ${coverTitleSize} leading-[1.09] font-bold tracking-tight text-balance ${t.titleText}`}
              >
                {slide.title}
              </h1>
              {slide.subtitle && (
                <p className={`max-w-[520px] text-[19px] leading-relaxed ${t.titleMuted}`}>
                  {slide.subtitle}
                </p>
              )}
            </div>

            <div className={`relative z-10 flex max-w-[565px] items-center justify-between border-t border-white/15 pt-4 text-[13px] ${t.titleMuted}`}>
              <span className="truncate font-medium">{author || footerText || ''}</span>
              {showSlideNumbers && (
                <span className="font-mono tabular-nums opacity-85">
                  01 / {String(totalSlides).padStart(2, '0')}
                </span>
              )}
            </div>
          </div>
        ) : slide.layout === 'conclusion' ? (
          <div className="relative flex h-full w-full flex-col justify-between px-16 py-12">
            <div aria-hidden="true" className={`absolute top-0 right-0 left-0 h-1.5 ${t.accentBg}`} />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -bottom-14 flex h-56 w-56 items-center justify-center rounded-full border border-white/10 ${
                rtl ? '-left-10' : '-right-10'
              } ${t.titleCorner}`}
            >
              {renderVisualIcon(slide.visualIcon || 'award', 'h-20 w-20 text-white/25')}
            </div>

            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className={`h-1 w-10 rounded-full ${t.accentBg}`} />
                <p className={`font-mono text-[12px] font-semibold tracking-[0.12em] uppercase ${t.titleMuted}`}>
                  {slide.kicker || 'Key Takeaways'}
                </p>
              </div>
              <h2 className={`font-display ${contentTitleSize} leading-[1.14] font-bold tracking-tight text-balance max-w-[760px] ${t.titleText}`}>
                {slide.title}
              </h2>
              {slide.subtitle && (
                <p className={`max-w-[680px] text-[17px] leading-relaxed ${t.titleMuted}`}>
                  {slide.subtitle}
                </p>
              )}
            </div>

            {bulletList.length > 0 && (
              <div className={`relative z-10 grid ${conclusionGridClass}`}>
                {bulletList.slice(0, 4).map((item, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-3.5 rounded-xl border px-5 py-4 ${t.titleCard}`}
                  >
                    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${t.accentBg} text-white`}>
                      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                    </span>
                    <div className="text-[16px] leading-snug">
                      {renderRichBullet(item, t.titleText, t.titleMuted)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className={`relative z-10 flex items-center justify-between border-t border-white/15 pt-3.5 text-[12px] ${t.titleMuted}`}>
              <span className="truncate font-medium">
                {[footerText, author].filter(Boolean).join(' · ')}
              </span>
              {showSlideNumbers && (
                <span className="font-mono tabular-nums opacity-85">
                  {String(slideIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full w-full flex-col">
            {/* Top accent strip */}
            <div className={`h-1.5 w-full shrink-0 ${t.primaryBg}`} />

            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-6 px-14 pt-7 pb-3">
              <div className="min-w-0 flex-1">
                {slide.kicker && (
                  <p className={`mb-1 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase ${t.primaryText}`}>
                    {slide.kicker}
                  </p>
                )}
                <h2
                  className={`font-display ${contentTitleSize} leading-[1.15] font-bold tracking-tight text-balance ${t.text}`}
                >
                  {slide.title}
                </h2>
                {slide.subtitle && slide.layout !== 'quote' && (
                  <p className={`mt-1.5 max-w-[780px] text-[15px] leading-snug ${t.muted}`}>
                    {slide.subtitle}
                  </p>
                )}
              </div>
              <span className={`mt-1 font-mono text-[13px] font-semibold tabular-nums opacity-45 shrink-0 ${t.muted}`}>
                {String(slideIndex + 1).padStart(2, '0')}
              </span>
            </div>

            {/* Body */}
            <div className="flex min-h-0 flex-1 flex-col justify-center px-14 pb-5">
              {slide.layout === 'bullets' && (
                <div className={`grid w-full ${bulletList.length === 4 ? 'grid-cols-2 gap-4' : 'grid-cols-1 gap-3 max-w-[820px]'}`}>
                  {bulletList.slice(0, 6).map((item, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-4 rounded-xl border px-5 ${
                        bulletList.length >= 5 ? 'py-3' : 'py-4'
                      } ${t.surface} ${t.border}`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[12px] font-bold tabular-nums ${t.primaryBg} ${isDarkNodeText}`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className={bulletList.length >= 5 ? 'text-[16px] leading-snug' : 'text-[18px] leading-[1.4]'}>
                        {renderRichBullet(item, t.text, t.muted)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(slide.layout === 'two_column' || slide.layout === 'comparison') && (
                <div className="relative grid h-full max-h-[340px] grid-cols-2 gap-6">
                  <div className={`flex flex-col overflow-hidden rounded-xl border ${t.surface} ${t.border}`}>
                    <div className={`h-1.5 w-full shrink-0 ${t.primaryBg}`} />
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className={`mb-4 font-display text-[20px] font-bold ${t.primaryText}`}>
                        {slide.leftTitle || (slide.layout === 'comparison' ? 'Option A' : 'Column 1')}
                      </h3>
                      <ul className="space-y-3">
                        {(slide.leftBullets || []).slice(0, 5).map((b, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <span className={`mt-2 h-2 w-2 shrink-0 rounded-sm ${t.primaryBg}`} />
                            <span className="text-[15.5px] leading-snug">
                              {renderRichBullet(b, t.text, t.muted)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {slide.layout === 'comparison' && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1/2 left-1/2 z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border font-mono text-[11px] font-bold uppercase ${t.bg} ${t.border} ${t.primaryText}`}
                    >
                      VS
                    </div>
                  )}
                  <div
                    className={`flex flex-col overflow-hidden rounded-xl border ${t.surface} ${
                      slide.layout === 'comparison' ? t.accentBorder : t.border
                    }`}
                  >
                    <div className={`h-1.5 w-full shrink-0 ${slide.layout === 'comparison' ? t.accentBg : t.primaryBg}`} />
                    <div className="flex flex-1 flex-col p-6">
                      <h3
                        className={`mb-4 font-display text-[20px] font-bold ${
                          slide.layout === 'comparison' ? t.accentText : t.primaryText
                        }`}
                      >
                        {slide.rightTitle || (slide.layout === 'comparison' ? 'Option B' : 'Column 2')}
                      </h3>
                      <ul className="space-y-3">
                        {(slide.rightBullets || []).slice(0, 5).map((b, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <span
                              className={`mt-2 h-2 w-2 shrink-0 rounded-sm ${
                                slide.layout === 'comparison' ? t.accentBg : t.primaryBg
                              }`}
                            />
                            <span className="text-[15.5px] leading-snug">
                              {renderRichBullet(b, t.text, t.muted)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {slide.layout === 'stats' && (
                <div className={`grid gap-5 ${statsGridClass}`}>
                  {(slide.stats || []).slice(0, 4).map((st, i) => {
                    const pctWidth = extractPercentWidthClass(st.value || '');
                    return (
                      <div
                        key={i}
                        className={`flex flex-col overflow-hidden rounded-xl border ${t.surface} ${t.border}`}
                      >
                        <div className={`h-1.5 w-full shrink-0 ${i % 2 === 0 ? t.primaryBg : t.accentBg}`} />
                        <div className="flex flex-1 flex-col items-center justify-center px-5 py-7 text-center">
                          <span
                            className={`font-display ${statValueSizeClass(st.value || '')} leading-none font-bold tabular-nums ${
                              i % 2 === 0 ? t.primaryText : t.accentText
                            }`}
                          >
                            {st.value}
                          </span>
                          {pctWidth && (
                            <div className={`mt-3.5 h-1.5 w-full max-w-[140px] overflow-hidden rounded-full ${t.primarySoftBg}`}>
                              <div className={`h-full rounded-full ${i % 2 === 0 ? t.primaryBg : t.accentBg} ${pctWidth}`} />
                            </div>
                          )}
                          <span className={`mt-4 text-[16px] font-semibold leading-snug ${t.text}`}>{st.label}</span>
                          {st.note && (
                            <span className={`mt-1.5 text-[13px] leading-snug ${t.muted}`}>{st.note}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {slide.layout === 'timeline' && (
                <div className="relative pt-2">
                  <div
                    aria-hidden="true"
                    className={`absolute top-8 right-12 left-12 h-0.5 ${t.primarySoftBg}`}
                  />
                  <div className={`relative grid gap-4 ${stepsGridClass}`}>
                    {(slide.steps || []).slice(0, 5).map((st, i) => (
                      <div key={i} className="flex flex-col items-center text-center">
                        <div
                          className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-4 font-mono text-sm font-bold tabular-nums ${t.primaryBg} ${isDarkNodeText} ${
                            themeId === 'midnight_obsidian' || themeId === 'royal_plum' ? 'border-[#0E131F]' : 'border-white'
                          }`}
                        >
                          {st.step || String(i + 1).padStart(2, '0')}
                        </div>
                        <div className={`mt-4 flex w-full flex-1 flex-col rounded-xl border p-4 ${t.surface} ${t.border}`}>
                          <h4 className={`font-display text-[16px] font-bold leading-snug ${t.text}`}>
                            {st.title}
                          </h4>
                          <p className={`mt-2 text-[13px] leading-relaxed ${t.muted}`}>
                            {st.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {slide.layout === 'table' && (
                <div className={`overflow-hidden rounded-xl border ${t.border}`}>
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className={`${t.tableHeaderBg} text-white`}>
                        {(slide.tableHeaders || []).map((h, hi) => (
                          <th
                            key={hi}
                            className={`px-5 py-3.5 text-[14px] font-semibold tracking-wide ${rtl ? 'text-right' : 'text-left'}`}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(slide.tableRows || []).slice(0, 6).map((row, ri) => (
                        <tr
                          key={ri}
                          className={`border-t ${t.border} ${ri % 2 === 1 ? t.tableAltBg : ''}`}
                        >
                          {(slide.tableHeaders || []).map((_, ci) => (
                            <td
                              key={ci}
                              className={`px-5 py-3 text-[14.5px] leading-snug tabular-nums ${
                                ci === 0 ? `font-semibold ${t.text}` : t.muted
                              } ${rtl ? 'text-right' : 'text-left'}`}
                            >
                              {row[ci] || ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {slide.layout === 'quote' && (
                <div className={`relative mx-auto flex w-full max-w-[780px] flex-col items-center justify-center overflow-hidden rounded-2xl border px-14 py-12 text-center ${t.surface} ${t.border}`}>
                  <div aria-hidden="true" className={`absolute top-0 right-0 left-0 h-1.5 ${t.accentBg}`} />
                  <span aria-hidden="true" className={`font-display text-[60px] leading-none font-bold opacity-35 ${t.primaryText}`}>
                    “
                  </span>
                  <blockquote className={`mt-1 font-display text-[28px] leading-[1.34] font-semibold text-balance ${t.text}`}>
                    {slide.quoteText || slide.title}
                  </blockquote>
                  <div aria-hidden="true" className={`mt-6 h-0.5 w-12 ${t.accentBg}`} />
                  {slide.quoteAuthor && (
                    <p className={`mt-3 text-[16px] font-semibold ${t.primaryText}`}>
                      {slide.quoteAuthor}
                    </p>
                  )}
                </div>
              )}

              {slide.layout === 'image_split' && (
                <div className="grid h-full max-h-[340px] grid-cols-12 items-stretch gap-7">
                  <div className="col-span-6 flex flex-col justify-center gap-3">
                    {bulletList.slice(0, 4).map((b, i) => (
                      <div key={i} className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${t.surface} ${t.border}`}>
                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-sm ${t.primaryBg}`} />
                        <span className="text-[16px] leading-snug">
                          {renderRichBullet(b, t.text, t.muted)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="col-span-6 flex flex-col">
                    {slide.imageDataUrl ? (
                      <div className={`relative flex-1 overflow-hidden rounded-xl border ${t.border} ${t.surface}`}>
                        <img
                          src={slide.imageDataUrl}
                          alt={slide.visualCaption || slide.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!onRequestImageUpload}
                        onClick={onRequestImageUpload}
                        className={`relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden rounded-xl p-8 text-center transition-opacity ${t.titleBg} ${
                          onRequestImageUpload ? 'cursor-pointer hover:opacity-95' : 'cursor-default'
                        }`}
                      >
                        <div aria-hidden="true" className={`pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full ${t.titleCorner}`} />
                        <div aria-hidden="true" className={`pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full border border-white/10`} />
                        <div className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-2xl border ${t.titleCard} ${t.titleText}`}>
                          {renderVisualIcon(slide.visualIcon, 'h-10 w-10')}
                        </div>
                        <p className={`relative z-10 max-w-[290px] font-display text-[16px] font-semibold leading-snug ${t.titleText}`}>
                          {slide.visualCaption || slide.title}
                        </p>
                        {onRequestImageUpload && (
                          <span className={`relative z-10 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold ${t.titleText}`}>
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>Add Photo</span>
                          </span>
                        )}
                      </button>
                    )}
                    {slide.imageDataUrl && slide.visualCaption && (
                      <p className={`mt-2 text-center text-[12px] ${t.muted}`}>{slide.visualCaption}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            {(showFooter || showSlideNumbers) && (
              <div className={`flex shrink-0 items-center justify-between border-t px-14 py-2.5 text-[11.5px] ${t.border} ${t.muted}`}>
                <span className="truncate max-w-[72%]">{showFooter ? footerText : ''}</span>
                {showSlideNumbers && (
                  <span className="font-mono tabular-nums">
                    {String(slideIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
