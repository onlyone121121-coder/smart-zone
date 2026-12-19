import type PptxGenJS from 'pptxgenjs';
import {
  PptDeck,
  PptLanguage,
  PptSlide,
  PptSlideLayout,
  PptStatItem,
  PptThemeId,
  PptTimelineStep,
  PptTone,
  PptTransition,
} from '../types';

export const PPT_STORAGE_KEY = 'smart-zone-ppt-decks-v1';
export const PPT_DECKS_UPDATED_EVENT = 'sz-ppt-decks-updated';
export const SAFE_RASTER_DATA_URL_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export interface PptTheme {
  id: PptThemeId;
  name: string;
  bg: string;
  surface: string;
  primary: string;
  accent: string;
  text: string;
  muted: string;
  border: string;
  titleBg: string;
  titleText: string;
  titleMuted: string;
  isDark: boolean;
  fontDisplay: string;
  fontBody: string;
}

export const PPT_THEMES: PptTheme[] = [
  {
    id: 'indigo_executive',
    name: 'Indigo Executive',
    bg: '#FFFFFF',
    surface: '#F4F6FB',
    primary: '#3730A3',
    accent: '#4F46E5',
    text: '#111827',
    muted: '#4B5563',
    border: '#DDE2EE',
    titleBg: '#1E1B4B',
    titleText: '#FFFFFF',
    titleMuted: '#C7D2FE',
    isDark: false,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'midnight_obsidian',
    name: 'Midnight Obsidian',
    bg: '#0E131F',
    surface: '#161D2E',
    primary: '#38BDF8',
    accent: '#818CF8',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: '#263147',
    titleBg: '#090D16',
    titleText: '#F8FAFC',
    titleMuted: '#CBD5E1',
    isDark: true,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'emerald_islamic',
    name: 'Emerald Heritage',
    bg: '#FBFDFB',
    surface: '#EEF6F1',
    primary: '#065F46',
    accent: '#B45309',
    text: '#0F241D',
    muted: '#3F5E53',
    border: '#D1E4D9',
    titleBg: '#064E3B',
    titleText: '#FFFFFF',
    titleMuted: '#D1FAE5',
    isDark: false,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'editorial_ivory',
    name: 'Editorial Ivory',
    bg: '#FAF9F6',
    surface: '#F1EFEA',
    primary: '#1F2937',
    accent: '#9A3412',
    text: '#18181B',
    muted: '#52525B',
    border: '#E2DFD7',
    titleBg: '#18181B',
    titleText: '#FAF9F6',
    titleMuted: '#D4D4D8',
    isDark: false,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'ocean_cobalt',
    name: 'Ocean Cobalt',
    bg: '#FFFFFF',
    surface: '#F0F7FF',
    primary: '#0369A1',
    accent: '#0284C7',
    text: '#0F172A',
    muted: '#475569',
    border: '#D4E6F5',
    titleBg: '#0C4A6E',
    titleText: '#FFFFFF',
    titleMuted: '#BAE6FD',
    isDark: false,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'terracotta_warm',
    name: 'Warm Sandstone',
    bg: '#FFFDFB',
    surface: '#F9F1EA',
    primary: '#9A3412',
    accent: '#C2410C',
    text: '#1C1917',
    muted: '#57534E',
    border: '#E9D9CC',
    titleBg: '#431407',
    titleText: '#FFF7ED',
    titleMuted: '#FED7AA',
    isDark: false,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'slate_minimal',
    name: 'Slate Minimal',
    bg: '#FFFFFF',
    surface: '#F4F5F7',
    primary: '#0F172A',
    accent: '#334155',
    text: '#0F172A',
    muted: '#475569',
    border: '#DCE0E6',
    titleBg: '#0F172A',
    titleText: '#FFFFFF',
    titleMuted: '#CBD5E1',
    isDark: false,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
  {
    id: 'royal_plum',
    name: 'Deep Burgundy',
    bg: '#161118',
    surface: '#221A26',
    primary: '#E11D48',
    accent: '#F59E0B',
    text: '#FAF5F7',
    muted: '#C4B5C9',
    border: '#382B3E',
    titleBg: '#2D0A1B',
    titleText: '#FFF1F2',
    titleMuted: '#FECDD3',
    isDark: true,
    fontDisplay: 'Bricolage Grotesque',
    fontBody: 'Plus Jakarta Sans',
  },
];

export function getPptTheme(id?: string): PptTheme {
  return PPT_THEMES.find((t) => t.id === id) || PPT_THEMES[0];
}

export const PPT_LAYOUT_OPTIONS: Array<{ id: PptSlideLayout; label: string }> = [
  { id: 'title', label: 'Cover Title' },
  { id: 'bullets', label: 'Key Points' },
  { id: 'two_column', label: 'Two Column' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'stats', label: 'Key Metrics' },
  { id: 'timeline', label: 'Roadmap / Steps' },
  { id: 'table', label: 'Data Table' },
  { id: 'image_split', label: 'Visual + Text' },
  { id: 'quote', label: 'Highlight Quote' },
  { id: 'conclusion', label: 'Summary / Thank You' },
];

export const PPT_LANGUAGE_OPTIONS: Array<{ id: PptLanguage; label: string }> = [
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'english', label: 'English' },
  { id: 'hindi', label: 'Hindi' },
  { id: 'urdu', label: 'Urdu' },
  { id: 'arabic', label: 'Arabic' },
];

export const PPT_TONE_OPTIONS: Array<{ id: PptTone; label: string }> = [
  { id: 'professional', label: 'Professional' },
  { id: 'academic', label: 'Academic / School' },
  { id: 'pitch', label: 'Startup Pitch' },
  { id: 'creative', label: 'Creative' },
  { id: 'islamic_formal', label: 'Islamic / Formal' },
  { id: 'simple_kids', label: 'Simple & Easy' },
];

export const PPT_TRANSITION_OPTIONS: Array<{ id: PptTransition; label: string }> = [
  { id: 'fade', label: 'Fade' },
  { id: 'slide', label: 'Slide' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'none', label: 'None' },
];

export const PPT_VISUAL_ICON_KEYS = [
  'presentation',
  'sparkles',
  'globe',
  'cpu',
  'book',
  'target',
  'trending',
  'shield',
  'users',
  'leaf',
  'lightbulb',
  'award',
  'moon',
  'layers',
] as const;

export const PPT_SAMPLE_PROMPTS: Array<{
  label: string;
  instruction: string;
  slideCount: number;
  language: PptLanguage;
  tone: PptTone;
  themeId: PptThemeId;
}> = [
  {
    label: 'AI in Education (8 slides)',
    instruction:
      'Artificial Intelligence in Education par 8 slides ki clean PPT banao. Ismein intro, benefits, classroom tools, real stats, traditional vs AI comparison, challenges, future roadmap aur conclusion + speaker notes shamil hon.',
    slideCount: 8,
    language: 'hinglish',
    tone: 'academic',
    themeId: 'indigo_executive',
  },
  {
    label: 'Startup Pitch Deck (10 slides)',
    instruction:
      'Create a 10-slide investor pitch deck in English for a solar-powered cold-storage startup helping Indian farmers reduce crop waste. Include problem, solution, market size stats, business model, competitor comparison table, traction timeline, team, and ask.',
    slideCount: 10,
    language: 'english',
    tone: 'pitch',
    themeId: 'midnight_obsidian',
  },
  {
    label: 'Ilm ki Ahmiyat (7 slides)',
    instruction:
      'Islam mein Ilm aur Akhlaq ki Ahmiyat par 7 slides ki adab aur hikmat bhari presentation banao. Quran aur Sunnat ki roshni mein roshan points, taleem ke adab, doosron ki khidmat, aur ek khubsurat aqwal-e-zareen quote slide rakho.',
    slideCount: 7,
    language: 'hinglish',
    tone: 'islamic_formal',
    themeId: 'emerald_islamic',
  },
  {
    label: 'Solar System (6 slides, Hindi)',
    instruction:
      'सौरमंडल (Solar System) पर कक्षा 8 के छात्रों के लिए सरल हिंदी में 6 स्लाइड की PPT बनाओ। सूर्य, प्रमुख ग्रहों की तालिका (table), पृथ्वी की विशेषताएं, रोचक तथ्य और निष्कर्ष शामिल करें।',
    slideCount: 6,
    language: 'hindi',
    tone: 'simple_kids',
    themeId: 'ocean_cobalt',
  },
];

export function isRtlLanguage(lang?: string): boolean {
  return lang === 'arabic' || lang === 'urdu';
}

