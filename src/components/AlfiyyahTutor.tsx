import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  HelpCircle,
  Loader2,
  Printer,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppMode } from '../types';
import {
  ALFIYYAH_CHAPTERS,
  ALFIYYAH_VOLUMES,
  AlfiyyahChapterEntry,
  findMatchingChapters,
  getVolumeByPart,
  OFFLINE_EXAM_BAYT_NOTES,
  OfflineExamBaytNote,
} from '../utils/alfiyyahIndex';
import { speakText, stopSpeaking } from '../utils/speech';
import { MessageContent } from './MessageContent';
import { SearchGuideCharacter } from './SearchGuideCharacter';

const ALFIYYAH_SAVED_KEY = 'smart-zone-alfiyyah-lessons-v1';

export interface AlfiyyahPrefillRequest {
  id: number;
  query: string;
  part?: 1 | 2 | 3 | 4 | 'auto';
  pageNumber?: number;
  autoTeach?: boolean;
}

interface AlfiyyahTutorProps {
  programMode: AppMode;
  isOnline: boolean;
  prefillRequest?: AlfiyyahPrefillRequest | null;
}

type FocusMode = 'full_exam' | 'tarkib_only' | 'ikhtilaf_only' | 'shawahid_only' | 'viva_qa';
type OutputLanguage = 'hinglish' | 'urdu' | 'arabic_urdu' | 'english';

interface DoubtTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface SavedAlfiyyahLesson {
  id: string;
  part: 1 | 2 | 3 | 4;
  pageNumber: number;
  chapterTitle: string;
  query: string;
  lessonMarkdown: string;
  savedAt: string;
}

