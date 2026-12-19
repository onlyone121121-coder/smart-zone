import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FilePlus2,
  FileText,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Maximize2,
  Play,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Save,
  Send,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  AppMode,
  PptDeck,
  PptLanguage,
  PptPrefillRequest,
  PptSlide,
  PptSlideLayout,
  PptThemeId,
  PptTone,
  PptTransition,
} from '../types';
import {
  applyOfflinePptEditCommand,
  createDefaultSlide,
  createSlideId,
  createStarterDeck,
  detectThemeFromText,
  exportDeckToMarkdown,
  exportDeckToPptx,
  extractRequestedLanguage,
  extractRequestedSlideCount,
  generateOfflinePptDeck,
  loadSavedPptDecks,
  persistSavedPptDecks,
  PPT_LANGUAGE_OPTIONS,
  PPT_LAYOUT_OPTIONS,
  PPT_SAMPLE_PROMPTS,
  PPT_THEMES,
  PPT_TONE_OPTIONS,
  PPT_TRANSITION_OPTIONS,
  PPT_VISUAL_ICON_KEYS,
  SAFE_RASTER_DATA_URL_RE,
  sanitizePptDeck,
  sanitizePptSlide,
} from '../utils/pptEngine';
import { speakText, stopSpeaking } from '../utils/speech';
import { PptPresenterOverlay } from './PptPresenterOverlay';
import { PptShareModal } from './PptShareModal';
import { PptSlideCanvas, THEME_SWATCH_CLASSES } from './PptSlideCanvas';

interface PptStudioProps {
  programMode: AppMode;
  isOnline: boolean;
  prefillRequest?: PptPrefillRequest | null;
  onOpenShowcaseViewer?: (deck: PptDeck) => void;
}

type InspectorTab = 'content' | 'design' | 'saved';