export function createSlideId(): string {
  return `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultSlide(layout: PptSlideLayout, index = 1): PptSlide {
  const id = createSlideId();
  const base: PptSlide = {
    id,
    layout,
    kicker: `Section ${String(index).padStart(2, '0')}`,
    title: 'Nayi Slide Ka Title',
    subtitle: '',
    speakerNotes: '',
  };

  switch (layout) {
    case 'title':
      return {
        ...base,
        kicker: 'Presentation Deck',
        title: 'Aapki Presentation Ka Mukhya Title',
        subtitle: 'Yahan apna subtitle, maqsad ya brief overview likhein',
        speakerNotes: 'Audience ka khair-maqdam karein aur aaj ke topic ka chhota taaruf dein.',
      };
    case 'two_column':
      return {
        ...base,
        title: 'Do Mukhya Pehlu',
        leftTitle: 'Pehla Hisssa',
        leftBullets: ['Pehla zaroori point yahan likhein', 'Saaf aur chhota bayan rakhein', 'Asli misal ya faida shamil karein'],
        rightTitle: 'Doosra Hissa',
        rightBullets: ['Doosre pehlu ka ahem point', 'Key impact ya natija batayein', 'Agla practical qadam likhein'],
      };
    case 'comparison':
      return {
        ...base,
        title: 'Comparison: Purana vs Naya Tareeqa',
        leftTitle: 'Traditional Approach',
        leftBullets: ['Manual kaam mein zyada waqt lagta hai', 'Updates aur tracking mushkil hoti hai', 'Limited reach aur slow speed'],
        rightTitle: 'Modern Approach',
        rightBullets: ['Fast, smart aur organized workflow', 'Clear data aur real-time visibility', 'Kam waqt mein behtar quality'],
      };
    case 'stats':
      return {
        ...base,
        title: 'Key Numbers aur Highlights',
        stats: [
          { value: '3.2x', label: 'Speed Growth', note: 'Average output gain' },
          { value: '94%', label: 'Accuracy Rate', note: 'Verified benchmarks' },
          { value: '45%', label: 'Time Saved', note: 'Per weekly workflow' },
          { value: '24/7', label: 'Availability', note: 'Online & offline ready' },
        ],
      };
    case 'timeline':
      return {
        ...base,
        title: 'Action Plan aur Roadmap',
        steps: [
          { step: '01', title: 'Research', detail: 'Goals aur requirements ko samajhna' },
          { step: '02', title: 'Planning', detail: 'Structure, design aur timeline banana' },
          { step: '03', title: 'Execution', detail: 'Core kaam ko step-by-step poora karna' },
          { step: '04', title: 'Review', detail: 'Quality check aur final launch' },
        ],
      };
    case 'table':
      return {
        ...base,
        title: 'Structured Data Table',
        tableHeaders: ['Feature / Item', 'Details', 'Status'],
        tableRows: [
          ['Core Module', 'Primary capability overview', 'Ready'],
          ['Quality Check', 'Verified accuracy & design', 'Active'],
          ['Delivery', 'Final review & rollout', 'Planned'],
        ],
      };
    case 'quote':
      return {
        ...base,
        kicker: 'Key Takeaway',
        title: 'Yaad Rakhne Wali Baat',
        quoteText: 'Behtareen presentation wahi hoti hai jo mushkil baat ko bilkul aasaan aur yaadgaar bana de.',
        quoteAuthor: 'Presentation Insight',
      };
    case 'image_split':
      return {
        ...base,
        title: 'Visual Overview',
        visualIcon: 'lightbulb',
        visualCaption: 'Apni custom photo upload karein ya clean icon visual rakhein',
        bullets: [
          'Right side par apni pasand ki image ya diagram add kar sakte hain',
          'Har point ko 10–14 shabdon mein crisp aur readable rakhein',
          'Visual ke saath key takeaway clear hota hai',
        ],
      };
    case 'conclusion':
      return {
        ...base,
        kicker: 'Summary & Next Steps',
        title: 'Shukriya / Thank You',
        subtitle: 'Koi bhi sawal ho to zaroor puchein',
        bullets: [
          'Mukhya maqsad aur core takeaways par amal',
          'Agle qadam ke liye team ke saath coordination',
          'Feedback aur sawalon ka khair-maqdam',
        ],
      };
    case 'bullets':
    default:
      return {
        ...base,
        title: 'Mukhya Points',
        subtitle: 'Is slide ka chhota summary line',
        bullets: [
          'Pehla ahem point — seedha aur asardaar',
          'Doosra point — misal ya data ke saath',
          'Teesra point — audience ke liye faida',
          'Chautha point — mukhya natija ya takeaway',
        ],
      };
  }
}

export function createStarterDeck(): PptDeck {
  return {
    id: `deck-starter-${Date.now().toString(36)}`,
    title: 'Smart Presentation Studio',
    subtitle: 'Apne command aur instruction ke mutabiq mukammal PPT & Slideshow banayein',
    author: 'Smart Zone User',
    instruction: '',
    language: 'hinglish',
    audience: 'General Audience',
    tone: 'professional',
    themeId: 'indigo_executive',
    aspectRatio: '16:9',
    transition: 'fade',
    showSlideNumbers: true,
    showFooter: true,
    footerText: 'Smart Zone PPT Studio',
    updatedAt: new Date().toISOString(),
    slides: [
      {
        id: 'starter-1',
        layout: 'title',
        kicker: 'Interactive PPT & Slideshow',
        title: 'Instruction Dein, Poori PPT Taiyar',
        subtitle: 'Topic, slide count, language, points aur theme batayein — seedha present karein ya .PPTX download karein',
        speakerNotes: 'Yeh ek starter deck hai. Upar apna command likhkar "PPT Banao" dabayein.',
      },
      {
        id: 'starter-2',
        layout: 'two_column',
        kicker: '01 · Kaise Kaam Karta Hai',
        title: 'Online AI & Offline dono mein Ready',
        leftTitle: 'Command se Generate',
        leftBullets: [
          'Apne exact instructions aur slide count likhein',
          'Hinglish, Hindi, English, Urdu ya Arabic chunein',
          '10 alag-alag professional layouts auto-select hote hain',
          'Har slide ke liye ready speaker notes milte hain',
        ],
        rightTitle: 'Edit, Present & Export',
        rightBullets: [
          'Command dekar kisi bhi slide ko turant badlein',
          'Right panel se text, table, stats aur photo edit karein',
          'Full-screen slideshow auto-play aur voice notes ke saath',
          'Asli editable .PPTX aur Print PDF export karein',
        ],
        speakerNotes: 'Aap Chat se bhi seedha bol sakte hain jaise "Science par 8 slide ki PPT banao".',
      },
      {
        id: 'starter-3',
        layout: 'timeline',
        kicker: '02 · 4 Aasaan Steps',
        title: 'Sirf 1 Minute mein Presentation',
        steps: [
          { step: '01', title: 'Command Likhein', detail: 'Topic, slides aur khas instructions dein' },
          { step: '02', title: 'PPT Banao', detail: 'Structured deck aur speaker notes turant payein' },
          { step: '03', title: 'Customize', detail: 'Theme, layout, table ya photo polish karein' },
          { step: '04', title: 'Present / Export', detail: 'Slideshow chalayein ya .PPTX save karein' },
        ],
      },
      {
        id: 'starter-4',
        layout: 'conclusion',
        kicker: '03 · Shuru Karein',
        title: 'Ab Apni Pehli PPT Banayein',
        subtitle: 'Upar diye box mein apna topic aur instruction likhein',
        bullets: [
          'Example: "Climate Change par 8 slide ki PPT English mein banao"',
          'Example: "Startup pitch deck 10 slides dark theme mein"',
          'Offline mode mein bhi full deck creation aur .PPTX export chalta hai',
        ],
      },
    ],
  };
}

const VALID_LAYOUTS = new Set<PptSlideLayout>(PPT_LAYOUT_OPTIONS.map((o) => o.id));
const VALID_THEMES = new Set<PptThemeId>(PPT_THEMES.map((t) => t.id));
const VALID_LANGS = new Set<PptLanguage>(PPT_LANGUAGE_OPTIONS.map((l) => l.id));
const VALID_TONES = new Set<PptTone>(PPT_TONE_OPTIONS.map((t) => t.id));
const VALID_TRANSITIONS = new Set<PptTransition>(['none', 'fade', 'slide', 'zoom']);

function cleanStr(val: unknown, maxLen = 400): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanStrList(val: unknown, maxItems = 8, maxLen = 220): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanStr(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function sanitizePptSlide(raw: unknown, index: number, preservedImage?: string): PptSlide {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawLayout = cleanStr(obj.layout, 32) as PptSlideLayout;
  const layout: PptSlideLayout = VALID_LAYOUTS.has(rawLayout)
    ? rawLayout
    : index === 0
      ? 'title'
      : 'bullets';

  const id = cleanStr(obj.id, 64) || createSlideId();
  const title = cleanStr(obj.title, 180) || `Slide ${index + 1}`;
  const subtitle = cleanStr(obj.subtitle, 280);
  const kicker = cleanStr(obj.kicker, 80);
  const bullets = cleanStrList(obj.bullets, 7, 240);
  const leftTitle = cleanStr(obj.leftTitle, 100);
  const leftBullets = cleanStrList(obj.leftBullets, 6, 200);
  const rightTitle = cleanStr(obj.rightTitle, 100);
  const rightBullets = cleanStrList(obj.rightBullets, 6, 200);

  const stats: PptStatItem[] = Array.isArray(obj.stats)
    ? obj.stats
        .map((s) => {
          const so = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
          return {
            value: cleanStr(so.value, 28),
            label: cleanStr(so.label, 60),
            note: cleanStr(so.note, 90),
          };
        })
        .filter((s) => s.value || s.label)
        .slice(0, 4)
    : [];

  const steps: PptTimelineStep[] = Array.isArray(obj.steps)
    ? obj.steps
        .map((st, idx) => {
          const sto = (st && typeof st === 'object' ? st : {}) as Record<string, unknown>;
          return {
            step: cleanStr(sto.step, 12) || String(idx + 1).padStart(2, '0'),
            title: cleanStr(sto.title, 70),
            detail: cleanStr(sto.detail, 150),
          };
        })
        .filter((st) => st.title || st.detail)
        .slice(0, 5)
    : [];

  const tableHeaders = cleanStrList(obj.tableHeaders, 5, 60);
  const tableRows: string[][] = Array.isArray(obj.tableRows)
    ? obj.tableRows
        .map((r) => (Array.isArray(r) ? r.map((c) => cleanStr(c, 120)).slice(0, Math.max(2, tableHeaders.length || 5)) : []))
        .filter((r) => r.some(Boolean))
        .slice(0, 6)
    : [];

  const quoteText = cleanStr(obj.quoteText, 380);
  const quoteAuthor = cleanStr(obj.quoteAuthor, 100);
  const visualCaption = cleanStr(obj.visualCaption, 140);
  const visualIcon = cleanStr(obj.visualIcon, 32) || 'lightbulb';
  const speakerNotes = cleanStr(obj.speakerNotes, 1200);
  const safePreserved =
    typeof preservedImage === 'string' && SAFE_RASTER_DATA_URL_RE.test(preservedImage)
      ? preservedImage
      : undefined;
  const imageDataUrl =
    typeof obj.imageDataUrl === 'string' && SAFE_RASTER_DATA_URL_RE.test(obj.imageDataUrl)
      ? obj.imageDataUrl
      : safePreserved;

  const slide: PptSlide = {
    id,
    layout,
    kicker,
    title,
    subtitle,
    bullets,
    leftTitle,
    leftBullets,
    rightTitle,
    rightBullets,
    stats,
    steps,
    tableHeaders,
    tableRows,
    quoteText,
    quoteAuthor,
    visualCaption,
    visualIcon,
    imageDataUrl,
    speakerNotes,
  };

  // Ensure layout-required content has clean graceful fallbacks if AI returned sparse fields
  if ((layout === 'two_column' || layout === 'comparison') && leftBullets.length === 0 && rightBullets.length === 0 && bullets.length > 0) {
    const mid = Math.ceil(bullets.length / 2);
    slide.leftBullets = bullets.slice(0, mid);
    slide.rightBullets = bullets.slice(mid);
    if (!slide.leftTitle) slide.leftTitle = layout === 'comparison' ? 'Option A' : 'Key Aspect 1';
    if (!slide.rightTitle) slide.rightTitle = layout === 'comparison' ? 'Option B' : 'Key Aspect 2';
  }
  if (layout === 'stats' && stats.length === 0) {
    slide.layout = 'bullets';
    if (bullets.length === 0) slide.bullets = [subtitle || title];
  }
  if (layout === 'timeline' && steps.length === 0) {
    slide.layout = 'bullets';
    if (bullets.length === 0) slide.bullets = [subtitle || title];
  }
  if (layout === 'table' && (tableHeaders.length === 0 || tableRows.length === 0)) {
    slide.layout = 'bullets';
    if (bullets.length === 0) slide.bullets = [subtitle || title];
  }
  if (layout === 'quote' && !quoteText) {
    slide.quoteText = bullets[0] || subtitle || title;
  }

  return slide;
}

export function sanitizePptDeck(
  raw: unknown,
  fallback: Partial<PptDeck>,
  previousSlides?: PptSlide[]
): PptDeck {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const prevImgById = new Map<string, string>();
  (previousSlides || []).forEach((s) => {
    if (s.imageDataUrl) prevImgById.set(s.id, s.imageDataUrl);
  });

  const rawSlides = Array.isArray(obj.slides) ? obj.slides : [];
  const slides = rawSlides
    .slice(0, 24)
    .map((s, idx) => {
      const sid = s && typeof s === 'object' ? cleanStr((s as Record<string, unknown>).id, 64) : '';
      return sanitizePptSlide(s, idx, sid ? prevImgById.get(sid) : undefined);
    });

  const rawTheme = cleanStr(obj.themeId, 40) as PptThemeId;
  const rawLang = cleanStr(obj.language, 24) as PptLanguage;
  const rawTone = cleanStr(obj.tone, 32) as PptTone;
  const rawTransition = cleanStr(obj.transition, 16) as PptTransition;

  const title = cleanStr(obj.title, 160) || fallback.title || slides[0]?.title || 'Untitled Presentation';
  return {
    id: cleanStr(obj.id, 64) || fallback.id || `deck-${Date.now().toString(36)}`,
    title,
    subtitle: cleanStr(obj.subtitle, 240) || fallback.subtitle || slides[0]?.subtitle || '',
    author: cleanStr(obj.author, 80) || fallback.author || 'Presenter',
    instruction: fallback.instruction || cleanStr(obj.instruction, 2000),
    language: VALID_LANGS.has(rawLang) ? rawLang : fallback.language || 'hinglish',
    audience: cleanStr(obj.audience, 100) || fallback.audience || 'General Audience',
    tone: VALID_TONES.has(rawTone) ? rawTone : fallback.tone || 'professional',
    themeId: VALID_THEMES.has(rawTheme) ? rawTheme : fallback.themeId || 'indigo_executive',
    aspectRatio: obj.aspectRatio === '4:3' ? '4:3' : fallback.aspectRatio || '16:9',
    transition: VALID_TRANSITIONS.has(rawTransition) ? rawTransition : fallback.transition || 'fade',
    showSlideNumbers: typeof obj.showSlideNumbers === 'boolean' ? obj.showSlideNumbers : fallback.showSlideNumbers ?? true,
    showFooter: typeof obj.showFooter === 'boolean' ? obj.showFooter : fallback.showFooter ?? true,
    footerText: cleanStr(obj.footerText, 80) || fallback.footerText || title.slice(0, 42),
    slides: slides.length > 0 ? slides : createStarterDeck().slides,
    updatedAt: new Date().toISOString(),
  };
}

export function splitBulletLead(text: string): { lead: string; rest: string } {
  const trimmed = text.trim();
  const idx = trimmed.indexOf(':');
  if (idx < 2 || idx > 46) return { lead: '', rest: trimmed };
  // Avoid splitting URLs (http://) or clock times (10:30)
  if (trimmed.slice(idx, idx + 3) === '://') return { lead: '', rest: trimmed };
  if (/^\d+$/.test(trimmed.slice(0, idx)) && /^\d/.test(trimmed.slice(idx + 1))) {
    return { lead: '', rest: trimmed };
  }
  const lead = trimmed.slice(0, idx).replace(/^\*+|\*+$/g, '').trim();
  const rest = trimmed.slice(idx + 1).replace(/^\*+|\*+$/g, '').trim();
  if (!lead || !rest) return { lead: '', rest: trimmed };
  return { lead, rest };
}

export function detectIconFromText(text: string): string {
  const q = text.toLowerCase();
  if (/\b(space|solar|planet|moon|star|universe|galaxy|astronomy|chand|suraj|islamic|islam|ramadan|eid)\b/.test(q)) {
    return 'moon';
  }
  if (/\b(earth|world|global|climate|geography|duniya|prithvi|country|india|travel)\b/.test(q)) return 'globe';
  if (/\b(ai|artificial intelligence|tech|computer|coding|software|robot|cyber|data|machine learning|app)\b/.test(q)) {
    return 'cpu';
  }
  if (/\b(book|study|exam|history|school|college|education|padhai|science|literature|quran|alfiyyah|kitab)\b/.test(q)) {
    return 'book';
  }
  if (/\b(business|startup|pitch|growth|market|finance|money|sales|economy|revenue|vyapar)\b/.test(q)) {
    return 'trending';
  }
  if (/\b(health|medical|fitness|security|safety|vaccine|sehat|shield|protect)\b/.test(q)) return 'shield';
  if (/\b(nature|environment|plant|tree|solar energy|wind|renewable|green|eco|farming|kheti)\b/.test(q)) return 'leaf';
  if (/\b(team|people|leader|leadership|society|community|youth|family|hr)\b/.test(q)) return 'users';
  if (/\b(goal|target|strategy|roadmap|plan|mission|focus)\b/.test(q)) return 'target';
  if (/\b(idea|innovation|creative|design|future|startup)\b/.test(q)) return 'lightbulb';
  if (/\b(success|award|win|achievement|top|best|kamyabi|sport|cricket)\b/.test(q)) return 'award';
  return 'sparkles';
}

export function detectThemeFromText(text: string): PptThemeId | null {
  const q = text.toLowerCase();
  if (/\b(dark|black|night|obsidian|midnight|space|solar system|universe|galaxy|planet|ai|artificial intelligence|cyber|gaming|robot)\b/.test(q)) {
    return 'midnight_obsidian';
  }
  if (/\b(emerald|green|islamic|islam|masjid|quran|ramadan|eid|hara|sabz|nature|environment|eco|renewable|forest|health|biology|farming)\b/.test(q)) {
    return 'emerald_islamic';
  }
  if (/\b(ivory|editorial|classic|cream|paper|vintage|academic|history|book|literature|exam|alfiyyah|education|school|college|study)\b/.test(q)) {
    return 'editorial_ivory';
  }
  if (/\b(ocean|blue|sky|cobalt|water|neela|tech|technology|cloud|software|science|physics|chemistry)\b/.test(q)) {
    return 'ocean_cobalt';
  }
  if (/\b(warm|orange|terracotta|sand|autumn|brown|india|culture|heritage|food|festival|architecture|history of india)\b/.test(q)) {
    return 'terracotta_warm';
  }
  if (/\b(minimal|slate|white|clean|simple|grey|gray|monochrome)\b/.test(q)) return 'slate_minimal';
  if (/\b(burgundy|plum|wine|maroon|royal|red|luxury|music|art|fashion|pitch|startup|creative)\b/.test(q)) {
    return 'royal_plum';
  }
  if (/\b(indigo|corporate|executive|purple|business|finance|marketing|strategy)\b/.test(q)) {
    return 'indigo_executive';
  }
  return null;
}

export function extractRequestedSlideCount(text: string): number | undefined {
  const m = text.match(/\b(\d{1,2})\s*(?:slides?|slide\s*ki|slids?|pages?|page\s*ki|sheets?)\b/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(3, Math.min(20, Math.round(n)));
}

export function extractRequestedLanguage(text: string): PptLanguage | undefined {
  const q = text.toLowerCase();
  if (/[\u0600-\u06FF]/.test(text)) {
    return /\b(urdu|اردو|ہے|ہیں|کا|کی|کے)\b/.test(text) ? 'urdu' : 'arabic';
  }
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  if (/\b(in english|english mein|english me|angrezi)\b/.test(q)) return 'english';
  if (/\b(in hindi|hindi mein|hindi me|shuddh hindi)\b/.test(q)) return 'hindi';
  if (/\b(in urdu|urdu mein|urdu me)\b/.test(q)) return 'urdu';
  if (/\b(in arabic|arabic mein|arbi mein|arbi me)\b/.test(q)) return 'arabic';
  if (/\b(hinglish)\b/.test(q)) return 'hinglish';
  return undefined;
}

function cleanTopicLabel(instruction: string): string {
  const firstLine = instruction.split(/\n/)[0].trim();
  const stripped = firstLine
    .replace(/\b(\d{1,2}\s*(slides?|pages?|sheets?))\b/gi, '')
    .replace(/\b(create|make|generate|build|banao|bahane|banane|bhanana|bhana|bnana|karo|do|de|dena|please|plz|ek|a|an|the|ppt|pptx|powerpoint|slideshow|slides?\s*show|presentation|deck|ki|ka|ke|par|pe|on|about|for|mein|me|in|english|hindi|hinglish|urdu|arabic|mujhe|mere liye|clean|professional|simple|best|achi|achhi)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = stripped.length >= 3 ? stripped : firstLine.slice(0, 64);
  return base.slice(0, 72).replace(/^[,.:;\-–]+|[,.:;\-–]+$/g, '').trim() || 'Presentation Topic';
}

export function generateOfflinePptDeck(params: {
  instruction: string;
  slideCount?: number;
  language?: PptLanguage;
  audience?: string;
  tone?: PptTone;
  themeId?: PptThemeId;
  author?: string;
  sourceNotes?: string;
  includeSpeakerNotes?: boolean;
}): PptDeck {
  const instruction = params.instruction.trim() || 'Smart Presentation Topic';
  const count = Math.max(3, Math.min(20, params.slideCount || extractRequestedSlideCount(instruction) || 7));
  const language = params.language || extractRequestedLanguage(instruction) || 'hinglish';
  const themeId = params.themeId || detectThemeFromText(instruction) || 'indigo_executive';
  const tone = params.tone || 'professional';
  const author = params.author?.trim() || 'Presenter';
  const audience = params.audience?.trim() || 'General Audience';
  const topic = cleanTopicLabel(instruction);
  const titleCaseTopic = topic.charAt(0).toUpperCase() + topic.slice(1);
  const withNotes = params.includeSpeakerNotes ?? true;

  // Parse explicit user-supplied lines or numbered sections from instruction/sourceNotes
  const combinedNotes = `${instruction}\n${params.sourceNotes || ''}`;
  const rawLines = combinedNotes
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.):]|slide\s*\d+[:.-]?)\s*/i, '').trim())
    .filter((l) => l.length > 3);

  const customPoints = rawLines.slice(1);

  const isEn = language === 'english';
  const isHi = language === 'hindi';

  const slides: PptSlide[] = [];

  const topicIcon = detectIconFromText(`${instruction} ${topic}`);

  // Slide 1: Title Cover
  slides.push({
    id: createSlideId(),
    layout: 'title',
    kicker: isEn ? `Prepared for ${audience}` : isHi ? `${audience} के लिए प्रस्तुति` : `${audience} ke liye`,
    title: titleCaseTopic,
    subtitle: isEn
      ? `A clear, structured guide covering the essentials of ${titleCaseTopic}`
      : isHi
        ? `${titleCaseTopic} के प्रमुख पहलुओं की स्पष्ट और व्यवस्थित प्रस्तुति`
        : `${titleCaseTopic} ke ahem pehluon par saaf aur asardaar presentation`,
    visualIcon: topicIcon,
    speakerNotes: withNotes
      ? isEn
        ? `Welcome everyone. Today we will explore ${titleCaseTopic} and cover every key point clearly.`
        : `Hello sabhi ko! Aaj hum "${titleCaseTopic}" par step-by-step aur aasaan tareeqe se baat karenge.`
      : '',
  });

  const middleCount = Math.max(1, count - 2);
  const templates: PptSlideLayout[] = [
    'bullets',
    'two_column',
    'image_split',
    'comparison',
    'stats',
    'timeline',
    'table',
    'quote',
  ];

  const defaultSections = isEn
    ? [
        'Overview & Core Objectives',
        'Key Pillars & Architecture',
        'How It Works in Practice',
        'Traditional vs Modern Comparison',
        'Measurable Impact & Metrics',
        'Step-by-Step Roadmap',
        'Structured Breakdown',
        'Key Guiding Principle',
        'Challenges & Solutions',
        'Real-World Applications',
      ]
    : isHi
      ? [
          'परिचय और मुख्य उद्देश्य',
          'प्रमुख आधार और विशेषताएँ',
          'व्यावहारिक उपयोग और उदाहरण',
          'तुलना: पारंपरिक बनाम आधुनिक',
          'प्रमुख आँकड़े और प्रभाव',
          'चरण-दर-चरण कार्ययोजना',
          'विस्तृत तालिका (Table)',
          'याद रखने योग्य मुख्य विचार',
          'चुनौतियाँ और समाधान',
          'भविष्य की संभावनाएँ',
        ]
      : [
          'Introduction aur Mukhya Maqsad',
          'Ahem Pehlu aur Khas Baatein',
          'Practical Istemaal aur Visual View',
          'Comparison: Purana vs Naya',
          'Key Highlights aur Numbers',
          'Step-by-Step Roadmap',
          'Structured Summary Table',
          'Yaad Rakhne Wali Baat',
          'Challenges aur Aasaan Hal',
          'Aage ki Disha (Future Scope)',
        ];

  for (let i = 0; i < middleCount; i++) {
    const layout = templates[i % templates.length];
    const secNum = String(i + 1).padStart(2, '0');
    const customSlice = customPoints.slice(i * 3, i * 3 + 4);
    const secTitle = customSlice[0] && customSlice[0].length < 70 ? customSlice[0] : defaultSections[i % defaultSections.length];
    const kicker = `${secNum} · ${titleCaseTopic.slice(0, 28)}`;

    if (layout === 'two_column') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        leftTitle: isEn ? 'Core Strengths' : isHi ? 'प्रमुख लाभ' : 'Mukhya Faide',
        leftBullets:
          customSlice.length >= 2
            ? customSlice.slice(0, 2)
            : isEn
              ? [`Clear focus on ${titleCaseTopic}`, 'Easy to explain and communicate', 'Practical value for everyday goals']
              : isHi
                ? [`${titleCaseTopic} की स्पष्ट समझ`, 'सीखने और लागू करने में सरल', 'बेहतर परिणाम और समय की बचत']
                : [`${titleCaseTopic} par seedha aur saaf focus`, 'Samajhne aur samjhane mein aasaan', 'Rozmarra kaam mein asli faida'],
        rightTitle: isEn ? 'Key Considerations' : isHi ? 'ध्यान देने योग्य बातें' : 'Dhyan Dene Wali Baatein',
        rightBullets:
          customSlice.length >= 3
            ? customSlice.slice(2, 4)
            : isEn
              ? ['Keep examples concrete and relevant', 'Review key points with the audience', 'Update details from the right panel']
              : isHi
                ? ['सटीक उदाहरणों को शामिल करें', 'मुख्य बिंदुओं की नियमित समीक्षा करें', 'दाईं ओर से अपने आंकड़े जोड़ें']
                : ['Asli aur relatable misalein dein', 'Har point ko chhota aur crisp rakhein', 'Right panel se apne points edit karein'],
        speakerNotes: withNotes ? `Slide ${i + 2}: ${secTitle} ke dono pehluon ko compare karke explain karein.` : '',
      });
    } else if (layout === 'comparison') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        leftTitle: isEn ? 'Before / Conventional' : isHi ? 'पहले / पारंपरिक' : 'Pehle / Purana',
        leftBullets: isEn
          ? ['Slower manual coordination', 'Scattered information and notes', 'Limited flexibility for changes']
          : ['Zyada waqt aur manual mehnat', 'Jankari alag-alag jagah bikhri hui', 'Badlao karne mein dikkat'],
        rightTitle: isEn ? 'After / Improved' : isHi ? 'अब / आधुनिक' : 'Ab / Behtar Tareeqa',
        rightBullets: isEn
          ? ['Faster, streamlined execution', 'Clear single-view structure', 'Easy updates and consistent quality']
          : ['Tez aur organized kaam', 'Ek hi jagah saaf structure', 'Aasaan edit aur high quality result'],
        speakerNotes: withNotes ? `Audience ko dikhayein ki naye approach se kya farq padta hai.` : '',
      });
    } else if (layout === 'stats') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        stats: [
          { value: '4', label: isEn ? 'Core Pillars' : 'Mukhya Pehlu', note: isEn ? 'Foundation to impact' : 'Buniyad se natije tak' },
          { value: '80%', label: isEn ? 'Clarity Gain' : 'Behtar Samajh', note: isEn ? 'Illustrative visual recall' : 'Visual structure ka asar' },
          { value: '3×', label: isEn ? 'Faster Grasp' : 'Tez Seekhna', note: isEn ? 'Compared to dense text' : 'Lambe notes ke muqable' },
          { value: `${count}`, label: isEn ? 'Key Chapters' : 'Ahem Hisse', note: isEn ? 'Covered in this deck' : 'Is presentation mein' },
        ],
        speakerNotes: withNotes ? 'In mukhya highlights par zor dein aur zaroorat ho to apne exact figures update karein.' : '',
      });
    } else if (layout === 'timeline') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        steps: isEn
          ? [
              { step: '01', title: 'Discover', detail: `Understand core needs of ${titleCaseTopic}` },
              { step: '02', title: 'Design', detail: 'Outline structure and key priorities' },
              { step: '03', title: 'Implement', detail: 'Execute with clear milestones' },
              { step: '04', title: 'Evaluate', detail: 'Measure results and refine' },
            ]
          : [
              { step: '01', title: 'Samajhna', detail: `${titleCaseTopic} ki zaroorat aur goal` },
              { step: '02', title: 'Planning', detail: 'Sahi rooprekha aur points banana' },
              { step: '03', title: 'Amal', detail: 'Step-by-step kaam ko aage badhana' },
              { step: '04', title: 'Review', detail: 'Natije dekhna aur behtar banana' },
            ],
        speakerNotes: withNotes ? 'Har step par 20–30 second ruk kar practical example dein.' : '',
      });
    } else if (layout === 'table') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        tableHeaders: isEn ? ['Category', 'Key Detail', 'Priority'] : ['Hissa / Item', 'Mukhya Jankari', 'Ahmiyat'],
        tableRows: [
          [isEn ? 'Foundation' : 'Buniyad', isEn ? `Core concept of ${titleCaseTopic}` : `${titleCaseTopic} ka asli concept`, isEn ? 'High' : 'Zaroori'],
          [isEn ? 'Execution' : 'Tareeqa', isEn ? 'Practical steps & workflow' : 'Aasaan aur practical qadam', isEn ? 'High' : 'Zaroori'],
          [isEn ? 'Outcome' : 'Natija', isEn ? 'Clear measurable benefit' : 'Saaf aur asardaar faida', isEn ? 'Key' : 'Mukhya'],
        ],
      });
    } else if (layout === 'quote') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        quoteText:
          customSlice[0] && customSlice[0].length > 20
            ? customSlice[0]
            : isEn
              ? `Clarity around ${titleCaseTopic} turns complex ideas into confident everyday action.`
              : `${titleCaseTopic} ki sahi samajh mushkil kaam ko bhi aasaan aur kamyab bana deti hai.`,
        quoteAuthor: author,
      });
    } else if (layout === 'image_split') {
      slides.push({
        id: createSlideId(),
        layout,
        kicker,
        title: secTitle,
        visualIcon: topicIcon,
        visualCaption: isEn ? `Key Visual: ${titleCaseTopic}` : `Visual Highlight: ${titleCaseTopic}`,
        bullets:
          customSlice.length > 0
            ? customSlice
            : isEn
              ? [
                  `Core Focus: Clear visual context makes ${titleCaseTopic} easier to remember`,
                  'Practical Example: Pair real-world scenarios with concise supporting points',
                  'Immediate Value: Highlight one clear takeaway on every slide',
                  'Next Action: Turn insights into measurable everyday practice',
                ]
              : [
                  `Asli Focus: Visual context ke saath ${titleCaseTopic} jaldi yaad rehta hai`,
                  'Asli Misal: Har mukhya baat ko zindagi ki seedhi misal se jodein',
                  'Saaf Sandesh: Ek slide par sirf ek hi ahem idea par zor dein',
                  'Agla Qadam: Seekhe gaye points ko rozmarra kaam mein laagu karein',
                ],
      });
    } else {
      slides.push({
        id: createSlideId(),
        layout: 'bullets',
        kicker,
        title: secTitle,
        subtitle: isEn ? 'Core points from your brief' : 'Aapke command ke mukhya points',
        bullets:
          customSlice.length > 0
            ? customSlice
            : isEn
              ? [
                  `Definition and importance of ${titleCaseTopic}`,
                  `Why it matters directly for ${audience}`,
                  'Primary components organized in a clear sequence',
                  'Practical takeaway listeners can apply immediately',
                ]
              : [
                  `${titleCaseTopic} kya hai aur iski kya ahmiyat hai`,
                  `${audience} ke liye yeh topic kyun zaroori hai`,
                  'Sabse ahem points jo presentation mein cover honge',
                  'Offline template ko aap Online AI ya right panel se aur vistaar de sakte hain',
                ],
        speakerNotes: withNotes ? `Is slide par "${secTitle}" ke har bullet ko 1–2 line mein samjhayein.` : '',
      });
    }
  }

  // Final Slide: Conclusion
  slides.push({
    id: createSlideId(),
    layout: 'conclusion',
    kicker: isEn ? 'Closing Summary' : isHi ? 'निष्कर्ष' : 'Khulasa aur Shukriya',
    title: isEn ? 'Thank You' : isHi ? 'धन्यवाद' : 'Shukriya / Thank You',
    subtitle: isEn ? 'Questions, discussion & next steps' : isHi ? 'प्रश्न और चर्चा के लिए खुला' : 'Sawal-jawab aur agle qadam',
    bullets: isEn
      ? [
          `Key insights on ${titleCaseTopic} are now clear`,
          'Focus on the highest-impact next actions',
          'Thank you for your time and attention',
        ]
      : [
          `${titleCaseTopic} ke mukhya points ka review`,
          'Zaroori qadmon par turant amal shuru karein',
          'Aapke waqt aur tawajjuh ke liye bahut shukriya',
        ],
    speakerNotes: withNotes ? 'Audience ka shukriya ada karein aur sawalon ke liye invite karein.' : '',
  });

  return {
    id: `deck-${Date.now().toString(36)}`,
    title: titleCaseTopic,
    subtitle: slides[0].subtitle || '',
    author,
    instruction,
    language,
    audience,
    tone,
    themeId,
    aspectRatio: '16:9',
    transition: 'fade',
    showSlideNumbers: true,
    showFooter: true,
    footerText: titleCaseTopic.slice(0, 42),
    slides: slides.slice(0, count),
    updatedAt: new Date().toISOString(),
  };
}

export function applyOfflinePptEditCommand(
  deck: PptDeck,
  command: string,
  activeIndex: number
): { deck: PptDeck; activeIndex: number; summary: string } {
  const raw = command.trim();
  const q = raw.toLowerCase();
  const next: PptDeck = {
    ...deck,
    slides: deck.slides.map((s) => ({ ...s })),
    updatedAt: new Date().toISOString(),
  };
  let nextIdx = Math.max(0, Math.min(activeIndex, next.slides.length - 1));
  const changes: string[] = [];

  // Theme changes
  const matchedTheme = detectThemeFromText(q);
  if (matchedTheme && /\b(theme|color|colour|rang|look|style|background|dark|light|karo|kardo|badlo)\b/.test(q)) {
    next.themeId = matchedTheme;
    changes.push(`Theme "${getPptTheme(matchedTheme).name}" kar diya`);
  }

  // Aspect ratio
  if (/\b4\s*:\s*3\b/.test(q)) {
    next.aspectRatio = '4:3';
    changes.push('Aspect ratio 4:3 set kiya');
  } else if (/\b16\s*:\s*9\b/.test(q)) {
    next.aspectRatio = '16:9';
    changes.push('Aspect ratio 16:9 set kiya');
  }

  // Transitions
  if (/\b(transition|animation)\b/.test(q)) {
    if (/\bzoom\b/.test(q)) {
      next.transition = 'zoom';
      changes.push('Transition Zoom kiya');
    } else if (/\bfade\b/.test(q)) {
      next.transition = 'fade';
      changes.push('Transition Fade kiya');
    } else if (/\b(none|off|band|hatao)\b/.test(q)) {
      next.transition = 'none';
      changes.push('Transition band kiya');
    } else if (/\bslide\b/.test(q)) {
      next.transition = 'slide';
      changes.push('Transition Slide kiya');
    }
  }

  // Slide numbers / footer toggles
  if (/\b(slide number|number)\b/.test(q) && /\b(hide|off|band|hatao|remove)\b/.test(q)) {
    next.showSlideNumbers = false;
    changes.push('Slide numbers chhupa diye');
  } else if (/\b(slide number|number)\b/.test(q) && /\b(show|on|dikhao|chalu)\b/.test(q)) {
    next.showSlideNumbers = true;
    changes.push('Slide numbers on kar diye');
  }

  if (/\bfooter\b/.test(q) && /\b(hide|off|band|hatao|remove)\b/.test(q)) {
    next.showFooter = false;
    changes.push('Footer band kiya');
  } else if (/\bfooter\b/.test(q) && /\b(show|on|dikhao|chalu)\b/.test(q)) {
    next.showFooter = true;
    changes.push('Footer on kiya');
  }

  // Layout change for active slide
  if (/\b(layout|style|format|badlo|convert)\b/.test(q)) {
    const cur = next.slides[nextIdx];
    const layoutMap: Array<[RegExp, PptSlideLayout]> = [
      [/\b(two column|2 column|do column)\b/, 'two_column'],
      [/\b(comparison|compare|vs)\b/, 'comparison'],
      [/\b(stat|stats|metric|number)\b/, 'stats'],
      [/\b(timeline|roadmap|steps)\b/, 'timeline'],
      [/\b(table|chart|talika)\b/, 'table'],
      [/\b(quote|aqwal|thought)\b/, 'quote'],
      [/\b(image|photo|picture|visual)\b/, 'image_split'],
      [/\b(conclusion|thank|summary|end)\b/, 'conclusion'],
      [/\b(cover|title slide)\b/, 'title'],
      [/\b(bullet|points|list)\b/, 'bullets'],
    ];
    for (const [re, targetLayout] of layoutMap) {
      if (re.test(q)) {
        const fresh = createDefaultSlide(targetLayout, nextIdx + 1);
        next.slides[nextIdx] = {
          ...fresh,
          id: cur.id,
          title: cur.title || fresh.title,
          subtitle: cur.subtitle || fresh.subtitle,
          kicker: cur.kicker || fresh.kicker,
          bullets: cur.bullets?.length ? cur.bullets : fresh.bullets,
          speakerNotes: cur.speakerNotes,
          imageDataUrl: cur.imageDataUrl,
        };
        changes.push(`Slide ${nextIdx + 1} ka layout "${targetLayout}" kiya`);
        break;
      }
    }
  }

  // Delete active slide
  if (/\b(delete|remove|hatao|hata do)\b/.test(q) && /\bslide\b/.test(q) && next.slides.length > 1) {
    next.slides.splice(nextIdx, 1);
    nextIdx = Math.max(0, Math.min(nextIdx, next.slides.length - 1));
    changes.push(`Slide delete kar di (ab ${next.slides.length} slides hain)`);
  } else if (/\b(add|new|nayi|naya|jodo|insert)\b/.test(q) && /\bslide\b/.test(q)) {
    let targetLayout: PptSlideLayout = 'bullets';
    if (/\btable\b/.test(q)) targetLayout = 'table';
    else if (/\b(timeline|roadmap|steps)\b/.test(q)) targetLayout = 'timeline';
    else if (/\b(stat|metric|number)\b/.test(q)) targetLayout = 'stats';
    else if (/\b(comparison|compare|vs)\b/.test(q)) targetLayout = 'comparison';
    else if (/\bquote\b/.test(q)) targetLayout = 'quote';
    else if (/\b(two column|2 column)\b/.test(q)) targetLayout = 'two_column';
    else if (/\b(image|photo|visual)\b/.test(q)) targetLayout = 'image_split';

    const newSlide = createDefaultSlide(targetLayout, next.slides.length + 1);
    const titleHint = raw
      .replace(/\b(ek|a|new|nayi|naya|add|jodo|insert|slide|karo|kardo|par|on|about|titled|title|ke|liye|table|timeline|quote|stats|comparison|please)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (titleHint.length >= 2) {
      newSlide.title = titleHint.charAt(0).toUpperCase() + titleHint.slice(1, 90);
    }
    const insertAt = nextIdx + 1;
    next.slides.splice(insertAt, 0, newSlide);
    nextIdx = insertAt;
    changes.push(`Nayi slide "${newSlide.title}" (position ${insertAt + 1}) add ki`);
  }

  // Rename active slide title
  const titleMatch = raw.match(/(?:title|heading)\s*(?:badlo|change|karo|set|rakho|to|:)?\s*["']?([^"'\n]{3,90})["']?$/i);
  if (titleMatch && !/\badd\b.*\bslide\b/i.test(raw)) {
    const newTitle = titleMatch[1].trim();
    if (newTitle && !/^(badlo|change|karo)$/i.test(newTitle)) {
      next.slides[nextIdx].title = newTitle;
      if (nextIdx === 0) next.title = newTitle;
      changes.push(`Slide ${nextIdx + 1} ka title "${newTitle}" set kiya`);
    }
  }

  // Add bullet point directly
  const bulletMatch = raw.match(/(?:point|bullet)\s*(?:add|jodo|likho|daalo)?\s*(?:karo|kardo)?[:\-]?\s*(.+)$/i);
  if (bulletMatch && bulletMatch[1].trim().length > 2) {
    const cur = next.slides[nextIdx];
    const cleanPoint = bulletMatch[1].replace(/\b(karo|kardo|jodo|add)\s*$/i, '').trim();
    if (cleanPoint) {
      cur.bullets = [...(cur.bullets || []), cleanPoint];
      changes.push(`Slide ${nextIdx + 1} mein naya point add kiya`);
    }
  }

  if (changes.length === 0) {
    // Graceful fallback note in offline mode
    const cur = next.slides[nextIdx];
    cur.speakerNotes = cur.speakerNotes ? `${cur.speakerNotes}\nNote: ${raw}` : raw;
    changes.push(
      'Offline mode mein deep AI rewrite band hai — aapka instruction active slide ke Speaker Notes mein save kar diya hai (theme, layout, add/delete slide, title, 16:9/4:3 aur bullets offline turant kaam karte hain).'
    );
  }

  return { deck: next, activeIndex: nextIdx, summary: changes.join(' · ') };
}

function hex(color: string): string {
  return color.replace('#', '').toUpperCase();
}

function getSafePptFileName(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097F\u0600-\u06FF]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'smart-zone-presentation'
  );
}

async function createPptxInstance(deck: PptDeck): Promise<PptxGenJS> {
  const mod = await import('pptxgenjs');
  const PptxCtor = (mod.default || mod) as unknown as new () => PptxGenJS;
  const pptx = new PptxCtor();

  const theme = getPptTheme(deck.themeId);
  const rtl = isRtlLanguage(deck.language);
  const alignMain: 'left' | 'right' = rtl ? 'right' : 'left';
  const isWide = deck.aspectRatio === '16:9';
  const W = 10;
  const H = isWide ? 5.625 : 7.5;
  const scaleY = H / 5.625;

  pptx.layout = isWide ? 'LAYOUT_16x9' : 'LAYOUT_4x3';
  pptx.title = deck.title;
  pptx.subject = deck.subtitle || deck.title;
  pptx.author = deck.author || 'Smart Zone';
  pptx.rtlMode = rtl;

  const fontFace = 'Calibri';

  deck.slides.forEach((s, idx) => {
    const slide = pptx.addSlide();
    const isCover = s.layout === 'title';
    const isEnd = s.layout === 'conclusion';
    const isBookend = isCover || isEnd;
    const bgHex = hex(isBookend ? theme.titleBg : theme.bg);
    const textHex = hex(isBookend ? theme.titleText : theme.text);
    const mutedHex = hex(isBookend ? theme.titleMuted : theme.muted);
    const primaryHex = hex(isBookend ? theme.accent : theme.primary);
    const surfaceHex = hex(theme.surface);
    const borderHex = hex(theme.border);

    const buildRichBullets = (
      items: string[],
      opts: { bulletColor: string; leadColor: string; bodyColor: string; fontSize: number; spaceAfter: number }
    ): PptxGenJS.TextProps[] => {
      const runs: PptxGenJS.TextProps[] = [];
      items.filter(Boolean).forEach((raw) => {
        const { lead, rest } = splitBulletLead(raw);
        if (lead) {
          runs.push({
            text: `${lead}: `,
            options: {
              bullet: { code: '25AA', indent: 14 },
              bold: true,
              fontFace,
              fontSize: opts.fontSize,
              color: opts.leadColor,
              align: alignMain,
            },
          });
          runs.push({
            text: rest,
            options: {
              breakLine: true,
              paraSpaceAfter: opts.spaceAfter,
              fontFace,
              fontSize: opts.fontSize,
              color: opts.bodyColor,
              align: alignMain,
            },
          });
        } else {
          runs.push({
            text: raw,
            options: {
              bullet: { code: '25AA', indent: 14 },
              breakLine: true,
              paraSpaceAfter: opts.spaceAfter,
              fontFace,
              fontSize: opts.fontSize,
              color: opts.leadColor,
              align: alignMain,
            },
          });
        }
      });
      return runs;
    };

    slide.background = { color: bgHex };

    if (s.speakerNotes?.trim()) {
      slide.addNotes(s.speakerNotes.trim());
    }

    if (isCover) {
      // Subtle geometric corner accents matching preview
      slide.addShape(pptx.ShapeType.rect, {
        x: rtl ? 0 : W - 2.6,
        y: 0,
        w: 2.6,
        h: H,
        fill: { color: hex(theme.accent), transparency: 82 },
        line: { type: 'none' },
      });
      slide.addShape(pptx.ShapeType.rect, {
        x: rtl ? W - 1.55 : 0.75,
        y: 1.25 * scaleY,
        w: 0.8,
        h: 0.08,
        fill: { color: hex(theme.accent) },
        line: { type: 'none' },
      });
      if (s.kicker) {
        slide.addText(s.kicker, {
          x: 0.75,
          y: 1.48 * scaleY,
          w: 7.4,
          h: 0.38,
          fontFace,
          fontSize: 13,
          bold: true,
          color: hex(theme.titleMuted),
          align: alignMain,
        });
      }
      slide.addText(s.title, {
        x: 0.75,
        y: 1.95 * scaleY,
        w: 7.5,
        h: 1.55 * scaleY,
        fontFace,
        fontSize: 34,
        bold: true,
        color: textHex,
        align: alignMain,
        valign: 'top',
        breakLine: true,
      });
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.75,
          y: 3.55 * scaleY,
          w: 7.1,
          h: 0.9 * scaleY,
          fontFace,
          fontSize: 16,
          color: mutedHex,
          align: alignMain,
          valign: 'top',
        });
      }
      if (deck.author) {
        slide.addText(deck.author, {
          x: 0.75,
          y: H - 0.65,
          w: 6,
          h: 0.35,
          fontFace,
          fontSize: 12,
          color: mutedHex,
          align: alignMain,
        });
      }
      return;
    }

    // Standard top hairline accent strip
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: W,
      h: 0.08,
      fill: { color: primaryHex },
      line: { type: 'none' },
    });

    // Slide header
    if (s.kicker) {
      slide.addText(s.kicker, {
        x: 0.65,
        y: 0.34,
        w: 8.7,
        h: 0.28,
        fontFace,
        fontSize: 11,
        bold: true,
        color: primaryHex,
        align: alignMain,
      });
    }

    slide.addText(s.title, {
      x: 0.65,
      y: s.kicker ? 0.62 : 0.42,
      w: 8.7,
      h: 0.62,
      fontFace,
      fontSize: 25,
      bold: true,
      color: textHex,
      align: alignMain,
      valign: 'middle',
    });

    const contentTop = 1.42;
    const contentH = H - contentTop - 0.58;

    if (s.layout === 'bullets' || isEnd) {
      let yStart = contentTop;
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.65,
          y: yStart - 0.1,
          w: 8.7,
          h: 0.42,
          fontFace,
          fontSize: 14,
          color: mutedHex,
          align: alignMain,
        });
        yStart += 0.42;
      }
      const items = (s.bullets || []).filter(Boolean);
      if (items.length > 0) {
        slide.addText(
          buildRichBullets(items, {
            bulletColor: primaryHex,
            leadColor: textHex,
            bodyColor: isEnd ? mutedHex : textHex,
            fontSize: items.length >= 5 ? 14.5 : 16,
            spaceAfter: 12,
          }),
          {
            x: 0.72,
            y: yStart,
            w: 8.55,
            h: H - yStart - 0.62,
            valign: 'top',
          }
        );
      }
    } else if (s.layout === 'two_column' || s.layout === 'comparison') {
      const colW = 4.18;
      const gap = 0.34;
      const leftX = 0.65;
      const rightX = leftX + colW + gap;
      const cols = [
        { x: leftX, heading: s.leftTitle || 'Column 1', bullets: s.leftBullets || [], accent: primaryHex },
        {
          x: rightX,
          heading: s.rightTitle || 'Column 2',
          bullets: s.rightBullets || [],
          accent: hex(s.layout === 'comparison' ? theme.accent : theme.primary),
        },
      ];
      cols.forEach((col) => {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: col.x,
          y: contentTop,
          w: colW,
          h: contentH,
          fill: { color: surfaceHex },
          line: { color: borderHex, width: 1 },
          rectRadius: 0.08,
        });
        slide.addShape(pptx.ShapeType.rect, {
          x: col.x,
          y: contentTop,
          w: colW,
          h: 0.08,
          fill: { color: col.accent },
          line: { type: 'none' },
        });
        slide.addText(col.heading, {
          x: col.x + 0.24,
          y: contentTop + 0.24,
          w: colW - 0.48,
          h: 0.42,
          fontFace,
          fontSize: 16,
          bold: true,
          color: col.accent,
          align: alignMain,
        });
        if (col.bullets.length > 0) {
          slide.addText(
            buildRichBullets(col.bullets, {
              bulletColor: col.accent,
              leadColor: textHex,
              bodyColor: textHex,
              fontSize: 13.5,
              spaceAfter: 9,
            }),
            {
              x: col.x + 0.24,
              y: contentTop + 0.74,
              w: colW - 0.48,
              h: contentH - 0.88,
              valign: 'top',
            }
          );
        }
      });
    } else if (s.layout === 'stats') {
      const stats = (s.stats || []).slice(0, 4);
      const count = Math.max(1, stats.length);
      const gap = 0.26;
      const cardW = (8.7 - gap * (count - 1)) / count;
      const cardH = Math.min(2.6, contentH - 0.3);
      const cardY = contentTop + (contentH - cardH) / 2;
      stats.forEach((st, si) => {
        const cx = 0.65 + si * (cardW + gap);
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: cardY,
          w: cardW,
          h: cardH,
          fill: { color: surfaceHex },
          line: { color: borderHex, width: 1 },
          rectRadius: 0.08,
        });
        slide.addText(st.value || '—', {
          x: cx + 0.16,
          y: cardY + 0.4,
          w: cardW - 0.32,
          h: 0.72,
          fontFace,
          fontSize: 28,
          bold: true,
          color: primaryHex,
          align: 'center',
        });
        slide.addText(st.label || '', {
          x: cx + 0.16,
          y: cardY + 1.18,
          w: cardW - 0.32,
          h: 0.5,
          fontFace,
          fontSize: 13,
          bold: true,
          color: textHex,
          align: 'center',
        });
        if (st.note) {
          slide.addText(st.note, {
            x: cx + 0.16,
            y: cardY + 1.72,
            w: cardW - 0.32,
            h: 0.48,
            fontFace,
            fontSize: 11,
            color: mutedHex,
            align: 'center',
          });
        }
      });
    } else if (s.layout === 'timeline') {
      const steps = (s.steps || []).slice(0, 5);
      const count = Math.max(1, steps.length);
      const gap = 0.22;
      const colW = (8.7 - gap * (count - 1)) / count;
      const lineY = contentTop + 0.55;
      slide.addShape(pptx.ShapeType.line, {
        x: 0.65 + colW / 2,
        y: lineY,
        w: 8.7 - colW,
        h: 0,
        line: { color: borderHex, width: 2 },
      });
      steps.forEach((st, si) => {
        const cx = 0.65 + si * (colW + gap);
        slide.addShape(pptx.ShapeType.ellipse, {
          x: cx + colW / 2 - 0.24,
          y: lineY - 0.24,
          w: 0.48,
          h: 0.48,
          fill: { color: primaryHex },
          line: { type: 'none' },
        });
        slide.addText(st.step || String(si + 1).padStart(2, '0'), {
          x: cx + colW / 2 - 0.24,
          y: lineY - 0.24,
          w: 0.48,
          h: 0.48,
          fontFace,
          fontSize: 11,
          bold: true,
          color: 'FFFFFF',
          align: 'center',
          valign: 'middle',
        });
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: lineY + 0.42,
          w: colW,
          h: Math.min(2.3, contentH - 1.05),
          fill: { color: surfaceHex },
          line: { color: borderHex, width: 1 },
          rectRadius: 0.08,
        });
        slide.addText(st.title || '', {
          x: cx + 0.14,
          y: lineY + 0.58,
          w: colW - 0.28,
          h: 0.44,
          fontFace,
          fontSize: 13,
          bold: true,
          color: textHex,
          align: 'center',
        });
        slide.addText(st.detail || '', {
          x: cx + 0.14,
          y: lineY + 1.04,
          w: colW - 0.28,
          h: 1.3,
          fontFace,
          fontSize: 11,
          color: mutedHex,
          align: 'center',
          valign: 'top',
        });
      });
    } else if (s.layout === 'table') {
      const headers = s.tableHeaders || [];
      const rows = s.tableRows || [];
      if (headers.length > 0 && rows.length > 0) {
        const tableData: PptxGenJS.TableRow[] = [
          headers.map((h) => ({
            text: h,
            options: {
              bold: true,
              fontFace,
              fontSize: 13,
              color: 'FFFFFF',
              fill: { color: primaryHex },
              align: alignMain,
              valign: 'middle' as const,
            },
          })),
          ...rows.map((r, ri) =>
            headers.map((_, ci) => ({
              text: r[ci] || '',
              options: {
                fontFace,
                fontSize: 12,
                color: textHex,
                fill: { color: ri % 2 === 0 ? bgHex : surfaceHex },
                align: alignMain,
                valign: 'middle' as const,
              },
            }))
          ),
        ];
        slide.addTable(tableData, {
          x: 0.65,
          y: contentTop + 0.1,
          w: 8.7,
          rowH: Math.min(0.55, (contentH - 0.2) / tableData.length),
          border: { pt: 1, color: borderHex },
          margin: [0.06, 0.1, 0.06, 0.1],
        });
      }
    } else if (s.layout === 'quote') {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 1.0,
        y: contentTop + 0.25,
        w: 8.0,
        h: contentH - 0.5,
        fill: { color: surfaceHex },
        line: { color: borderHex, width: 1 },
        rectRadius: 0.1,
      });
      slide.addText(`“${s.quoteText || s.title}”`, {
        x: 1.45,
        y: contentTop + 0.65,
        w: 7.1,
        h: contentH - 1.55,
        fontFace,
        fontSize: 22,
        italic: true,
        color: textHex,
        align: 'center',
        valign: 'middle',
      });
      if (s.quoteAuthor) {
        slide.addText(`— ${s.quoteAuthor}`, {
          x: 1.45,
          y: contentTop + contentH - 0.85,
          w: 7.1,
          h: 0.4,
          fontFace,
          fontSize: 13,
          bold: true,
          color: primaryHex,
          align: 'center',
        });
      }
    } else if (s.layout === 'image_split') {
      const textX = rtl ? 5.15 : 0.65;
      const imgX = rtl ? 0.65 : 5.35;
      const items = (s.bullets || []).filter(Boolean);
      if (items.length > 0) {
        slide.addText(
          items.map((b) => ({
            text: b,
            options: {
              bullet: { code: '2022', color: primaryHex },
              paraSpaceAfter: 12,
              fontFace,
              fontSize: 15,
              color: textHex,
              align: alignMain,
            },
          })),
          {
            x: textX,
            y: contentTop + 0.1,
            w: 4.3,
            h: contentH - 0.2,
            valign: 'top',
          }
        );
      }
      if (s.imageDataUrl) {
        slide.addImage({
          data: s.imageDataUrl,
          x: imgX,
          y: contentTop + 0.05,
          w: 4.0,
          h: contentH - 0.45,
          sizing: { type: 'contain', w: 4.0, h: contentH - 0.45 },
        });
      } else {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: imgX,
          y: contentTop + 0.05,
          w: 4.0,
          h: contentH - 0.45,
          fill: { color: surfaceHex },
          line: { color: borderHex, width: 1 },
          rectRadius: 0.08,
        });
        slide.addText(s.visualCaption || s.title, {
          x: imgX + 0.25,
          y: contentTop + contentH / 2 - 0.5,
          w: 3.5,
          h: 0.9,
          fontFace,
          fontSize: 13,
          color: mutedHex,
          align: 'center',
          valign: 'middle',
        });
      }
      if (s.visualCaption && s.imageDataUrl) {
        slide.addText(s.visualCaption, {
          x: imgX,
          y: contentTop + contentH - 0.36,
          w: 4.0,
          h: 0.32,
          fontFace,
          fontSize: 10,
          color: mutedHex,
          align: 'center',
        });
      }
    }

    // Footer & slide number
    if (deck.showFooter && deck.footerText) {
      slide.addText(deck.footerText, {
        x: rtl ? 2.0 : 0.65,
        y: H - 0.4,
        w: 7.35,
        h: 0.28,
        fontFace,
        fontSize: 10,
        color: mutedHex,
        align: alignMain,
      });
    }
    if (deck.showSlideNumbers) {
      slide.addText(`${idx + 1} / ${deck.slides.length}`, {
        x: rtl ? 0.65 : W - 1.65,
        y: H - 0.4,
        w: 1.0,
        h: 0.28,
        fontFace,
        fontSize: 10,
        color: mutedHex,
        align: rtl ? 'left' : 'right',
      });
    }
  });

  return pptx;
}

export async function buildPptxFile(deck: PptDeck): Promise<File> {
  const pptx = await createPptxInstance(deck);
  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  const safeName = getSafePptFileName(deck.title);
  return new File([blob], `${safeName}.pptx`, {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

export async function exportDeckToPptx(deck: PptDeck): Promise<void> {
  const pptx = await createPptxInstance(deck);
  const safeName = getSafePptFileName(deck.title);
  await pptx.writeFile({ fileName: `${safeName}.pptx` });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeDeckToShareHash(deck: PptDeck): string | null {
  try {
    const compact: PptDeck = {
      ...deck,
      instruction: '',
      slides: deck.slides.slice(0, 24).map((s) => ({
        ...s,
        imageDataUrl: undefined,
      })),
    };
    const json = JSON.stringify(compact);
    const bytes = new TextEncoder().encode(json);
    const encoded = bytesToBase64Url(bytes);
    if (encoded.length > 16000) return null;
    return encoded;
  } catch {
    return null;
  }
}

export function decodeDeckFromShareHash(raw: string): PptDeck | null {
  try {
    const cleaned = raw.replace(/^#?(?:ppt-share=)?/, '').trim();
    if (!cleaned || cleaned.length > 24000 || !/^[A-Za-z0-9_-]+$/.test(cleaned)) {
      return null;
    }
    const bytes = base64UrlToBytes(cleaned);
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    return sanitizePptDeck(parsed, {});
  } catch {
    return null;
  }
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function safeCssHex(value: string, fallback: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(value) ? value : fallback;
}

export function exportDeckToHtmlSlideshow(deck: PptDeck): void {
  const cleanDeck = sanitizePptDeck(deck, {}, deck.slides);
  const theme = getPptTheme(cleanDeck.themeId);
  const rtl = isRtlLanguage(cleanDeck.language);
  const safeName = getSafePptFileName(cleanDeck.title);
  const isWide = cleanDeck.aspectRatio !== '4:3';
  const baseW = 960;
  const baseH = isWide ? 540 : 720;

  const palette = {
    bg: safeCssHex(theme.bg, '#FFFFFF'),
    surface: safeCssHex(theme.surface, '#F4F6FB'),
    primary: safeCssHex(theme.primary, '#3730A3'),
    accent: safeCssHex(theme.accent, '#4F46E5'),
    text: safeCssHex(theme.text, '#111827'),
    muted: safeCssHex(theme.muted, '#4B5563'),
    border: safeCssHex(theme.border, '#DDE2EE'),
    titleBg: safeCssHex(theme.titleBg, '#1E1B4B'),
    titleText: safeCssHex(theme.titleText, '#FFFFFF'),
    titleMuted: safeCssHex(theme.titleMuted, '#C7D2FE'),
  };

  const payload = {
    deck: {
      ...cleanDeck,
      slides: cleanDeck.slides.map((s) => ({
        ...s,
        imageDataUrl:
          s.imageDataUrl && SAFE_RASTER_DATA_URL_RE.test(s.imageDataUrl) && s.imageDataUrl.length <= 900_000
            ? s.imageDataUrl
            : undefined,
      })),
    },
    rtl,
    baseW,
    baseH,
  };

  const html = `<!doctype html>
<html lang="en"${rtl ? ' dir="rtl"' : ''}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;" />
<title>${escapeHtmlText(cleanDeck.title)} — Slideshow</title>
<style>
  :root{
    --bg:${palette.bg};--surface:${palette.surface};--primary:${palette.primary};
    --accent:${palette.accent};--text:${palette.text};--muted:${palette.muted};
    --border:${palette.border};--titleBg:${palette.titleBg};
    --titleText:${palette.titleText};--titleMuted:${palette.titleMuted};
  }
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%;background:#07090F;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden}
  .app{display:flex;flex-direction:column;height:100dvh;width:100vw}
  .stage-wrap{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:20px;overflow:hidden;user-select:none}
  .stage-box{position:relative;border-radius:14px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.55);background:var(--bg)}
  .slide{position:absolute;top:0;left:0;width:${baseW}px;height:${baseH}px;transform-origin:top left;background:var(--bg);color:var(--text);padding:48px 56px 40px;display:flex;flex-direction:column;overflow:hidden}
  .slide.rtl{direction:rtl;text-align:right}
  .slide.is-hero{background:var(--titleBg);color:var(--titleText);justify-content:center;padding:64px 72px}
  .slide-accent-bar{position:absolute;top:0;left:0;right:0;height:6px;background:var(--accent)}
  .kicker{font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);margin-bottom:10px}
  .is-hero .kicker{color:var(--titleMuted)}
  .title{font-size:34px;font-weight:800;line-height:1.15;letter-spacing:-.02em;color:var(--text)}
  .is-hero .title{font-size:50px;color:var(--titleText);max-width:780px}
  .subtitle{margin-top:10px;font-size:18px;line-height:1.45;color:var(--muted)}
  .is-hero .subtitle{font-size:22px;color:var(--titleMuted);max-width:720px;margin-top:16px}
  .hero-meta{margin-top:34px;font-size:15px;color:var(--titleMuted);border-top:1px solid rgba(255,255,255,.2);padding-top:14px;max-width:420px}
  .body{flex:1;min-height:0;margin-top:24px;display:flex;flex-direction:column;justify-content:center;gap:14px}
  .bullets{list-style:none;display:flex;flex-direction:column;gap:14px}
  .bullets li{display:flex;align-items:flex-start;gap:14px;font-size:21px;line-height:1.42}
  .dot{width:10px;height:10px;border-radius:3px;background:var(--accent);margin-top:10px;flex-shrink:0}
  .cols{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:stretch}
  .card{background:var(--surface);border:1px solid var(--border);border-top:4px solid var(--primary);border-radius:14px;padding:22px;display:flex;flex-direction:column;gap:12px}
  .card h3{font-size:21px;font-weight:700;color:var(--primary)}
  .card .bullets li{font-size:17px}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:18px}
  .stat-val{font-size:38px;font-weight:800;color:var(--primary);line-height:1.08;font-variant-numeric:tabular-nums}
  .stat-bar{height:6px;width:100%;max-width:140px;background:var(--border);border-radius:99px;overflow:hidden;margin:2px 0}
  .stat-bar-fill{height:100%;background:var(--accent);border-radius:99px}
  .stat-lbl{font-size:16px;font-weight:700;color:var(--text)}
  .stat-note{font-size:14px;color:var(--muted);line-height:1.35}
  .hero-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:26px}
  .hero-item{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:16px 18px;font-size:16px;line-height:1.4;color:var(--titleMuted)}
  .hero-item strong{color:var(--titleText)}
  .steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px}
  .step-num{font-size:13px;font-weight:800;color:var(--accent);letter-spacing:.06em;text-transform:uppercase}
  .tbl{width:100%;border-collapse:collapse;font-size:16px;border:1px solid var(--border);border-radius:12px;overflow:hidden}
  .tbl th{background:var(--primary);color:#fff;padding:12px 14px;text-align:inherit;font-weight:700}
  .tbl td{padding:11px 14px;border-top:1px solid var(--border);background:var(--surface)}
  .tbl tr:nth-child(even) td{background:var(--bg)}
  .quote-box{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:38px 44px;display:flex;flex-direction:column;gap:18px}
  .quote-text{font-size:30px;font-weight:600;line-height:1.35;color:var(--text)}
  .quote-author{font-size:18px;font-weight:700;color:var(--primary)}
  .split{display:grid;grid-template-columns:1.1fr .9fr;gap:28px;align-items:center}
  .img-wrap{background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:260px;max-height:330px}
  .img-wrap img{width:100%;height:100%;object-fit:cover;display:block}
  .img-cap{font-size:13px;color:var(--muted);padding:8px 12px;text-align:center}
  .footer{margin-top:auto;padding-top:12px;display:flex;justify-content:space-between;font-size:12px;color:var(--muted);border-top:1px solid var(--border)}
  .notes{margin:0 auto 10px;width:min(920px,calc(100% - 32px));background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:10px 16px;font-size:13px;line-height:1.45;color:rgba(255,255,255,.92);display:none}
  .notes.open{display:block}
  .progress{height:3px;width:100%;background:rgba(255,255,255,.12);overflow:hidden}
  .progress-bar{height:100%;width:100%;background:var(--accent);transform-origin:left center;transition:transform .2s ease}
  .bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 18px;background:#0D1220;border-top:1px solid rgba(255,255,255,.08);font-size:12px}
  .group{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .btn,select{height:34px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.08);color:#fff;padding:0 11px;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
  .btn:hover{background:rgba(255,255,255,.16)}
  .btn.active{background:var(--accent);border-color:var(--accent)}
  .btn:disabled{opacity:.35;cursor:not-allowed}
  select option{background:#0D1220;color:#fff}
  .counter,.timer{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.86);padding:0 6px}
  .timer{cursor:pointer}
  .laser{position:fixed;top:0;left:0;width:14px;height:14px;border-radius:50%;background:#ff2d55;box-shadow:0 0 12px 4px rgba(255,45,85,.75);pointer-events:none;z-index:50;display:none;transform:translate3d(-99px,-99px,0)}
  .laser.on{display:block}
  .grid-view{position:fixed;inset:0 0 56px 0;background:rgba(7,9,15,.96);z-index:40;padding:24px;overflow-y:auto;display:none}
  .grid-view.open{display:block}
  .grid-inner{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
  .thumb{background:#131828;border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:10px;cursor:pointer;text-align:left;color:#fff;display:flex;flex-direction:column;gap:8px}
  .thumb.active,.thumb:hover{border-color:var(--accent)}
  .thumb-frame{position:relative;width:100%;aspect-ratio:${baseW}/${baseH};overflow:hidden;border-radius:8px;background:var(--bg)}
  .thumb-lbl{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:rgba(255,255,255,.88)}
  @keyframes fadeIn{from{opacity:.25;transform:scale(var(--sc))}to{opacity:1;transform:scale(var(--sc))}}
</style>
</head>
<body>
<div class="app">
  <div class="stage-wrap" id="stageWrap">
    <div class="stage-box" id="stageBox"></div>
  </div>
  <div class="notes" id="notesBox"></div>
  <div class="progress"><div class="progress-bar" id="progressBar"></div></div>
  <div class="bar">
    <div class="group">
      <button class="btn" id="prevBtn" type="button">Prev</button>
      <span class="counter" id="counter">01 / 01</span>
      <button class="btn" id="nextBtn" type="button">Next</button>
      <span class="timer" id="timer" title="Click to reset timer">00:00</span>
    </div>
    <div class="group">
      <button class="btn" id="gridBtn" type="button">Grid (G)</button>
      <button class="btn" id="laserBtn" type="button">Laser (L)</button>
      <select id="autoSel" aria-label="Auto play interval">
        <option value="0">Auto: Off</option>
        <option value="3">Auto: 3s</option>
        <option value="5">Auto: 5s</option>
        <option value="8">Auto: 8s</option>
        <option value="12">Auto: 12s</option>
      </select>
      <button class="btn" id="notesBtn" type="button">Notes (N)</button>
      <button class="btn" id="fsBtn" type="button">Fullscreen (F)</button>
    </div>
  </div>
</div>
<div class="grid-view" id="gridView"><div class="grid-inner" id="gridInner"></div></div>
<div class="laser" id="laserDot"></div>
<script type="application/json" id="sz-deck">${escapeJsonForScript(payload)}</script>
<script>
(function(){
  'use strict';
  var SAFE_IMG = /^data:image\\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
  var raw = document.getElementById('sz-deck');
  var data = JSON.parse(raw ? raw.textContent : '{}');
  var deck = data.deck || { title: 'Slideshow', slides: [] };
  var slides = Array.isArray(deck.slides) ? deck.slides : [];
  var rtl = Boolean(data.rtl);
  var baseW = Number(data.baseW) || 960;
  var baseH = Number(data.baseH) || 540;
  var idx = 0, showNotes = false, showGrid = false, laserOn = false, autoSec = 0, autoTimer = null, elapsed = 0, touchX = null;

  var stageWrap = document.getElementById('stageWrap');
  var stageBox = document.getElementById('stageBox');
  var notesBox = document.getElementById('notesBox');
  var progressBar = document.getElementById('progressBar');
  var counter = document.getElementById('counter');
  var timerEl = document.getElementById('timer');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var gridBtn = document.getElementById('gridBtn');
  var laserBtn = document.getElementById('laserBtn');
  var autoSel = document.getElementById('autoSel');
  var notesBtn = document.getElementById('notesBtn');
  var fsBtn = document.getElementById('fsBtn');
  var gridView = document.getElementById('gridView');
  var gridInner = document.getElementById('gridInner');
  var laserDot = document.getElementById('laserDot');

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (typeof text === 'string') n.textContent = text;
    return n;
  }
  function clear(node){ while (node.firstChild) node.removeChild(node.firstChild); }
  function appendRichText(parent, rawText){
    var txt = String(rawText || '').trim();
    var ci = txt.indexOf(':');
    if (ci >= 2 && ci <= 46 && txt.slice(ci, ci + 3) !== '://' && !(/^\\d+$/.test(txt.slice(0, ci)) && /^\\d/.test(txt.slice(ci + 1)))) {
      var lead = txt.slice(0, ci).trim();
      var rest = txt.slice(ci + 1).trim();
      if (lead && rest) {
        parent.appendChild(el('strong', '', lead + ':'));
        parent.appendChild(document.createTextNode(' ' + rest));
        return;
      }
    }
    parent.appendChild(document.createTextNode(txt));
  }
  function makeBullets(items){
    var ul = el('ul', 'bullets');
    (items || []).forEach(function(item){
      if (!item) return;
      var li = el('li');
      li.appendChild(el('span', 'dot'));
      var sp = el('span');
      appendRichText(sp, item);
      li.appendChild(sp);
      ul.appendChild(li);
    });
    return ul;
  }
  function buildSlide(s, i){
    var isHero = s.layout === 'title' || s.layout === 'section' || s.layout === 'conclusion';
    var root = el('div', 'slide' + (rtl ? ' rtl' : '') + (isHero ? ' is-hero' : ''));
    root.appendChild(el('div', 'slide-accent-bar'));
    if (s.kicker) root.appendChild(el('div', 'kicker', String(s.kicker)));
    root.appendChild(el('div', 'title', String(s.title || '')));
    if (s.subtitle) root.appendChild(el('div', 'subtitle', String(s.subtitle)));

    if (isHero) {
      if (s.layout === 'conclusion' && Array.isArray(s.bullets) && s.bullets.length) {
        var hg = el('div', 'hero-grid');
        s.bullets.slice(0, 4).forEach(function(b){
          var card = el('div', 'hero-item');
          appendRichText(card, b);
          hg.appendChild(card);
        });
        root.appendChild(hg);
      }
      if ((s.layout === 'title' || s.layout === 'conclusion') && deck.author) {
        root.appendChild(el('div', 'hero-meta', String(deck.author)));
      }
      return root;
    }

    var body = el('div', 'body');
    if (s.layout === 'two_column' || s.layout === 'comparison') {
      var cols = el('div', 'cols');
      var c1 = el('div', 'card');
      c1.appendChild(el('h3', '', String(s.leftTitle || 'Point A')));
      c1.appendChild(makeBullets(s.leftBullets));
      var c2 = el('div', 'card');
      c2.appendChild(el('h3', '', String(s.rightTitle || 'Point B')));
      c2.appendChild(makeBullets(s.rightBullets));
      cols.appendChild(c1); cols.appendChild(c2);
      body.appendChild(cols);
    } else if (s.layout === 'stats' && Array.isArray(s.stats) && s.stats.length) {
      var sg = el('div', 'stats');
      s.stats.forEach(function(st){
        var c = el('div', 'card');
        var valStr = String(st.value || '');
        c.appendChild(el('div', 'stat-val', valStr));
        var pm = valStr.match(/(\\d+(?:\\.\\d+)?)\\s*%/);
        if (pm) {
          var pv = Math.max(0, Math.min(100, Number(pm[1]) || 0));
          if (pv > 0) {
            var bar = el('div', 'stat-bar');
            var fill = el('div', 'stat-bar-fill');
            fill.style.width = pv + '%';
            bar.appendChild(fill);
            c.appendChild(bar);
          }
        }
        c.appendChild(el('div', 'stat-lbl', String(st.label || '')));
        if (st.note) c.appendChild(el('div', 'stat-note', String(st.note)));
        sg.appendChild(c);
      });
      body.appendChild(sg);
    } else if (s.layout === 'timeline' && Array.isArray(s.steps) && s.steps.length) {
      var tg = el('div', 'steps');
      s.steps.forEach(function(st, k){
        var c = el('div', 'card');
        c.appendChild(el('div', 'step-num', 'Step ' + String(st.step || (k + 1))));
        c.appendChild(el('h3', '', String(st.title || '')));
        if (st.detail) c.appendChild(el('div', 'stat-note', String(st.detail)));
        tg.appendChild(c);
      });
      body.appendChild(tg);
    } else if (s.layout === 'table' && Array.isArray(s.tableHeaders) && s.tableHeaders.length) {
      var tbl = el('table', 'tbl');
      var thead = el('thead'), hr = el('tr');
      s.tableHeaders.forEach(function(h){ hr.appendChild(el('th', '', String(h))); });
      thead.appendChild(hr); tbl.appendChild(thead);
      var tbody = el('tbody');
      (s.tableRows || []).forEach(function(row){
        var tr = el('tr');
        (row || []).forEach(function(cell){ tr.appendChild(el('td', '', String(cell))); });
        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      body.appendChild(tbl);
    } else if (s.layout === 'quote') {
      var qb = el('div', 'quote-box');
      qb.appendChild(el('div', 'quote-text', '"' + String(s.quoteText || s.subtitle || s.title || '') + '"'));
      if (s.quoteAuthor) qb.appendChild(el('div', 'quote-author', '— ' + String(s.quoteAuthor)));
      body.appendChild(qb);
    } else if (s.layout === 'image_split') {
      var sp = el('div', 'split');
      sp.appendChild(makeBullets(s.bullets && s.bullets.length ? s.bullets : [s.subtitle || s.title]));
      var iw = el('div', 'img-wrap');
      if (typeof s.imageDataUrl === 'string' && SAFE_IMG.test(s.imageDataUrl)) {
        var img = el('img');
        img.alt = String(s.visualCaption || s.title || 'Slide image');
        img.src = s.imageDataUrl;
        iw.appendChild(img);
      } else {
        iw.appendChild(el('div', 'img-cap', String(s.visualCaption || 'Visual')));
      }
      if (s.visualCaption && s.imageDataUrl) iw.appendChild(el('div', 'img-cap', String(s.visualCaption)));
      sp.appendChild(iw);
      body.appendChild(sp);
    } else {
      body.appendChild(makeBullets(s.bullets));
    }
    root.appendChild(body);

    if (deck.showFooter || deck.showSlideNumbers) {
      var ft = el('div', 'footer');
      ft.appendChild(el('span', '', deck.showFooter ? String(deck.footerText || deck.title || '') : ''));
      ft.appendChild(el('span', '', deck.showSlideNumbers ? String(i + 1) + ' / ' + String(slides.length) : ''));
      root.appendChild(ft);
    }
    return root;
  }

  function resizeStage(){
    var rect = stageWrap.getBoundingClientRect();
    var aw = Math.max(240, rect.width - 36);
    var ah = Math.max(160, rect.height - 36);
    var sc = Math.min(aw / baseW, ah / baseH);
    stageBox.style.width = Math.round(baseW * sc) + 'px';
    stageBox.style.height = Math.round(baseH * sc) + 'px';
    var cur = stageBox.firstChild;
    if (cur) cur.style.transform = 'scale(' + sc + ')';
  }

  function render(){
    if (!slides.length) return;
    idx = Math.max(0, Math.min(idx, slides.length - 1));
    var s = slides[idx];
    clear(stageBox);
    stageBox.appendChild(buildSlide(s, idx));
    resizeStage();
    counter.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx >= slides.length - 1;
    progressBar.style.transform = 'scaleX(' + ((idx + 1) / slides.length) + ')';
    notesBox.textContent = (s.speakerNotes && String(s.speakerNotes).trim()) ? ('Speaker Notes: ' + s.speakerNotes) : 'No speaker notes for this slide.';
    notesBox.classList.toggle('open', showNotes);
    notesBtn.classList.toggle('active', showNotes);
    gridBtn.classList.toggle('active', showGrid);
    laserBtn.classList.toggle('active', laserOn);
    if (showGrid) renderGrid();
  }

  function renderGrid(){
    clear(gridInner);
    slides.forEach(function(s, i){
      var b = el('button', 'thumb' + (i === idx ? ' active' : ''));
      b.type = 'button';
      var fr = el('div', 'thumb-frame');
      var sl = buildSlide(s, i);
      fr.appendChild(sl);
      b.appendChild(fr);
      b.appendChild(el('div', 'thumb-lbl', String(i + 1).padStart(2, '0') + '. ' + String(s.title || '')));
      b.addEventListener('click', function(){ idx = i; showGrid = false; gridView.classList.remove('open'); render(); });
      gridInner.appendChild(b);
      requestAnimationFrame(function(){
        var w = fr.getBoundingClientRect().width || 220;
        sl.style.transform = 'scale(' + (w / baseW) + ')';
      });
    });
  }

  function prev(){ if (idx > 0) { idx -= 1; render(); } }
  function next(){ if (idx < slides.length - 1) { idx += 1; render(); } }
  function setAuto(sec){
    autoSec = sec;
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    if (autoSec > 0) {
      autoTimer = setInterval(function(){ idx = (idx + 1 < slides.length) ? idx + 1 : 0; render(); }, autoSec * 1000);
    }
  }
  function toggleFs(){
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function(){});
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function(){});
    }
  }

  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  notesBtn.addEventListener('click', function(){ showNotes = !showNotes; render(); });
  gridBtn.addEventListener('click', function(){ showGrid = !showGrid; gridView.classList.toggle('open', showGrid); render(); });
  laserBtn.addEventListener('click', function(){ laserOn = !laserOn; laserDot.classList.toggle('on', laserOn); render(); });
  autoSel.addEventListener('change', function(){ setAuto(Number(autoSel.value) || 0); });
  fsBtn.addEventListener('click', toggleFs);
  timerEl.addEventListener('click', function(){ elapsed = 0; timerEl.textContent = '00:00'; });

  stageWrap.addEventListener('click', function(e){
    if (showGrid) return;
    var r = stageWrap.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.25) prev(); else next();
  });
  stageWrap.addEventListener('touchstart', function(e){ if (e.touches[0]) touchX = e.touches[0].clientX; }, { passive: true });
  stageWrap.addEventListener('touchend', function(e){
    if (touchX === null || !e.changedTouches[0]) return;
    var dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (dx > 50) prev(); else if (dx < -50) next();
  }, { passive: true });
  window.addEventListener('pointermove', function(e){
    if (!laserOn) return;
    laserDot.style.transform = 'translate3d(' + (e.clientX - 7) + 'px,' + (e.clientY - 7) + 'px,0)';
  });
  window.addEventListener('keydown', function(e){
    var k = e.key.toLowerCase();
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev(); }
    else if (k === 'n') { showNotes = !showNotes; render(); }
    else if (k === 'g') { showGrid = !showGrid; gridView.classList.toggle('open', showGrid); render(); }
    else if (k === 'l') { laserOn = !laserOn; laserDot.classList.toggle('on', laserOn); render(); }
    else if (k === 'f') { toggleFs(); }
    else if (k === 'p') { autoSel.value = autoSec > 0 ? '0' : '5'; setAuto(Number(autoSel.value)); }
    else if (e.key === 'Escape' && showGrid) { showGrid = false; gridView.classList.remove('open'); render(); }
  });
  window.addEventListener('resize', resizeStage);
  setInterval(function(){
    elapsed += 1;
    timerEl.textContent = String(Math.floor(elapsed / 60)).padStart(2, '0') + ':' + String(elapsed % 60).padStart(2, '0');
  }, 1000);
  render();
})();
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}-slideshow.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportDeckToMarkdown(deck: PptDeck): string {
  const lines: string[] = [
    `# ${deck.title}`,
    deck.subtitle ? `> ${deck.subtitle}` : '',
    `Author: ${deck.author} | Slides: ${deck.slides.length} | Language: ${deck.language}`,
    '',
  ];

  deck.slides.forEach((s, idx) => {
    lines.push(`---`);
    lines.push(`## Slide ${idx + 1}: ${s.title}`);
    if (s.subtitle) lines.push(`*${s.subtitle}*`);
    if (s.bullets?.length) s.bullets.forEach((b) => lines.push(`- ${b}`));
    if (s.leftBullets?.length || s.rightBullets?.length) {
      lines.push(`\n**${s.leftTitle || 'Left'}**`);
      (s.leftBullets || []).forEach((b) => lines.push(`- ${b}`));
      lines.push(`\n**${s.rightTitle || 'Right'}**`);
      (s.rightBullets || []).forEach((b) => lines.push(`- ${b}`));
    }
    if (s.stats?.length) {
      s.stats.forEach((st) => lines.push(`- **${st.value}** — ${st.label}${st.note ? ` (${st.note})` : ''}`));
    }
    if (s.steps?.length) {
      s.steps.forEach((st) => lines.push(`${st.step}. **${st.title}**: ${st.detail}`));
    }
    if (s.tableHeaders?.length && s.tableRows?.length) {
      lines.push(`| ${s.tableHeaders.join(' | ')} |`);
      lines.push(`| ${s.tableHeaders.map(() => '---').join(' | ')} |`);
      s.tableRows.forEach((r) => lines.push(`| ${r.join(' | ')} |`));
    }
    if (s.quoteText) {
      lines.push(`> "${s.quoteText}" — ${s.quoteAuthor || ''}`);
    }
    if (s.speakerNotes) {
      lines.push(`\n**Speaker Notes:** ${s.speakerNotes}`);
    }
    lines.push('');
  });

  return lines.filter((l) => l !== undefined).join('\n');
}

export function loadSavedPptDecks(): PptDeck[] {
  try {
    const raw = localStorage.getItem(PPT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PptDeck[]) : [];
  } catch {
    return [];
  }
}

export function persistSavedPptDecks(decks: PptDeck[]): boolean {
  const trimmed = decks.slice(0, 12);
  const notify = () => {
    try {
      window.dispatchEvent(new Event(PPT_DECKS_UPDATED_EVENT));
    } catch {
      // Ignore outside browser environments
    }
  };
  try {
    localStorage.setItem(PPT_STORAGE_KEY, JSON.stringify(trimmed));
    notify();
    return true;
  } catch {
    try {
      const compact = trimmed.map((d) => ({
        ...d,
        slides: d.slides.map((s) => ({ ...s, imageDataUrl: undefined })),
      }));
      localStorage.setItem(PPT_STORAGE_KEY, JSON.stringify(compact));
      notify();
      return true;
    } catch {
      return false;
    }
  }
}