function loadSavedLessons(): SavedAlfiyyahLesson[] {
  try {
    const raw = localStorage.getItem(ALFIYYAH_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function saveLessonsToStorage(items: SavedAlfiyyahLesson[]) {
  try {
    localStorage.setItem(ALFIYYAH_SAVED_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // ignore quota error
  }
}

function offlineNoteToMarkdown(note: OfflineExamBaytNote): string {
  return [
    `# Jild ${note.part} · Page ${note.bookPage} — ${note.chapter}`,
    '',
    note.baytArabic,
    '',
    `## 1. Lafzi aur Ba-Muhawara Tarjama`,
    `**Lafzi:** ${note.lafziTarjama}`,
    '',
    `**Ba-Muhawara:** ${note.bamuhawaraMeaning}`,
    '',
    `## 2. Asl Nahwi / Sarfi Qa’idah aur Shurut`,
    note.aslQaidah,
    '',
    `## 3. Mukammal Tarkib aur I’rab`,
    note.tarkibIrab,
    '',
    `## 4. Ikhtilafat (Basri vs. Kufi) aur Shawahid`,
    note.ikhtilafatAndShawahid,
    '',
    `## 5. Exam Questions & Viva Practice`,
    ...note.examQuestions.map((q) => `- ${q}`),
  ].join('\n');
}

const FOCUS_OPTIONS: { id: FocusMode; label: string }[] = [
  { id: 'full_exam', label: 'Full Exam Lecture' },
  { id: 'tarkib_only', label: 'Tarkib & I’rab' },
  { id: 'ikhtilaf_only', label: 'Basri / Kufi Ikhtilaf' },
  { id: 'shawahid_only', label: 'Shahid Breakdown' },
  { id: 'viva_qa', label: 'Viva / Exam Q&A' },
];

const LANGUAGE_OPTIONS: { id: OutputLanguage; label: string }[] = [
  { id: 'hinglish', label: 'Hinglish / Easy Urdu' },
  { id: 'urdu', label: 'Roman Urdu' },
  { id: 'arabic_urdu', label: 'Arabic + Urdu (اردو)' },
  { id: 'english', label: 'Academic English' },
];

export function AlfiyyahTutor({
  programMode,
  isOnline,
  prefillRequest,
}: AlfiyyahTutorProps) {
  const [selectedPart, setSelectedPart] = useState<1 | 2 | 3 | 4 | 'auto'>(1);
  const [pageNumberInput, setPageNumberInput] = useState<string>('13');
  const [baytQuery, setBaytQuery] = useState<string>(
    'كَلاَمُنَا لَفْظٌ مُفِيدٌ كَاسْتَقِمْ ... وَاسْمٌ وَفِعْلٌ ثُمَّ حَرْفٌ الْكَلِمْ'
  );
  const [focusMode, setFocusMode] = useState<FocusMode>('full_exam');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('hinglish');

  const [chapterSearch, setChapterSearch] = useState<string>('');
  const [showPdfPreview, setShowPdfPreview] = useState<boolean>(false);
  const [activeViewerPart, setActiveViewerPart] = useState<1 | 2 | 3 | 4>(1);
  const [activeViewerPage, setActiveViewerPage] = useState<number>(13);

  const [isTeaching, setIsTeaching] = useState<boolean>(false);
  const [teachError, setTeachError] = useState<string>('');
  const [activeLesson, setActiveLesson] = useState<{
    part: 1 | 2 | 3 | 4;
    pageNumber: number;
    pdfStartPage: number;
    pdfEndPage: number;
    chapterTitle: string;
    query: string;
    lessonMarkdown: string;
  } | null>(() => {
    const starter = OFFLINE_EXAM_BAYT_NOTES[0];
    return {
      part: starter.part,
      pageNumber: starter.bookPage,
      pdfStartPage: starter.bookPage,
      pdfEndPage: starter.bookPage + 2,
      chapterTitle: starter.chapter,
      query: starter.baytArabic,
      lessonMarkdown: offlineNoteToMarkdown(starter),
    };
  });

  const [doubtHistory, setDoubtHistory] = useState<DoubtTurn[]>([]);
  const [doubtInput, setDoubtInput] = useState<string>('');
  const [isAnsweringDoubt, setIsAnsweringDoubt] = useState<boolean>(false);
  const [doubtError, setDoubtError] = useState<string>('');

  const [copiedLesson, setCopiedLesson] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [savedLessons, setSavedLessons] = useState<SavedAlfiyyahLesson[]>(() =>
    loadSavedLessons()
  );
  const [showSavedDrawer, setShowSavedDrawer] = useState<boolean>(false);

  const lastPrefillIdRef = useRef<number>(0);

  const filteredChapters = useMemo(() => {
    const partFilter = selectedPart === 'auto' ? undefined : selectedPart;
    return findMatchingChapters(chapterSearch, partFilter);
  }, [chapterSearch, selectedPart]);

  const activeVolumeMeta = useMemo(
    () => getVolumeByPart(selectedPart === 'auto' ? activeViewerPart : selectedPart),
    [selectedPart, activeViewerPart]
  );

  const findOfflineNoteFallback = useCallback(
    (q: string, part: 1 | 2 | 3 | 4 | 'auto', pageNum: number): OfflineExamBaytNote | null => {
      const lowered = q.toLowerCase();
      const byKeyword = OFFLINE_EXAM_BAYT_NOTES.find(
        (n) =>
          (lowered &&
            (n.baytArabic.includes(q.trim()) ||
              n.chapter.toLowerCase().includes(lowered) ||
              n.aslQaidah.toLowerCase().includes(lowered))) ||
          (part !== 'auto' && n.part === part && pageNum > 0 && Math.abs(n.bookPage - pageNum) <= 5)
      );
      return byKeyword || null;
    },
    []
  );

  const handleStartTeach = useCallback(
    async (override?: {
      part?: 1 | 2 | 3 | 4 | 'auto';
      pageNumber?: number;
      query?: string;
    }) => {
      const targetPart = override?.part ?? selectedPart;
      const targetPage =
        override?.pageNumber !== undefined
          ? override.pageNumber
          : Number(pageNumberInput) || 0;
      const targetQuery = (override?.query ?? baytQuery).trim();

      if (!targetQuery && (!targetPage || targetPage < 1)) {
        setTeachError('Pehle koi She’r (Bayt), Shahid, Bab ya Page number likhein.');
        return;
      }

      setTeachError('');
      setDoubtError('');

      if (programMode === 'offline' || !isOnline) {
        const offlineMatch = findOfflineNoteFallback(targetQuery, targetPart, targetPage);
        if (offlineMatch) {
          setActiveLesson({
            part: offlineMatch.part,
            pageNumber: offlineMatch.bookPage,
            pdfStartPage: offlineMatch.bookPage,
            pdfEndPage: offlineMatch.bookPage + 2,
            chapterTitle: `${offlineMatch.chapter} (Offline Exam Note)`,
            query: targetQuery || offlineMatch.baytArabic,
            lessonMarkdown: offlineNoteToMarkdown(offlineMatch),
          });
          setActiveViewerPart(offlineMatch.part);
          setActiveViewerPage(offlineMatch.bookPage);
          setDoubtHistory([]);
          return;
        }
        const resolvedP: 1 | 2 | 3 | 4 = targetPart === 'auto' ? 1 : targetPart;
        const resolvedPg = targetPage > 0 ? targetPage : 13;
        setActiveViewerPart(resolvedP);
        setActiveViewerPage(resolvedPg);
        setShowPdfPreview(true);
        setTeachError(
          'Aap abhi Offline hain — isliye mainne kitab ka PDF Page Preview khol diya hai. Custom AI She’r breakdown aur Doubt-Clearing ke liye Online Program chunein.'
        );
        return;
      }

      setIsTeaching(true);
      try {
        const res = await fetch('/api/alfiyyah/teach', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            part: targetPart,
            pageNumber: targetPage > 0 ? targetPage : undefined,
            baytOrQuery: targetQuery,
            outputLanguage,
            focusMode,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Lecture taiyaar nahi ho paya.');
        }

        const resolvedPart: 1 | 2 | 3 | 4 =
          data.part === 2 || data.part === 3 || data.part === 4 ? data.part : 1;
        const resolvedPage = Number(data.pageNumber || 1);

        setActiveLesson({
          part: resolvedPart,
          pageNumber: resolvedPage,
          pdfStartPage: Number(data.pdfStartPage || resolvedPage),
          pdfEndPage: Number(data.pdfEndPage || resolvedPage),
          chapterTitle: String(data.chapterTitle || `Jild ${resolvedPart} · Page ${resolvedPage}`),
          query: targetQuery || `Jild ${resolvedPart} Page ${resolvedPage}`,
          lessonMarkdown: String(data.lessonMarkdown || ''),
        });
        setActiveViewerPart(resolvedPart);
        setActiveViewerPage(resolvedPage);
        setDoubtHistory([]);
      } catch (err) {
        setTeachError(
          err instanceof Error ? err.message : 'Alfiyyah lesson fetch karne mein error aaya.'
        );
      } finally {
        setIsTeaching(false);
      }
    },
    [
      baytQuery,
      findOfflineNoteFallback,
      focusMode,
      isOnline,
      outputLanguage,
      pageNumberInput,
      programMode,
      selectedPart,
    ]
  );

  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastPrefillIdRef.current) return;
    lastPrefillIdRef.current = prefillRequest.id;
    const nextPart = prefillRequest.part || 'auto';
    const nextPage = prefillRequest.pageNumber ? String(prefillRequest.pageNumber) : '';
    setSelectedPart(nextPart);
    setPageNumberInput(nextPage);
    if (prefillRequest.query) {
      setBaytQuery(prefillRequest.query);
    }
    if (prefillRequest.autoTeach) {
      void handleStartTeach({
        part: nextPart,
        pageNumber: prefillRequest.pageNumber || 0,
        query: prefillRequest.query,
      });
    }
  }, [handleStartTeach, prefillRequest]);

  const handleSelectChapter = (chap: AlfiyyahChapterEntry) => {
    setSelectedPart(chap.part);
    setPageNumberInput(String(chap.bookPage));
    setBaytQuery(chap.sampleBaytArabic);
    setActiveViewerPart(chap.part);
    setActiveViewerPage(chap.bookPage);
    if (programMode === 'online' && isOnline) {
      void handleStartTeach({
        part: chap.part,
        pageNumber: chap.bookPage,
        query: chap.sampleBaytArabic,
      });
    } else {
      const offlineNote = OFFLINE_EXAM_BAYT_NOTES.find(
        (n) => n.part === chap.part && Math.abs(n.bookPage - chap.bookPage) <= 3
      );
      if (offlineNote) {
        setActiveLesson({
          part: offlineNote.part,
          pageNumber: offlineNote.bookPage,
          pdfStartPage: offlineNote.bookPage,
          pdfEndPage: offlineNote.bookPage + 2,
          chapterTitle: offlineNote.chapter,
          query: offlineNote.baytArabic,
          lessonMarkdown: offlineNoteToMarkdown(offlineNote),
        });
      }
    }
  };

  const handleAskDoubt = async (customPrompt?: string) => {
    const q = (customPrompt ?? doubtInput).trim();
    if (!q || isAnsweringDoubt || !activeLesson) return;

    if (programMode === 'offline' || !isOnline) {
      setDoubtError(
        'Follow-up Shakk/Doubt puchne ke liye upar se Online Program chunein.'
      );
      return;
    }

    setDoubtError('');
    if (!customPrompt) setDoubtInput('');

    const userTurn: DoubtTurn = {
      id: `d-u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    const nextHistory = [...doubtHistory, userTurn];
    setDoubtHistory(nextHistory);
    setIsAnsweringDoubt(true);

    try {
      const res = await fetch('/api/alfiyyah/doubt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          part: activeLesson.part,
          pageNumber: activeLesson.pageNumber,
          baytOrQuery: activeLesson.query,
          lessonMarkdown: activeLesson.lessonMarkdown,
          history: nextHistory.slice(-8).map((h) => ({ role: h.role, text: h.text })),
          doubtQuestion: q,
          outputLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Shakk clear karne mein error aaya.');
      }
      setDoubtHistory((prev) => [
        ...prev,
        {
          id: `d-m-${Date.now()}`,
          role: 'model',
          text: String(data.answer || ''),
        },
      ]);
    } catch (err) {
      setDoubtError(
        err instanceof Error ? err.message : 'Doubt answer karne mein dikkat aa gayi.'
      );
    } finally {
      setIsAnsweringDoubt(false);
    }
  };

  const isCurrentLessonSaved = useMemo(() => {
    if (!activeLesson) return false;
    return savedLessons.some(
      (s) =>
        s.part === activeLesson.part &&
        s.pageNumber === activeLesson.pageNumber &&
        s.query === activeLesson.query
    );
  }, [activeLesson, savedLessons]);

  const handleSaveCurrentLesson = () => {
    if (!activeLesson) return;
    if (isCurrentLessonSaved) return;
    const item: SavedAlfiyyahLesson = {
      id: `alf-${Date.now()}`,
      part: activeLesson.part,
      pageNumber: activeLesson.pageNumber,
      chapterTitle: activeLesson.chapterTitle,
      query: activeLesson.query,
      lessonMarkdown: activeLesson.lessonMarkdown,
      savedAt: new Date().toLocaleDateString('hi-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    const next = [item, ...savedLessons];
    setSavedLessons(next);
    saveLessonsToStorage(next);
  };

  const handleDeleteSavedLesson = (id: string) => {
    const next = savedLessons.filter((l) => l.id !== id);
    setSavedLessons(next);
    saveLessonsToStorage(next);
  };

  const handleCopyLesson = async () => {
    if (!activeLesson) return;
    try {
      await navigator.clipboard.writeText(activeLesson.lessonMarkdown);
      setCopiedLesson(true);
      setTimeout(() => setCopiedLesson(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleToggleSpeak = () => {
    if (!activeLesson) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakText(activeLesson.lessonMarkdown, 'hi-IN');
  };

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const viewerPdfSrc =
    programMode === 'online' && isOnline
      ? `/api/alfiyyah/page-pdf?part=${activeViewerPart}&page=${activeViewerPage}`
      : `${getVolumeByPart(activeViewerPart).pdfUrl}#page=${activeViewerPage}`;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Header Row */}
      <div className="sz-no-print flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] [text-wrap:balance] dark:text-white">
            Alfiyyat Ibn Malik · Sharh Ibn ‘Aqil Exam Ustad
          </h1>
          <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Chaaron Jild (Part 1–4 + Minhat al-Jalil) se koi bhi She’r, Shahid ya Page dein — Lafzi Tarjama, Tarkib, Ikhtilafat aur Exam Q&amp;A ke saath har Shakk duur karein.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSavedDrawer((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showSavedDrawer
                ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#191F38] dark:text-[#C7D2FE]'
                : 'border-[#E5E8F0] bg-white text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>Saved Revision (<span className="tabular-nums">{savedLessons.length}</span>)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPdfPreview((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showPdfPreview
                ? 'border-[#4338CA] bg-[#4338CA] text-white dark:border-[#6366F1] dark:bg-[#6366F1]'
                : 'border-[#E5E8F0] bg-white text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0]'
            }`}
          >
            {showPdfPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{showPdfPreview ? 'Kitab Band Karein' : 'Kitab Page Dekhein'}</span>
          </button>
        </div>
      </div>

      {/* Guide Banner */}
      <div className="sz-no-print">
        <SearchGuideCharacter
          variant="guide-banner"
          status={isTeaching || isAnsweringDoubt ? 'loading' : 'idle'}
          message={
            isTeaching
              ? 'Sharh Ibn Aqil ke asli pages padh kar exam lecture taiyaar kar raha hu...'
              : isAnsweringDoubt
                ? 'Aapka shakk kitab ke hawale se clear kar raha hu...'
                : undefined
          }
          idleHints={[
            'Tip: Kisi bhi She’r ka Roman/Arabic likhen ya Jild aur Page number daal kar "Padhao" dabayein!',
            'Tip: Lecture ke neeche "Shakk Duur Karo" box mein Tarkib, Ikhtilaf ya Shahid par koi bhi cross-question poochein.',
          ]}
        />
      </div>

      {/* Saved Revision Drawer */}
      {showSavedDrawer && (
        <section className="sz-no-print rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="flex items-center justify-between border-b border-[#E5E8F0] pb-2.5 dark:border-[#232A3E]">
            <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
              Saved Exam Revision Notes
            </h2>
            <span className="text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
              {savedLessons.length} saved offline
            </span>
          </div>
          {savedLessons.length === 0 ? (
            <p className="py-4 text-sm text-[#525B6D] dark:text-[#94A3B8]">
              Abhi koi sabak save nahi kiya hai. Jab Ustad koi She’r padha dein to &ldquo;Save Revision&rdquo; dabakar offline exam tayyari ke liye save karein.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {savedLessons.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-3 dark:border-[#232A3E] dark:bg-[#0B0E17]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLesson({
                        part: item.part,
                        pageNumber: item.pageNumber,
                        pdfStartPage: item.pageNumber,
                        pdfEndPage: item.pageNumber + 2,
                        chapterTitle: item.chapterTitle,
                        query: item.query,
                        lessonMarkdown: item.lessonMarkdown,
                      });
                      setActiveViewerPart(item.part);
                      setActiveViewerPage(item.pageNumber);
                      setDoubtHistory([]);
                      setShowSavedDrawer(false);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-xs font-medium text-[#4338CA] dark:text-[#A5B4FC]">
                      Jild {item.part} · Page {item.pageNumber}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#111827] dark:text-white">
                      {item.chapterTitle}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {item.savedAt}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedLesson(item.id)}
                    aria-label="Delete saved lesson"
                    className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-red-50 hover:text-[#DC2626] dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main 2-Zone Workbench */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN (5 cols): Volume Picker, She'r / Page Input, Kitab Fihris & PDF Reader */}
        <div className="sz-no-print space-y-5 lg:col-span-5">
          {/* Control Card */}
          <section className="rounded-2xl border border-[#E5E8F0] bg-white p-4 sm:p-5 dark:border-[#232A3E] dark:bg-[#131724]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                1. Kitab, Page aur She’r Chunein
              </h2>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                4 Jild · Dar al-Turath
              </span>
            </div>

            {/* Volume Selector Tabs */}
            <div
              role="group"
              aria-label="Sharh Ibn Aqil Volume Selector"
              className="mt-3 grid grid-cols-5 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]"
            >
              <button
                type="button"
                onClick={() => setSelectedPart('auto')}
                className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedPart === 'auto'
                    ? 'bg-white text-[#4338CA] shadow-2xs dark:bg-[#1C2235] dark:text-[#A5B4FC]'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                Auto
              </button>
              {ALFIYYAH_VOLUMES.map((vol) => (
                <button
                  key={vol.part}
                  type="button"
                  onClick={() => {
                    setSelectedPart(vol.part);
                    setActiveViewerPart(vol.part);
                  }}
                  className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedPart === vol.part
                      ? 'bg-white text-[#4338CA] shadow-2xs dark:bg-[#1C2235] dark:text-[#A5B4FC]'
                      : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                  }`}
                >
                  Jild {vol.part}
                </button>
              ))}
            </div>

            {/* Active Volume Info */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B6D] dark:text-[#94A3B8]">
              <span className="truncate font-arabic text-sm text-[#111827] dark:text-[#E2E8F0]" dir="rtl">
                {activeVolumeMeta.arabicTitle}
              </span>
              <a
                href={activeVolumeMeta.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#4338CA] hover:underline whitespace-nowrap dark:text-[#818CF8]"
              >
                <span>Full PDF ({activeVolumeMeta.totalPdfPages}p)</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {/* She'r / Bayt Input */}
            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="alfiyyah-bayt-input"
                  className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                >
                  Alfiyyah ka She’r (Bayt), Shahid ya Nahwi Sawal likhein
                </label>
                <textarea
                  id="alfiyyah-bayt-input"
                  dir="auto"
                  rows={3}
                  value={baytQuery}
                  onChange={(e) => setBaytQuery(e.target.value)}
                  placeholder="Arabic mein likhen, Roman mein (jaise 'kalamuna lafzun mufidun'), ya koi Shahid / Bab likhein..."
                  className="mt-1.5 w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-sm leading-relaxed text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1] dark:focus:bg-[#131724]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="alfiyyah-page-input"
                    className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                  >
                    Kitab Page Number (Optional)
                  </label>
                  <input
                    id="alfiyyah-page-input"
                    type="number"
                    min={1}
                    max={400}
                    value={pageNumberInput}
                    onChange={(e) => setPageNumberInput(e.target.value)}
                    placeholder="Auto / e.g. 13"
                    className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm tabular-nums text-[#111827] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="alfiyyah-lang-select"
                    className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
                  >
                    Padhane ki Bhasha
                  </label>
                  <select
                    id="alfiyyah-lang-select"
                    value={outputLanguage}
                    onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)}
                    className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Exam Focus Mode */}
              <div>
                <span className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                  Exam Study Mode
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {FOCUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFocusMode(opt.id)}
                      className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        focusMode === opt.id
                          ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#191F38] dark:text-[#C7D2FE]'
                          : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#525B6D] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {teachError && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                  {teachError}
                </p>
              )}

              {/* Primary CTA */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isTeaching}
                  onClick={() => handleStartTeach()}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-55 whitespace-nowrap dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                >
                  {isTeaching ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Kitab se Padha raha hu...</span>
                    </>
                  ) : (
                    <>
                      <GraduationCap className="h-4 w-4" />
                      <span>Padhao (Exam Lecture)</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBaytQuery('');
                    setPageNumberInput('');
                    setTeachError('');
                  }}
                  title="Clear input"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-medium text-[#525B6D] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Searchable Fihris / Chapter Directory */}
          <section className="rounded-2xl border border-[#E5E8F0] bg-white p-4 sm:p-5 dark:border-[#232A3E] dark:bg-[#131724]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                2. Fihris al-Abwab (4 Jild Chapters)
              </h2>
              <span className="text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {filteredChapters.length} chapters
              </span>
            </div>

            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={chapterSearch}
                onChange={(e) => setChapterSearch(e.target.value)}
                placeholder="Bab search karein (jaise Kana, Inna, Fa’il, Hal, Nida, Adad)..."
                className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] pr-3 pl-9 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
              />
            </div>

            <div className="mt-3 max-h-[360px] divide-y divide-[#E5E8F0] overflow-y-auto pr-1 dark:divide-[#232A3E]">
              {filteredChapters.length === 0 ? (
                <p className="py-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Is naam ka koi Bab filter mein nahi mila. Search clear karke dekhein.
                </p>
              ) : (
                filteredChapters.map((chap) => (
                  <button
                    key={chap.id}
                    type="button"
                    onClick={() => handleSelectChapter(chap)}
                    className="group flex w-full flex-col gap-1 py-2.5 text-left transition-colors hover:bg-[#F6F7FB] sm:px-2 dark:hover:bg-[#0B0E17]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                      <span>
                        Jild {chap.part} · Pages {chap.bookPage}–{chap.endPage}
                      </span>
                      <span className="font-medium text-[#4338CA] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#A5B4FC]">
                        Padhein →
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#111827] dark:text-white">
                      {chap.title}
                    </p>
                    <p className="font-arabic text-base text-[#334155] dark:text-[#CBD5E1]" dir="rtl">
                      {chap.arabicTitle}
                    </p>
                    <p className="line-clamp-2 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                      {chap.examFocus}
                    </p>
                  </button>
                ))
              )}
            </div>
          </section>

          {/* Inline Scanned PDF Book Viewer */}
          {showPdfPreview && (
            <section className="rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E8F0] pb-2.5 dark:border-[#232A3E]">
                <div className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  <span className="font-semibold text-[#111827] dark:text-white">
                    Jild {activeViewerPart}
                  </span>{' '}
                  · PDF Page <span className="tabular-nums">{activeViewerPage}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveViewerPage((p) => Math.max(1, p - 2))}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] px-2 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-[#E2E8F0]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveViewerPage((p) =>
                        Math.min(getVolumeByPart(activeViewerPart).totalPdfPages, p + 2)
                      )
                    }
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] px-2 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-[#E2E8F0]"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={`${getVolumeByPart(activeViewerPart).pdfUrl}#page=${activeViewerPage}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#4338CA] px-2.5 text-xs font-medium text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
                  >
                    <span>Open Full</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <div className="mt-3 overflow-hidden rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] dark:border-[#232A3E] dark:bg-[#0B0E17]">
                <iframe
                  key={viewerPdfSrc}
                  src={viewerPdfSrc}
                  title={`Sharh Ibn Aqil Jild ${activeViewerPart} Page ${activeViewerPage}`}
                  className="h-[460px] w-full border-0"
                />
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN (7 cols): Interactive Exam Lecture + Doubt Clearing ("Shakk Duur Karo") */}
        <div className="space-y-5 lg:col-span-7">
          <section
            id="sz-printable-doc"
            className="rounded-2xl border border-[#E5E8F0] bg-white p-5 sm:p-6 dark:border-[#232A3E] dark:bg-[#131724]"
          >
            {activeLesson ? (
              <>
                {/* Clean Unboxed Metadata Header + Actions */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#525B6D] tabular-nums dark:text-[#94A3B8]">
                      <span>Sharh Ibn ‘Aqil · Jild {activeLesson.part}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        PDF Pages {activeLesson.pdfStartPage}–{activeLesson.pdfEndPage}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-semibold text-[#111827] dark:text-white">
                      {activeLesson.chapterTitle}
                    </h2>
                  </div>

                  <div className="sz-no-print flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveViewerPart(activeLesson.part);
                        setActiveViewerPage(activeLesson.pageNumber);
                        setShowPdfPreview(true);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Book Page</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleSpeak}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                    >
                      {isSpeaking ? (
                        <VolumeX className="h-3.5 w-3.5 text-[#DC2626]" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isSpeaking ? 'Chup' : 'Suno'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyLesson}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                    >
                      {copiedLesson ? (
                        <Check className="h-3.5 w-3.5 text-[#059669]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedLesson ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveCurrentLesson}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isCurrentLessonSaved
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-[#4338CA] bg-[#4338CA] text-white hover:bg-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]'
                      }`}
                    >
                      {isCurrentLessonSaved ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      <span>{isCurrentLessonSaved ? 'Saved' : 'Save Revision'}</span>
                    </button>
                  </div>
                </div>

                {/* Main Lesson Body */}
                <div className="mt-4">
                  <MessageContent text={activeLesson.lessonMarkdown} />
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-sm text-[#525B6D] dark:text-[#94A3B8]">
                Left side se koi She’r ya Bab chunein — mukammal Exam Lecture yahan khulega.
              </div>
            )}
          </section>

          {/* Doubt Clearing Desk ("Shakk Duur Karo") */}
          {activeLesson && (
            <section className="sz-no-print rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E8F0] pb-3 dark:border-[#232A3E]">
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
                  <h3 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                    Shakk Duur Karo (Ask Any Doubt)
                  </h3>
                </div>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Is sabak se juda koi bhi sawal poochein
                </span>
              </div>

              {/* Quick Doubt Prompts */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  'Iska lafz-ba-lafz Tarkib aur I’rab aur aasan karke samjhao',
                  'Basri aur Kufi ulama ka ikhtilaf misal ke saath batao',
                  'Minhat al-Jalil ke hashiye mein is par kya khas baat likhi hai?',
                  'Exam mein is bayt par kaunsa tricky sawal aata hai?',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isAnsweringDoubt}
                    onClick={() => handleAskDoubt(q)}
                    className="rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-left text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#111827] disabled:opacity-50 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1]"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Doubt Thread */}
              {doubtHistory.length > 0 && (
                <div className="mt-4 space-y-3 border-t border-[#E5E8F0] pt-4 dark:border-[#232A3E]">
                  {doubtHistory.map((turn) => (
                    <div
                      key={turn.id}
                      className={`rounded-xl px-4 py-3 ${
                        turn.role === 'user'
                          ? 'ml-auto max-w-[88%] bg-[#4338CA] text-white dark:bg-[#4F46E5]'
                          : 'border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#F1F5F9]'
                      }`}
                    >
                      {turn.role === 'user' ? (
                        <p className="text-sm">{turn.text}</p>
                      ) : (
                        <MessageContent text={turn.text} />
                      )}
                    </div>
                  ))}
                  {isAnsweringDoubt && (
                    <div className="flex items-center gap-2 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" />
                      <span>Kitab check karke aapka shakk duur kar raha hu...</span>
                    </div>
                  )}
                </div>
              )}

              {doubtError && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
                  {doubtError}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskDoubt();
                }}
                className="mt-4 flex items-center gap-2"
              >
                <input
                  type="text"
                  dir="auto"
                  value={doubtInput}
                  onChange={(e) => setDoubtInput(e.target.value)}
                  placeholder="Apna shakk likhen (jaise: 'is lafz par zer kyun aaya?' ya 'khabar muqaddam kab wajib hai?')..."
                  className="min-h-[42px] flex-1 min-w-0 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={isAnsweringDoubt || !doubtInput.trim()}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#4338CA] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-45 whitespace-nowrap shrink-0 dark:bg-[#6366F1]"
                >
                  {isAnsweringDoubt ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>Poocho</span>
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