export function PptStudio({
  programMode,
  isOnline,
  prefillRequest,
  onOpenShowcaseViewer,
}: PptStudioProps) {
  const [deck, setDeck] = useState<PptDeck>(() => createStarterDeck());
  const [activeIndex, setActiveIndex] = useState(0);
  const [undoStack, setUndoStack] = useState<PptDeck[]>([]);
  const [redoStack, setRedoStack] = useState<PptDeck[]>([]);
  const [savedDecks, setSavedDecks] = useState<PptDeck[]>(() => loadSavedPptDecks());

  // Command / instruction generator controls
  const [instruction, setInstruction] = useState('');
  const [slideCount, setSlideCount] = useState(8);
  const [language, setLanguage] = useState<PptLanguage>('hinglish');
  const [tone, setTone] = useState<PptTone>('professional');
  const [themeId, setThemeId] = useState<PptThemeId>('indigo_executive');
  const [autoTheme, setAutoTheme] = useState(true);
  const [qualityMode, setQualityMode] = useState<'fast' | 'pro'>('fast');
  const [author, setAuthor] = useState('Smart Zone User');
  const [audience, setAudience] = useState('General Audience');
  const [includeSpeakerNotes, setIncludeSpeakerNotes] = useState(true);
  const [sourceNotes, setSourceNotes] = useState('');
  const [uploadedOutlineName, setUploadedOutlineName] = useState('');

  // Incremental command edit bar
  const [editCommand, setEditCommand] = useState('');

  // UI state
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('content');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamCount, setStreamCount] = useState(0);
  const [streamTotal, setStreamTotal] = useState(0);
  const [streamStatus, setStreamStatus] = useState('');
  const [streamElapsedMs, setStreamElapsedMs] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedMd, setCopiedMd] = useState(false);

  // Full-screen presenter, share modal, and stage layout
  const [isPresenting, setIsPresenting] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [stageViewMode, setStageViewMode] = useState<'single' | 'grid'>('single');
  const [isReadingNotes, setIsReadingNotes] = useState(false);

  const outlineInputRef = useRef<HTMLInputElement | null>(null);
  const slideImageInputRef = useRef<HTMLInputElement | null>(null);
  const genAbortRef = useRef<AbortController | null>(null);
  const lastPrefillIdRef = useRef<number | null>(null);

  const canUseAi = programMode === 'online' && isOnline;
  const safeIndex = Math.max(0, Math.min(activeIndex, deck.slides.length - 1));
  const activeSlide = deck.slides[safeIndex] || deck.slides[0];

  const pushDeck = useCallback((next: PptDeck, recordUndo = true) => {
    setDeck((prev) => {
      if (recordUndo) {
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
      }
      return { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  const updateActiveSlide = useCallback(
    (updater: (slide: PptSlide) => PptSlide) => {
      setDeck((prev) => {
        const idx = Math.max(0, Math.min(activeIndex, prev.slides.length - 1));
        const slides = prev.slides.map((s, i) => (i === idx ? updater(s) : s));
        return {
          ...prev,
          title: idx === 0 && slides[0]?.title ? slides[0].title : prev.title,
          slides,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [activeIndex]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, deck]);
      setDeck(last);
      setActiveIndex((idx) => Math.max(0, Math.min(idx, last.slides.length - 1)));
      return prev.slice(0, -1);
    });
  }, [deck]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setUndoStack((u) => [...u, deck]);
      setDeck(last);
      setActiveIndex((idx) => Math.max(0, Math.min(idx, last.slides.length - 1)));
      return prev.slice(0, -1);
    });
  }, [deck]);

  const autoSaveDeckToLibrary = useCallback((nextDeck: PptDeck) => {
    if (!nextDeck.slides || nextDeck.slides.length < 2) return;
    setSavedDecks((prev) => {
      const updated = { ...nextDeck, updatedAt: new Date().toISOString() };
      const nextList = [updated, ...prev.filter((d) => d.id !== updated.id)].slice(0, 12);
      persistSavedPptDecks(nextList);
      return nextList;
    });
  }, []);

  const handleCancelGenerate = useCallback(() => {
    genAbortRef.current?.abort();
    genAbortRef.current = null;
    setIsGenerating(false);
    setStreamStatus('');
    setStatusMsg('PPT generation rok di gayi.');
  }, []);

  const runOfflineInstantDeck = useCallback(
    (promptOverride?: string) => {
      const prompt = (promptOverride ?? instruction).trim() || deck.title || 'Smart Presentation';
      const detectedCount = extractRequestedSlideCount(prompt);
      const targetCount = Math.max(3, Math.min(20, detectedCount ?? slideCount));
      const detectedLang = extractRequestedLanguage(prompt) ?? language;
      const detectedTheme = detectThemeFromText(prompt) ?? themeId;
      const offlineDeck = generateOfflinePptDeck({
        instruction: prompt,
        slideCount: targetCount,
        language: detectedLang,
        audience,
        tone,
        themeId: detectedTheme,
        author,
        sourceNotes,
        includeSpeakerNotes,
      });
      pushDeck(offlineDeck);
      setThemeId(offlineDeck.themeId);
      setActiveIndex(0);
      autoSaveDeckToLibrary(offlineDeck);
      setErrorMsg('');
      setStatusMsg(
        `Instant Offline: ${offlineDeck.slides.length} slides ki PPT turant taiyar ho gayi! Aap edit, Show ya Share kar sakte hain.`
      );
    },
    [instruction, deck.title, slideCount, language, themeId, audience, tone, author, sourceNotes, includeSpeakerNotes, pushDeck, autoSaveDeckToLibrary]
  );

  const handleGenerateDeck = useCallback(
    async (overrides?: {
      instruction?: string;
      slideCount?: number;
      language?: PptLanguage;
      tone?: PptTone;
      themeId?: PptThemeId;
      autoTheme?: boolean;
      quality?: 'fast' | 'pro';
    }) => {
      const prompt = (overrides?.instruction ?? instruction).trim();
      if (!prompt) {
        setErrorMsg('Kripya PPT banane ke liye apna topic aur instruction likhein.');
        return;
      }

      const detectedCount = extractRequestedSlideCount(prompt);
      const targetCount = Math.max(
        3,
        Math.min(20, overrides?.slideCount ?? detectedCount ?? slideCount)
      );
      const detectedLang = extractRequestedLanguage(prompt);
      const targetLang = overrides?.language ?? detectedLang ?? language;
      const detectedTheme = detectThemeFromText(prompt);
      const useAutoTheme =
        overrides?.themeId !== undefined
          ? false
          : detectedTheme !== null
            ? false
            : overrides?.autoTheme ?? autoTheme;
      const targetTheme = overrides?.themeId ?? detectedTheme ?? themeId;
      const targetTone = overrides?.tone ?? tone;
      const targetQuality = overrides?.quality ?? qualityMode;

      setSlideCount(targetCount);
      setLanguage(targetLang);
      setThemeId(targetTheme);
      setErrorMsg('');
      setStatusMsg('');
      stopSpeaking();
      setIsReadingNotes(false);

      if (!canUseAi) {
        const offlineDeck = generateOfflinePptDeck({
          instruction: prompt,
          slideCount: targetCount,
          language: targetLang,
          audience,
          tone: targetTone,
          themeId: targetTheme,
          author,
          sourceNotes,
          includeSpeakerNotes,
        });
        pushDeck(offlineDeck);
        setActiveIndex(0);
        autoSaveDeckToLibrary(offlineDeck);
        setStatusMsg(
          `Offline Mode: ${offlineDeck.slides.length} slides ki PPT turant taiyar ho gayi!`
        );
        return;
      }

      genAbortRef.current?.abort();
      const controller = new AbortController();
      genAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 32000);
      const startedAt = Date.now();
      const previousDeckSnapshot = deck;

      setIsGenerating(true);
      setStreamCount(0);
      setStreamTotal(targetCount);
      setStreamElapsedMs(0);
      setStreamStatus(
        targetQuality === 'pro'
          ? 'Deep mode: slides design aur research ho rahi hai...'
          : 'Turbo mode: slides turant ban rahi hain...'
      );

      const streamedSlides: PptSlide[] = [];
      const streamMeta: Partial<PptDeck> = {
        id: `deck-${Date.now().toString(36)}`,
        instruction: prompt,
        language: targetLang,
        audience,
        tone: targetTone,
        themeId: targetTheme,
        author,
        aspectRatio: deck.aspectRatio,
        transition: deck.transition,
        showFooter: deck.showFooter,
        showSlideNumbers: deck.showSlideNumbers,
      };
      const streamResult: {
        deck: PptDeck | null;
        summary: string;
        cached: boolean;
        elapsedMs: number;
      } = {
        deck: null,
        summary: '',
        cached: false,
        elapsedMs: 0,
      };

      try {
        const res = await fetch('/api/ppt/generate-stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            instruction: prompt,
            slideCount: targetCount,
            language: targetLang,
            audience,
            tone: targetTone,
            themeId: useAutoTheme ? 'auto' : targetTheme,
            autoTheme: useAutoTheme,
            author,
            includeSpeakerNotes,
            quality: targetQuality,
            sourceNotes,
          }),
        });

        const contentType = res.headers.get('content-type') || '';
        if (!res.ok) {
          let errText = 'PPT generate karne mein dikkat aayi.';
          if (contentType.includes('application/json')) {
            const errJson = (await res.json()) as { error?: string };
            if (errJson.error) errText = errJson.error;
          }
          throw new Error(errText);
        }

        if (!res.body) {
          throw new Error('Streaming response unavailable.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';

        const handleSseBlock = (block: string) => {
          let eventName = 'message';
          const dataLines: string[] = [];
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
          }
          if (dataLines.length === 0) return;
          const payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;

          if (eventName === 'reset') {
            streamedSlides.length = 0;
            setStreamCount(0);
          } else if (eventName === 'status' && typeof payload.message === 'string') {
            setStreamStatus(payload.message);
          } else if (eventName === 'meta') {
            if (typeof payload.title === 'string' && payload.title) streamMeta.title = payload.title;
            if (typeof payload.subtitle === 'string') streamMeta.subtitle = payload.subtitle;
            if (typeof payload.footerText === 'string') streamMeta.footerText = payload.footerText;
            if (typeof payload.themeId === 'string' && PPT_THEMES.some((t) => t.id === payload.themeId)) {
              streamMeta.themeId = payload.themeId as PptThemeId;
              setThemeId(payload.themeId as PptThemeId);
            }
          } else if (eventName === 'slide' && payload.slide) {
            const idx = typeof payload.index === 'number' ? payload.index : streamedSlides.length;
            const cleanSlide = sanitizePptSlide(payload.slide, idx);
            streamedSlides[idx] = cleanSlide;
            const compact = streamedSlides.filter(Boolean);
            setStreamCount(compact.length);
            setStreamStatus(`Slide ${compact.length} / ${targetCount} taiyar: ${cleanSlide.title}`);
            setDeck({
              id: streamMeta.id || `deck-${Date.now().toString(36)}`,
              title: streamMeta.title || compact[0]?.title || prompt.slice(0, 60),
              subtitle: streamMeta.subtitle || compact[0]?.subtitle || '',
              author: streamMeta.author || author,
              instruction: prompt,
              language: targetLang,
              audience,
              tone: targetTone,
              themeId: streamMeta.themeId || targetTheme,
              aspectRatio: streamMeta.aspectRatio || '16:9',
              transition: streamMeta.transition || 'fade',
              showSlideNumbers: streamMeta.showSlideNumbers ?? true,
              showFooter: streamMeta.showFooter ?? true,
              footerText: streamMeta.footerText || streamMeta.title || compact[0]?.title || '',
              slides: compact,
              updatedAt: new Date().toISOString(),
            });
            if (compact.length === 1) {
              setActiveIndex(0);
              setStageViewMode('single');
            }
          } else if (eventName === 'done' && payload.deck) {
            streamResult.deck = sanitizePptDeck(payload.deck, streamMeta);
            streamResult.summary = typeof payload.summary === 'string' ? payload.summary : '';
            streamResult.cached = payload.cached === true;
            streamResult.elapsedMs = typeof payload.elapsedMs === 'number' ? payload.elapsedMs : 0;
          } else if (eventName === 'error') {
            throw new Error(typeof payload.error === 'string' ? payload.error : 'PPT generation fail hui.');
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          let sepIdx = sseBuffer.indexOf('\n\n');
          while (sepIdx !== -1) {
            const block = sseBuffer.slice(0, sepIdx).trim();
            sseBuffer = sseBuffer.slice(sepIdx + 2);
            if (block) handleSseBlock(block);
            sepIdx = sseBuffer.indexOf('\n\n');
          }
        }
        if (sseBuffer.trim()) {
          handleSseBlock(sseBuffer.trim());
        }

        const finalDeck = streamResult.deck;
        if (!finalDeck) {
          throw new Error('Presentation poori tarah load nahi ho saki. Dobara koshish karein.');
        }

        setUndoStack((u) => [...u.slice(-24), previousDeckSnapshot]);
        setRedoStack([]);
        setDeck(finalDeck);
        setThemeId(finalDeck.themeId);
        setActiveIndex(0);
        autoSaveDeckToLibrary(finalDeck);

        const totalSec = ((streamResult.elapsedMs || Date.now() - startedAt) / 1000).toFixed(1);
        const speedTag = streamResult.cached ? 'Instant cache' : `${totalSec}s`;
        setStatusMsg(
          `${streamResult.summary || `${finalDeck.slides.length} slides ki PPT taiyar hai!`} (${speedTag} · Auto-saved)`
        );
      } catch (err) {
        if (controller.signal.aborted) {
          const elapsed = Date.now() - startedAt;
          if (elapsed >= 31000) {
            setErrorMsg('AI server thoda slow chal raha hai. Dobara koshish karein ya "Offline Instant PPT" dabayein.');
          }
        } else {
          const msg = err instanceof Error ? err.message : 'PPT generate nahi ho saki.';
          setErrorMsg(msg);
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (genAbortRef.current === controller) genAbortRef.current = null;
        setIsGenerating(false);
        setStreamStatus('');
      }
    },
    [
      instruction,
      slideCount,
      language,
      tone,
      themeId,
      autoTheme,
      qualityMode,
      author,
      audience,
      includeSpeakerNotes,
      sourceNotes,
      canUseAi,
      deck,
      pushDeck,
      autoSaveDeckToLibrary,
    ]
  );

  // Live elapsed timer while streaming
  useEffect(() => {
    if (!isGenerating) return;
    const t0 = Date.now();
    const timer = window.setInterval(() => {
      setStreamElapsedMs(Date.now() - t0);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  // Abort active stream on unmount
  useEffect(() => {
    return () => {
      genAbortRef.current?.abort();
    };
  }, []);

  // Handle chat & home-screen prefill commands
  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastPrefillIdRef.current) return;
    lastPrefillIdRef.current = prefillRequest.id;
    const nextInstr = (prefillRequest.instruction || '').trim();
    if (prefillRequest.initialDeck) {
      const loaded = sanitizePptDeck(
        prefillRequest.initialDeck,
        prefillRequest.initialDeck,
        prefillRequest.initialDeck.slides
      );
      setDeck(loaded);
      setThemeId(loaded.themeId);
      setLanguage(loaded.language);
      setActiveIndex(0);
      setStageViewMode('single');
      setStatusMsg(`"${loaded.title}" load ho gayi.`);
    }
    if (nextInstr) setInstruction(nextInstr);
    if (prefillRequest.slideCount) setSlideCount(prefillRequest.slideCount);
    if (prefillRequest.language) setLanguage(prefillRequest.language);
    if (prefillRequest.autoGenerate && nextInstr) {
      void handleGenerateDeck({
        instruction: nextInstr,
        slideCount: prefillRequest.slideCount,
        language: prefillRequest.language,
      });
    } else if (prefillRequest.initialAction === 'present') {
      setShowShareModal(false);
      setIsPresenting(true);
    } else if (prefillRequest.initialAction === 'share') {
      setIsPresenting(false);
      setShowShareModal(true);
    }
  }, [prefillRequest, handleGenerateDeck]);

  const handleApplyEditCommand = async (
    overrideCmd?: string,
    scope: 'auto' | 'slide' | 'deck' = 'auto'
  ) => {
    const cmd = (overrideCmd ?? editCommand).trim();
    if (!cmd || isEditing || isGenerating) return;
    setErrorMsg('');
    setStatusMsg('');

    if (!canUseAi) {
      const result = applyOfflinePptEditCommand(deck, cmd, safeIndex);
      pushDeck(result.deck);
      setActiveIndex(result.activeIndex);
      if (!overrideCmd) setEditCommand('');
      setStatusMsg(result.summary);
      return;
    }

    setIsEditing(true);
    try {
      const compactDeck = {
        ...deck,
        slides: deck.slides.map((s) => ({ ...s, imageDataUrl: undefined })),
      };
      const res = await fetch('/api/ppt/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: cmd,
          deck: compactDeck,
          activeSlideIndex: safeIndex,
          scope,
        }),
      });
      const data = (await res.json()) as {
        deck?: Record<string, unknown>;
        summary?: string;
        elapsedMs?: number;
        error?: string;
      };
      if (!res.ok || !data.deck) {
        throw new Error(data.error || 'PPT edit apply nahi ho paya.');
      }
      const cleaned = sanitizePptDeck(data.deck, deck, deck.slides);
      pushDeck(cleaned);
      setThemeId(cleaned.themeId);
      setActiveIndex((idx) => Math.max(0, Math.min(idx, cleaned.slides.length - 1)));
      autoSaveDeckToLibrary(cleaned);
      if (!overrideCmd) setEditCommand('');
      const sec = data.elapsedMs ? ` (${(data.elapsedMs / 1000).toFixed(1)}s)` : '';
      setStatusMsg(`${data.summary || 'PPT aapke command ke mutabiq update ho gayi!'}${sec}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PPT update nahi ho saki.');
    } finally {
      setIsEditing(false);
    }
  };

  const handleAddSlide = (layout: PptSlideLayout) => {
    const fresh = createDefaultSlide(layout, deck.slides.length + 1);
    const insertAt = safeIndex + 1;
    const slides = [...deck.slides];
    slides.splice(insertAt, 0, fresh);
    pushDeck({ ...deck, slides });
    setActiveIndex(insertAt);
    setShowAddMenu(false);
    setStatusMsg(`Slide ${insertAt + 1} (${layout.replace('_', ' ')}) add ki gayi.`);
  };

  const handleDuplicateSlide = (idx: number) => {
    const src = deck.slides[idx];
    if (!src) return;
    const copy: PptSlide = {
      ...JSON.parse(JSON.stringify(src)),
      id: createSlideId(),
    };
    const slides = [...deck.slides];
    slides.splice(idx + 1, 0, copy);
    pushDeck({ ...deck, slides });
    setActiveIndex(idx + 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (deck.slides.length <= 1) return;
    const slides = deck.slides.filter((_, i) => i !== idx);
    pushDeck({ ...deck, slides });
    setActiveIndex((cur) => Math.max(0, Math.min(cur > idx ? cur - 1 : cur, slides.length - 1)));
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= deck.slides.length) return;
    const slides = [...deck.slides];
    const [moved] = slides.splice(idx, 1);
    slides.splice(target, 0, moved);
    pushDeck({ ...deck, slides });
    setActiveIndex(target);
  };

  const handleChangeSlideLayout = (newLayout: PptSlideLayout) => {
    const template = createDefaultSlide(newLayout, safeIndex + 1);
    updateActiveSlide((cur) => ({
      ...template,
      id: cur.id,
      kicker: cur.kicker ?? template.kicker,
      title: cur.title || template.title,
      subtitle: cur.subtitle ?? template.subtitle,
      bullets: cur.bullets?.length ? cur.bullets : template.bullets,
      leftTitle: cur.leftTitle || template.leftTitle,
      leftBullets: cur.leftBullets?.length ? cur.leftBullets : template.leftBullets,
      rightTitle: cur.rightTitle || template.rightTitle,
      rightBullets: cur.rightBullets?.length ? cur.rightBullets : template.rightBullets,
      stats: cur.stats?.length ? cur.stats : template.stats,
      steps: cur.steps?.length ? cur.steps : template.steps,
      tableHeaders: cur.tableHeaders?.length ? cur.tableHeaders : template.tableHeaders,
      tableRows: cur.tableRows?.length ? cur.tableRows : template.tableRows,
      quoteText: cur.quoteText || template.quoteText,
      quoteAuthor: cur.quoteAuthor || template.quoteAuthor,
      visualCaption: cur.visualCaption || template.visualCaption,
      visualIcon: cur.visualIcon || template.visualIcon,
      imageDataUrl: cur.imageDataUrl,
      speakerNotes: cur.speakerNotes,
    }));
  };

  const handleSlideImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
    if (!allowedTypes.has(file.type.toLowerCase())) {
      setErrorMsg('Sirf PNG, JPG, WebP ya GIF photo upload karein.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Photo 4 MB se chhoti rakhein.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!SAFE_RASTER_DATA_URL_RE.test(dataUrl)) {
        setErrorMsg('Yeh image format supported nahi hai. PNG, JPG, WebP ya GIF chunein.');
        return;
      }
      updateActiveSlide((cur) => ({
        ...cur,
        layout: 'image_split',
        bullets: cur.bullets?.length
          ? cur.bullets
          : cur.leftBullets?.length
            ? cur.leftBullets
            : ['Is visual se juda mukhya point yahan likhein'],
        imageDataUrl: dataUrl,
        visualCaption: cur.visualCaption || file.name.replace(/\.[^.]+$/, ''),
      }));
      setStatusMsg('Photo active slide mein add ho gayi!');
    };
    reader.readAsDataURL(file);
  };

  const handleOutlineUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 200 * 1024) {
      setErrorMsg('Outline file 200 KB se chhoti rakhein (.txt ya .md).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').slice(0, 12000);
      setSourceNotes(text);
      setUploadedOutlineName(file.name);
      if (!instruction.trim()) {
        setInstruction(`Uploaded notes "${file.name}" ke basis par ek clean PPT banao.`);
      }
      setStatusMsg(`Outline file "${file.name}" attach ho gayi.`);
    };
    reader.readAsText(file);
  };

  const handleExportPptx = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setErrorMsg('');
    try {
      await exportDeckToPptx(deck);
      setStatusMsg(`"${deck.title}.pptx" download ho gayi!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PPTX export mein error aaya.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveDeck = () => {
    const updated = { ...deck, updatedAt: new Date().toISOString() };
    const nextList = [updated, ...savedDecks.filter((d) => d.id !== updated.id)];
    const ok = persistSavedPptDecks(nextList);
    setSavedDecks(nextList.slice(0, 12));
    setStatusMsg(
      ok
        ? `"${updated.title}" offline save ho gayi (${updated.slides.length} slides).`
        : 'Browser storage full hai — kuch purani decks delete karein.'
    );
  };

  const handleDeleteSavedDeck = (id: string) => {
    const nextList = savedDecks.filter((d) => d.id !== id);
    persistSavedPptDecks(nextList);
    setSavedDecks(nextList);
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(exportDeckToMarkdown(deck));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      setErrorMsg('Clipboard par copy nahi ho paya.');
    }
  };

  const speechLang: 'hi-IN' | 'en-IN' = deck.language === 'english' ? 'en-IN' : 'hi-IN';

  const toggleReadNotes = () => {
    if (isReadingNotes) {
      stopSpeaking();
      setIsReadingNotes(false);
      return;
    }
    const text = activeSlide?.speakerNotes?.trim() || `${activeSlide?.title || ''}. ${(activeSlide?.bullets || []).join('. ')}`;
    if (!text.trim()) return;
    setIsReadingNotes(true);
    speakText(text, speechLang);
  };

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  return (
    <div className="sz-print-flow mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 py-5 sm:px-6">
      {/* Hidden file inputs */}
      <input
        ref={outlineInputRef}
        type="file"
        accept=".txt,.md,.markdown"
        className="hidden"
        onChange={handleOutlineUpload}
      />
      <input
        ref={slideImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleSlideImageUpload}
      />

      {/* Top Workspace Header */}
      <div className="sz-no-print flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            Slideshow &amp; PPT Studio
          </h1>
          <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Apna command aur instruction likhein — poori presentation banayein, command se edit karein, present karein aur .PPTX download karein.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="mr-1 font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
            {canUseAi ? 'AI Mode' : 'Offline Mode'} · {deck.slides.length} Slides · {deck.aspectRatio}
          </span>
          <button
            type="button"
            onClick={handleSaveDeck}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
          >
            <Save className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
          >
            <Printer className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
            <span>Print PDF</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportPptx()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
          >
            {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />}
            <span>.PPTX</span>
          </button>
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#4338CA]/35 bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#3730A3] transition-colors hover:border-[#4338CA] hover:bg-[#E0E7FF] whitespace-nowrap shrink-0 dark:border-[#6366F1]/40 dark:bg-[#1E2240] dark:text-[#C7D2FE] dark:hover:bg-[#272D54]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPresenting(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Show Slides</span>
          </button>
        </div>
      </div>

      {/* Command & Instruction Builder */}
      <section className="sz-no-print space-y-3.5 rounded-2xl border border-[#E5E8F0] bg-white p-4 sm:p-5 dark:border-[#232A3E] dark:bg-[#131724]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="ppt-instruction-input"
            className="flex items-center gap-2 font-display text-sm font-semibold text-[#111827] dark:text-white"
          >
            <Presentation className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span>Command &amp; Instruction likhein</span>
          </label>
          <div className="flex items-center gap-2">
            {uploadedOutlineName && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#4338CA] dark:text-[#A5B4FC]">
                <FileText className="h-3.5 w-3.5" />
                <span className="max-w-[160px] truncate">{uploadedOutlineName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSourceNotes('');
                    setUploadedOutlineName('');
                  }}
                  aria-label="Remove outline file"
                  className="hover:text-[#111827] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={() => outlineInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#111827] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Outline (.txt/.md)</span>
            </button>
          </div>
        </div>

        <textarea
          id="ppt-instruction-input"
          rows={2}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              void handleGenerateDeck();
            }
          }}
          placeholder="Misal: 'Renewable Energy in India par 8 slides ki PPT banao — intro, solar/wind stats, comparison table, 2030 roadmap, benefits aur conclusion + speaker notes shamil hon.'"
          className="w-full resize-y rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:placeholder:text-[#64748B]"
        />

        {/* Instruction Options Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
            <span>Slides</span>
            <select
              value={slideCount}
              onChange={(e) => setSlideCount(Number(e.target.value))}
              className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] tabular-nums focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              {[4, 5, 6, 7, 8, 10, 12, 15, 18, 20].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
            <span>Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as PptLanguage)}
              className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              {PPT_LANGUAGE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
            <span>Tone</span>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as PptTone)}
              className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              {PPT_TONE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
            <span>Theme</span>
            <select
              value={autoTheme ? 'auto' : themeId}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'auto') {
                  setAutoTheme(true);
                } else {
                  const nextTheme = val as PptThemeId;
                  setAutoTheme(false);
                  setThemeId(nextTheme);
                  setDeck((prev) => ({ ...prev, themeId: nextTheme }));
                }
              }}
              className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              <option value="auto">Auto (Best Match)</option>
              {PPT_THEMES.map((th) => (
                <option key={th.id} value={th.id}>
                  {th.name}
                </option>
              ))}
            </select>
          </label>

          <div
            role="group"
            aria-label="Generation speed mode"
            className="inline-flex min-h-[36px] items-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] p-0.5 dark:border-[#232A3E] dark:bg-[#0B0E17]"
          >
            <button
              type="button"
              onClick={() => setQualityMode('fast')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                qualityMode === 'fast'
                  ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                  : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
              title="Turbo: ~2-4 seconds mein tez PPT"
            >
              <Zap className="h-3 w-3" />
              <span>Turbo</span>
            </button>
            <button
              type="button"
              onClick={() => setQualityMode('pro')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                qualityMode === 'pro'
                  ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                  : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
              title="Deep: Zyada gehri research aur detailed notes"
            >
              <Sparkles className="h-3 w-3" />
              <span>Deep</span>
            </button>
          </div>

          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Presenter name"
            aria-label="Presenter name"
            className="min-h-[36px] w-32 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          />

          <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs text-[#334155] dark:text-[#CBD5E1]">
            <input
              type="checkbox"
              checked={includeSpeakerNotes}
              onChange={(e) => setIncludeSpeakerNotes(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#4338CA]"
            />
            <span>Notes</span>
          </label>

          <div className="ml-auto flex items-center gap-2 shrink-0">
            {isGenerating && (
              <button
                type="button"
                onClick={handleCancelGenerate}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-3 text-xs font-medium text-[#334155] hover:border-red-400 hover:text-red-600 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </button>
            )}
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerateDeck()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#4338CA] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-70 whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="font-mono tabular-nums">
                    {streamCount > 0 ? `${streamCount}/${streamTotal}` : 'Ban Rahi Hai'} · {(streamElapsedMs / 1000).toFixed(1)}s
                  </span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  <span>PPT Banao</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live streaming progress bar */}
        {isGenerating && (
          <div className="space-y-1.5 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
            <div className="flex items-center justify-between gap-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
              <span className="truncate font-medium">{streamStatus || 'Slides taiyar ho rahi hain...'}</span>
              <span className="font-mono text-[11px] tabular-nums text-[#4338CA] shrink-0 dark:text-[#A5B4FC]">
                {streamCount} / {streamTotal} slides · {(streamElapsedMs / 1000).toFixed(1)}s
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2FF] dark:bg-[#1E2240]">
              <div
                className="h-full w-full origin-left bg-[#4338CA] transition-transform duration-200 dark:bg-[#6366F1]"
                style={{
                  transform: `scaleX(${Math.max(0.08, streamTotal > 0 ? streamCount / streamTotal : 0.1)})`,
                }}
              />
            </div>
          </div>
        )}

        {/* Quick 1-Click Sample Commands */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
          <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">1-Click try:</span>
          {PPT_SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={isGenerating}
              onClick={() => {
                setInstruction(sample.instruction);
                setSlideCount(sample.slideCount);
                setLanguage(sample.language);
                setTone(sample.tone);
                setAutoTheme(false);
                setThemeId(sample.themeId);
                void handleGenerateDeck({
                  instruction: sample.instruction,
                  slideCount: sample.slideCount,
                  language: sample.language,
                  tone: sample.tone,
                  themeId: sample.themeId,
                });
              }}
              className="min-h-[32px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1 text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#111827] disabled:opacity-50 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1]"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* Feedback banners */}
      {errorMsg && (
        <div
          role="alert"
          className="sz-no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
        >
          <span className="min-w-0 flex-1">{errorMsg}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => runOfflineInstantDeck()}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#4338CA] px-3 text-[11px] font-semibold text-white hover:bg-[#3730A3] whitespace-nowrap"
            >
              <Zap className="h-3 w-3" />
              <span>Offline Instant PPT</span>
            </button>
            <button type="button" onClick={() => setErrorMsg('')} aria-label="Dismiss error">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
      {statusMsg && !errorMsg && (
        <div className="sz-no-print flex items-center justify-between gap-3 rounded-xl border border-[#E5E8F0] bg-white px-4 py-2.5 text-xs text-[#334155] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#CBD5E1]">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')} aria-label="Dismiss notice">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3-Pane Studio Workbench */}
      <div className="sz-no-print grid grid-cols-1 gap-5 xl:grid-cols-[208px_minmax(0,1fr)_328px]">
        {/* Left Pane: Slide Filmstrip */}
        <aside className="flex flex-col rounded-2xl border border-[#E5E8F0] bg-white p-3 dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
            <h2 className="text-xs font-semibold text-[#111827] dark:text-white">
              Slides <span className="font-mono font-normal tabular-nums text-[#64748B]">({deck.slides.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#4338CA] px-2.5 text-[11px] font-semibold text-white hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1]"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
          </div>

          {showAddMenu && (
            <div className="mb-3 grid grid-cols-2 gap-1 border-b border-[#E5E8F0] pb-3 dark:border-[#232A3E]">
              {PPT_LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleAddSlide(opt.id)}
                  className="min-h-[30px] truncate rounded-md border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#334155] hover:border-[#4338CA] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-2.5 overflow-x-auto pb-1 xl:max-h-[640px] xl:flex-col xl:overflow-x-hidden xl:overflow-y-auto xl:pr-0.5">
            {deck.slides.map((s, idx) => {
              const selected = idx === safeIndex;
              return (
                <div
                  key={s.id}
                  className={`group shrink-0 w-[164px] xl:w-full rounded-xl border p-1.5 transition-colors ${
                    selected
                      ? 'border-[#4338CA] bg-[#EEF2FF]/70 dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                      : 'border-[#E5E8F0] bg-[#F6F7FB] hover:border-[#94A3B8] dark:border-[#232A3E] dark:bg-[#0B0E17]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="block w-full overflow-hidden rounded-lg border border-black/10 text-left dark:border-white/10"
                    aria-label={`Select slide ${idx + 1}: ${s.title}`}
                  >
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
                  </button>
                  <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                    <span className="truncate font-mono text-[11px] tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
                      {String(idx + 1).padStart(2, '0')} · {s.title}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveSlide(idx, -1)}
                        title="Move up"
                        className="rounded p-0.5 text-[#64748B] hover:text-[#111827] disabled:opacity-30 dark:hover:text-white"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === deck.slides.length - 1}
                        onClick={() => handleMoveSlide(idx, 1)}
                        title="Move down"
                        className="rounded p-0.5 text-[#64748B] hover:text-[#111827] disabled:opacity-30 dark:hover:text-white"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateSlide(idx)}
                        title="Duplicate slide"
                        className="rounded p-0.5 text-[#64748B] hover:text-[#111827] dark:hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={deck.slides.length <= 1}
                        onClick={() => handleDeleteSlide(idx)}
                        title="Delete slide"
                        className="rounded p-0.5 text-[#64748B] hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Pane: Stage + Edit Command + Speaker Notes */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-[#E5E8F0] bg-white p-3.5 sm:p-4 dark:border-[#232A3E] dark:bg-[#131724]">
            {/* Stage Toolbar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  aria-label="Previous slide"
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] hover:border-[#4338CA] disabled:opacity-40 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[68px] text-center font-mono text-xs font-semibold tabular-nums text-[#111827] dark:text-white">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(deck.slides.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  disabled={safeIndex >= deck.slides.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(deck.slides.length - 1, i + 1))}
                  aria-label="Next slide"
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] hover:border-[#4338CA] disabled:opacity-40 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  title="Undo"
                  className="ml-1 inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] hover:border-[#4338CA] disabled:opacity-35 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={redoStack.length === 0}
                  onClick={handleRedo}
                  title="Redo"
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] hover:border-[#4338CA] disabled:opacity-35 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStageViewMode((m) => (m === 'single' ? 'grid' : 'single'))}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap ${
                    stageViewMode === 'grid'
                      ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#1E2240] dark:text-[#C7D2FE]'
                      : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] hover:border-[#4338CA] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>{stageViewMode === 'grid' ? 'Single Slide' : 'All Slides'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => slideImageInputRef.current?.click()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#334155] hover:border-[#4338CA] hover:text-[#111827] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                  <span>{activeSlide?.imageDataUrl ? 'Replace Photo' : 'Add Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPresenting(true)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#334155] hover:border-[#4338CA] hover:text-[#111827] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                  <span>Full Show</span>
                </button>
              </div>
            </div>

            {/* Dominant Live Slide Preview or All-Slides Grid */}
            {stageViewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {deck.slides.map((s, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx);
                        setStageViewMode('single');
                      }}
                      className={`group flex flex-col gap-1.5 rounded-xl border p-2 text-left transition-colors ${
                        isActive
                          ? 'border-[#4338CA] bg-[#EEF2FF]/60 dark:border-[#6366F1] dark:bg-[#1E2240]/60'
                          : 'border-[#E5E8F0] bg-[#F6F7FB] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17]'
                      }`}
                    >
                      <div className="w-full overflow-hidden rounded-lg border border-[#DDE2EE] dark:border-[#263147]">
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
                      <p className="truncate px-0.5 text-xs font-medium text-[#111827] dark:text-white">
                        <span className="mr-1.5 font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {s.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[920px] overflow-hidden rounded-xl border border-[#DDE2EE] dark:border-[#263147]">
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
                    animateKey={`${activeSlide.id}-${safeIndex}`}
                    onRequestImageUpload={() => slideImageInputRef.current?.click()}
                  />
                )}
              </div>
            )}
          </div>

          {/* Command-Based Edit & 1-Click Polish Bar */}
          <div className="space-y-2.5 rounded-2xl border border-[#E5E8F0] bg-white p-3.5 dark:border-[#232A3E] dark:bg-[#131724]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleApplyEditCommand();
              }}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <input
                type="text"
                value={editCommand}
                onChange={(e) => setEditCommand(e.target.value)}
                placeholder="Fast edit: 'Is slide ko behtar banao', 'Table jodo', 'Hindi mein translate karo', 'Dark theme karo'"
                className="min-h-[40px] flex-1 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-xs sm:text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
              />
              <button
                type="submit"
                disabled={isEditing || isGenerating || !editCommand.trim()}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#4338CA] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#6366F1]"
              >
                {isEditing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>Apply Edit</span>
              </button>
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">Quick polish:</span>
              <button
                type="button"
                disabled={isEditing || isGenerating}
                onClick={() =>
                  void handleApplyEditCommand(
                    'Polish and upgrade the entire PPT: sharper insight-driven titles, crisp "Bold Label: detail" bullets with real facts, varied layouts (stats/comparison/table/timeline), and a strong conclusion.',
                    'deck'
                  )
                }
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#4338CA]/35 bg-[#EEF2FF] px-2.5 text-[11px] font-semibold text-[#3730A3] hover:border-[#4338CA] disabled:opacity-50 whitespace-nowrap dark:border-[#6366F1]/40 dark:bg-[#1E2240] dark:text-[#C7D2FE]"
              >
                <Wand2 className="h-3 w-3" />
                <span>Polish Poori PPT</span>
              </button>
              <button
                type="button"
                disabled={isEditing || isGenerating}
                onClick={() =>
                  void handleApplyEditCommand(
                    'Is slide ko aur impactful, sharp aur professional banao real facts aur "Bold Label: detail" bullets ke saath.',
                    'slide'
                  )
                }
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-[11px] font-medium text-[#334155] hover:border-[#4338CA] disabled:opacity-50 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
              >
                <Zap className="h-3 w-3 text-[#4338CA] dark:text-[#818CF8]" />
                <span>Is Slide ko Upgrade Karo</span>
              </button>
              <button
                type="button"
                disabled={isEditing || isGenerating}
                onClick={() =>
                  void handleApplyEditCommand(
                    'Add 1 punchy stats slide with 4 real factual numbers/percentages related to this presentation topic.',
                    'deck'
                  )
                }
                className="inline-flex min-h-[30px] items-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-[11px] font-medium text-[#334155] hover:border-[#4338CA] disabled:opacity-50 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
              >
                + Stats Slide
              </button>
              <button
                type="button"
                disabled={isEditing || isGenerating}
                onClick={() =>
                  void handleApplyEditCommand(
                    'Shorten and tighten every bullet across the deck to max 10 crisp words in "Bold Label: detail" style.',
                    'deck'
                  )
                }
                className="inline-flex min-h-[30px] items-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-[11px] font-medium text-[#334155] hover:border-[#4338CA] disabled:opacity-50 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
              >
                Short &amp; Crisp
              </button>
            </div>
          </div>

          {/* Speaker Notes */}
          <div className="rounded-2xl border border-[#E5E8F0] bg-white p-3.5 dark:border-[#232A3E] dark:bg-[#131724]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="ppt-speaker-notes"
                className="text-xs font-semibold text-[#111827] dark:text-white"
              >
                Speaker Notes · Slide {String(safeIndex + 1).padStart(2, '0')}
              </label>
              <button
                type="button"
                onClick={toggleReadNotes}
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#334155] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
              >
                {isReadingNotes ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />}
                <span>{isReadingNotes ? 'Stop' : 'Read Aloud'}</span>
              </button>
            </div>
            <textarea
              id="ppt-speaker-notes"
              rows={2}
              value={activeSlide?.speakerNotes || ''}
              onChange={(e) => updateActiveSlide((s) => ({ ...s, speakerNotes: e.target.value }))}
              placeholder="Presentation dete waqt bolne wale notes yahan likhein (PPTX export mein bhi save hote hain)..."
              className="w-full resize-y rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs leading-relaxed text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            />
          </div>
        </div>

        {/* Right Pane: Inspector (Content / Design / Saved) */}
        <aside className="flex flex-col rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
            {(
              [
                { id: 'content', label: 'Content' },
                { id: 'design', label: 'Design' },
                { id: 'saved', label: `Saved (${savedDecks.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInspectorTab(tab.id)}
                className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  inspectorTab === tab.id
                    ? 'bg-white text-[#4338CA] shadow-2xs dark:bg-[#1C2235] dark:text-[#A5B4FC]'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-0.5 xl:max-h-[640px]">
            {inspectorTab === 'content' && activeSlide && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                    Slide Layout
                  </label>
                  <select
                    value={activeSlide.layout}
                    onChange={(e) => handleChangeSlideLayout(e.target.value as PptSlideLayout)}
                    className="min-h-[38px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    {PPT_LAYOUT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                    Section Kicker
                  </label>
                  <input
                    type="text"
                    value={activeSlide.kicker || ''}
                    onChange={(e) => updateActiveSlide((s) => ({ ...s, kicker: e.target.value }))}
                    className="min-h-[36px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                    Title
                  </label>
                  <textarea
                    rows={2}
                    value={activeSlide.title}
                    onChange={(e) => updateActiveSlide((s) => ({ ...s, title: e.target.value }))}
                    className="w-full resize-none rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  />
                </div>

                {(activeSlide.layout === 'title' ||
                  activeSlide.layout === 'bullets' ||
                  activeSlide.layout === 'conclusion') && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Subtitle
                    </label>
                    <textarea
                      rows={2}
                      value={activeSlide.subtitle || ''}
                      onChange={(e) => updateActiveSlide((s) => ({ ...s, subtitle: e.target.value }))}
                      className="w-full resize-none rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>
                )}

                {/* Bullets Editor */}
                {(activeSlide.layout === 'bullets' ||
                  activeSlide.layout === 'image_split' ||
                  activeSlide.layout === 'conclusion') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Bullet Points
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveSlide((s) => ({ ...s, bullets: [...(s.bullets || []), 'Naya point'] }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] dark:text-[#A5B4FC]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add</span>
                      </button>
                    </div>
                    {(activeSlide.bullets || []).map((b, bi) => (
                      <div key={bi} className="flex items-start gap-1.5">
                        <textarea
                          rows={2}
                          value={b}
                          onChange={(e) =>
                            updateActiveSlide((s) => ({
                              ...s,
                              bullets: (s.bullets || []).map((item, i) => (i === bi ? e.target.value : item)),
                            }))
                          }
                          className="flex-1 resize-none rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveSlide((s) => ({
                              ...s,
                              bullets: (s.bullets || []).filter((_, i) => i !== bi),
                            }))
                          }
                          aria-label="Remove bullet"
                          className="mt-1 rounded p-1 text-[#64748B] hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Two Column / Comparison Editor */}
                {(activeSlide.layout === 'two_column' || activeSlide.layout === 'comparison') && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Left Heading
                      </label>
                      <input
                        type="text"
                        value={activeSlide.leftTitle || ''}
                        onChange={(e) => updateActiveSlide((s) => ({ ...s, leftTitle: e.target.value }))}
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                      <textarea
                        rows={4}
                        value={(activeSlide.leftBullets || []).join('\n')}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({
                            ...s,
                            leftBullets: e.target.value.split('\n'),
                          }))
                        }
                        placeholder="Har line ek bullet point"
                        className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Right Heading
                      </label>
                      <input
                        type="text"
                        value={activeSlide.rightTitle || ''}
                        onChange={(e) => updateActiveSlide((s) => ({ ...s, rightTitle: e.target.value }))}
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                      <textarea
                        rows={4}
                        value={(activeSlide.rightBullets || []).join('\n')}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({
                            ...s,
                            rightBullets: e.target.value.split('\n'),
                          }))
                        }
                        placeholder="Har line ek bullet point"
                        className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                    </div>
                  </div>
                )}

                {/* Stats Editor */}
                {activeSlide.layout === 'stats' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Metrics (max 4)
                      </span>
                      {(activeSlide.stats?.length || 0) < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveSlide((s) => ({
                              ...s,
                              stats: [...(s.stats || []), { value: '100%', label: 'New Metric', note: '' }],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] dark:text-[#A5B4FC]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                    {(activeSlide.stats || []).map((st, si) => (
                      <div key={si} className="space-y-1.5 border-t border-[#E5E8F0] pt-2.5 first:border-t-0 first:pt-0 dark:border-[#232A3E]">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={st.value}
                            placeholder="Value"
                            onChange={(e) =>
                              updateActiveSlide((s) => ({
                                ...s,
                                stats: (s.stats || []).map((x, i) => (i === si ? { ...x, value: e.target.value } : x)),
                              }))
                            }
                            className="min-h-[32px] w-24 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 font-mono text-xs font-semibold text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                          />
                          <input
                            type="text"
                            value={st.label}
                            placeholder="Label"
                            onChange={(e) =>
                              updateActiveSlide((s) => ({
                                ...s,
                                stats: (s.stats || []).map((x, i) => (i === si ? { ...x, label: e.target.value } : x)),
                              }))
                            }
                            className="min-h-[32px] flex-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveSlide((s) => ({
                                ...s,
                                stats: (s.stats || []).filter((_, i) => i !== si),
                              }))
                            }
                            aria-label="Remove metric"
                            className="rounded p-1 text-[#64748B] hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={st.note || ''}
                          placeholder="Short context note"
                          onChange={(e) =>
                            updateActiveSlide((s) => ({
                              ...s,
                              stats: (s.stats || []).map((x, i) => (i === si ? { ...x, note: e.target.value } : x)),
                            }))
                          }
                          className="min-h-[30px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Timeline Editor */}
                {activeSlide.layout === 'timeline' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Steps (max 5)
                      </span>
                      {(activeSlide.steps?.length || 0) < 5 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveSlide((s) => ({
                              ...s,
                              steps: [
                                ...(s.steps || []),
                                {
                                  step: String((s.steps?.length || 0) + 1).padStart(2, '0'),
                                  title: 'Next Step',
                                  detail: 'Short description',
                                },
                              ],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] dark:text-[#A5B4FC]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                    {(activeSlide.steps || []).map((st, si) => (
                      <div key={si} className="space-y-1.5 border-t border-[#E5E8F0] pt-2.5 first:border-t-0 first:pt-0 dark:border-[#232A3E]">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={st.step}
                            onChange={(e) =>
                              updateActiveSlide((s) => ({
                                ...s,
                                steps: (s.steps || []).map((x, i) => (i === si ? { ...x, step: e.target.value } : x)),
                              }))
                            }
                            className="min-h-[32px] w-14 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-center font-mono text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                          />
                          <input
                            type="text"
                            value={st.title}
                            onChange={(e) =>
                              updateActiveSlide((s) => ({
                                ...s,
                                steps: (s.steps || []).map((x, i) => (i === si ? { ...x, title: e.target.value } : x)),
                              }))
                            }
                            className="min-h-[32px] flex-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveSlide((s) => ({
                                ...s,
                                steps: (s.steps || []).filter((_, i) => i !== si),
                              }))
                            }
                            aria-label="Remove step"
                            className="rounded p-1 text-[#64748B] hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={st.detail}
                          onChange={(e) =>
                            updateActiveSlide((s) => ({
                              ...s,
                              steps: (s.steps || []).map((x, i) => (i === si ? { ...x, detail: e.target.value } : x)),
                            }))
                          }
                          className="min-h-[30px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Table Editor */}
                {activeSlide.layout === 'table' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Table (comma / | separated)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveSlide((s) => {
                            const cols = Math.max(2, s.tableHeaders?.length || 3);
                            return {
                              ...s,
                              tableRows: [...(s.tableRows || []), Array(cols).fill('—')],
                            };
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] dark:text-[#A5B4FC]"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Row</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={(activeSlide.tableHeaders || []).join(' | ')}
                      onChange={(e) =>
                        updateActiveSlide((s) => ({
                          ...s,
                          tableHeaders: e.target.value.split('|').map((v) => v.trim()),
                        }))
                      }
                      placeholder="Col 1 | Col 2 | Col 3"
                      className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-semibold text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                    <textarea
                      rows={5}
                      value={(activeSlide.tableRows || []).map((r) => r.join(' | ')).join('\n')}
                      onChange={(e) =>
                        updateActiveSlide((s) => ({
                          ...s,
                          tableRows: e.target.value
                            .split('\n')
                            .map((line) => line.split('|').map((v) => v.trim())),
                        }))
                      }
                      placeholder="Har line ek row, columns '|' se alag karein"
                      className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-2 font-mono text-[11px] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>
                )}

                {/* Quote Editor */}
                {activeSlide.layout === 'quote' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Quote Text
                      </label>
                      <textarea
                        rows={3}
                        value={activeSlide.quoteText || ''}
                        onChange={(e) => updateActiveSlide((s) => ({ ...s, quoteText: e.target.value }))}
                        className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Attribution / Author
                      </label>
                      <input
                        type="text"
                        value={activeSlide.quoteAuthor || ''}
                        onChange={(e) => updateActiveSlide((s) => ({ ...s, quoteAuthor: e.target.value }))}
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                    </div>
                  </div>
                )}

                {/* Visual Split Controls */}
                {activeSlide.layout === 'image_split' && (
                  <div className="space-y-2.5 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => slideImageInputRef.current?.click()}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        <ImagePlus className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                        <span>{activeSlide.imageDataUrl ? 'Change Image' : 'Upload Image'}</span>
                      </button>
                      {activeSlide.imageDataUrl && (
                        <button
                          type="button"
                          onClick={() => updateActiveSlide((s) => ({ ...s, imageDataUrl: undefined }))}
                          className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#E5E8F0] px-2.5 text-xs text-red-600 hover:bg-red-50 dark:border-[#232A3E] dark:hover:bg-red-950/30"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {!activeSlide.imageDataUrl && (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                          Vector Icon
                        </label>
                        <select
                          value={activeSlide.visualIcon || 'lightbulb'}
                          onChange={(e) => updateActiveSlide((s) => ({ ...s, visualIcon: e.target.value }))}
                          className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        >
                          {PPT_VISUAL_ICON_KEYS.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                        Visual Caption
                      </label>
                      <input
                        type="text"
                        value={activeSlide.visualCaption || ''}
                        onChange={(e) => updateActiveSlide((s) => ({ ...s, visualCaption: e.target.value }))}
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {inspectorTab === 'design' && (
              <>
                <div>
                  <p className="mb-2 text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                    Presentation Theme
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {PPT_THEMES.map((th) => {
                      const sw = THEME_SWATCH_CLASSES[th.id];
                      const active = deck.themeId === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => {
                            setThemeId(th.id);
                            pushDeck({ ...deck, themeId: th.id });
                          }}
                          className={`rounded-xl border p-2 text-left transition-colors ${
                            active
                              ? 'border-[#4338CA] bg-[#EEF2FF]/70 dark:border-[#6366F1] dark:bg-[#6366F1]/15'
                              : 'border-[#E5E8F0] bg-[#F6F7FB] hover:border-[#94A3B8] dark:border-[#232A3E] dark:bg-[#0B0E17]'
                          }`}
                        >
                          <div className="flex h-6 overflow-hidden rounded-md border border-black/10 dark:border-white/10">
                            <div className={`w-1/2 ${sw.cover}`} />
                            <div className={`w-1/3 ${sw.body}`} />
                            <div className={`w-1/6 ${sw.accent}`} />
                          </div>
                          <span className="mt-1.5 block truncate text-[11px] font-semibold text-[#111827] dark:text-white">
                            {th.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Aspect Ratio
                    </label>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#F1F3F9] p-0.5 dark:bg-[#0B0E17]">
                      {(['16:9', '4:3'] as const).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => pushDeck({ ...deck, aspectRatio: ratio })}
                          className={`min-h-[32px] rounded-md font-mono text-xs font-semibold tabular-nums ${
                            deck.aspectRatio === ratio
                              ? 'bg-white text-[#4338CA] shadow-2xs dark:bg-[#1C2235] dark:text-[#A5B4FC]'
                              : 'text-[#525B6D] dark:text-[#94A3B8]'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Transition
                    </label>
                    <select
                      value={deck.transition}
                      onChange={(e) => setDeck((prev) => ({ ...prev, transition: e.target.value as PptTransition }))}
                      className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      {PPT_TRANSITION_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Deck File Title
                    </label>
                    <input
                      type="text"
                      value={deck.title}
                      onChange={(e) => setDeck((prev) => ({ ...prev, title: e.target.value }))}
                      className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Presenter / Author
                    </label>
                    <input
                      type="text"
                      value={deck.author}
                      onChange={(e) => {
                        setAuthor(e.target.value);
                        setDeck((prev) => ({ ...prev, author: e.target.value }));
                      }}
                      className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Audience
                    </label>
                    <input
                      type="text"
                      value={audience}
                      onChange={(e) => {
                        setAudience(e.target.value);
                        setDeck((prev) => ({ ...prev, audience: e.target.value }));
                      }}
                      className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                      Footer Text
                    </label>
                    <input
                      type="text"
                      value={deck.footerText}
                      onChange={(e) => setDeck((prev) => ({ ...prev, footerText: e.target.value }))}
                      className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                  <label className="flex cursor-pointer items-center justify-between text-xs text-[#334155] dark:text-[#CBD5E1]">
                    <span>Show Slide Numbers</span>
                    <input
                      type="checkbox"
                      checked={deck.showSlideNumbers}
                      onChange={(e) => setDeck((prev) => ({ ...prev, showSlideNumbers: e.target.checked }))}
                      className="h-4 w-4 accent-[#4338CA]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between text-xs text-[#334155] dark:text-[#CBD5E1]">
                    <span>Show Footer</span>
                    <input
                      type="checkbox"
                      checked={deck.showFooter}
                      onChange={(e) => setDeck((prev) => ({ ...prev, showFooter: e.target.checked }))}
                      className="h-4 w-4 accent-[#4338CA]"
                    />
                  </label>
                </div>
              </>
            )}

            {inspectorTab === 'saved' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const blank = createStarterDeck();
                      blank.title = 'New Presentation';
                      blank.slides = [createDefaultSlide('title', 1), createDefaultSlide('bullets', 2)];
                      pushDeck(blank);
                      setActiveIndex(0);
                      setInspectorTab('content');
                      setStatusMsg('Nayi blank PPT shuru ki gayi.');
                    }}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                    <span>Blank Deck</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyMarkdown()}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    {copiedMd ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />}
                    <span>{copiedMd ? 'Copied!' : 'Copy Outline'}</span>
                  </button>
                </div>

                {savedDecks.length === 0 ? (
                  <p className="py-8 text-center text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                    Abhi koi PPT saved nahi hai. Upar <strong>Save</strong> dabakar apni presentation offline safe rakhein.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E8F0] dark:divide-[#232A3E]">
                    {savedDecks.map((d) => (
                      <div key={d.id} className="flex items-start justify-between gap-2 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            pushDeck(d);
                            setThemeId(d.themeId);
                            setLanguage(d.language);
                            setActiveIndex(0);
                            setStatusMsg(`"${d.title}" load ho gayi.`);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-semibold text-[#111827] hover:text-[#4338CA] dark:text-white dark:hover:text-[#A5B4FC]">
                            {d.title}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                            {d.slides.length} slides · {d.language}
                          </p>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              pushDeck(d);
                              setThemeId(d.themeId);
                              setLanguage(d.language);
                              setActiveIndex(0);
                              setIsPresenting(true);
                            }}
                            title="Show Slideshow"
                            aria-label={`Show ${d.title}`}
                            className="rounded p-1.5 text-[#4338CA] hover:bg-[#EEF2FF] dark:text-[#818CF8] dark:hover:bg-[#1E2240]"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              pushDeck(d);
                              setThemeId(d.themeId);
                              setLanguage(d.language);
                              setActiveIndex(0);
                              setShowShareModal(true);
                            }}
                            title="Share Presentation"
                            aria-label={`Share ${d.title}`}
                            className="rounded p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#4338CA] dark:text-[#94A3B8] dark:hover:bg-[#1E2240]"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedDeck(d.id)}
                            aria-label={`Delete ${d.title}`}
                            className="rounded p-1.5 text-[#64748B] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Full-Screen Interactive Slideshow Presenter */}
      {isPresenting && (
        <PptPresenterOverlay
          deck={deck}
          activeIndex={safeIndex}
          onChangeIndex={setActiveIndex}
          onExit={() => setIsPresenting(false)}
          onOpenShare={() => {
            setIsPresenting(false);
            setShowShareModal(true);
          }}
        />
      )}

      {/* Share Presentation Modal */}
      {showShareModal && (
        <PptShareModal
          deck={deck}
          isOnline={isOnline}
          onClose={() => setShowShareModal(false)}
          onPreviewShared={
            onOpenShowcaseViewer
              ? (d) => {
                  setShowShareModal(false);
                  onOpenShowcaseViewer(d);
                }
              : undefined
          }
        />
      )}

      {/* Print-Only PDF Deck Sheet */}
      <div id="sz-printable-ppt" className="hidden print:block">
        {deck.slides.map((s, idx) => (
          <div key={`print-${s.id}`} className="sz-ppt-print-page">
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
        ))}
      </div>
    </div>
  );
}
