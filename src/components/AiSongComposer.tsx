import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  Loader2,
  Music2,
  Pause,
  Play,
  Sliders,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AppMode, GeneratedSongPlan, SongResult } from '../types';
import { buildOfflineSongPlan, renderSongStudioMix } from '../utils/songStudioEngine';
import { GuideCharacterStatus, SearchGuideCharacter } from './SearchGuideCharacter';

export interface AiSongPrefillRequest {
  id: number;
  referenceSong: string;
  topic: string;
  autoGenerate?: boolean;
}

interface AiSongComposerProps {
  programMode: AppMode;
  isOnline: boolean;
  prefillRequest?: AiSongPrefillRequest | null;
  activeSongId: string | null;
  isPlaying: boolean;
  onPlayGeneratedTrack: (song: SongResult, audioBlob: Blob, audioUrl: string) => void;
  onSaveGeneratedTrack: (opts: {
    id: string;
    title: string;
    artist: string;
    album: string;
    durationMs: number;
    durationText: string;
    audioBlob: Blob;
  }) => Promise<void>;
}

const REFERENCE_PRESETS = [
  { label: 'Kesariya (Romantic)', ref: 'Kesariya', topic: 'Pehli Mulaqat aur Khushi' },
  { label: 'Pasoori (Sufi Fusion)', ref: 'Pasoori', topic: 'Dil ki Baat aur Wafa' },
  { label: 'Tum Hi Ho (Emotional)', ref: 'Tum Hi Ho', topic: 'Maa ki Dua aur Mamta' },
  { label: 'Punjabi Bhangra Vibe', ref: 'Sidhu Moose Wala Punjabi Beat', topic: 'Dosti aur Yaari' },
  { label: 'Nusrat Qawwali', ref: 'Nusrat Fateh Ali Khan Qawwali', topic: 'Ishq-e-Haqiqi aur Sukoon' },
  { label: 'Lofi Hip-Hop Chill', ref: 'Lofi Chill Night Drive', topic: 'Raat ki Khamoshi aur Sapne' },
];

const LANGUAGES = ['Hinglish', 'Hindi', 'Urdu', 'Punjabi', 'English'];

export function AiSongComposer({
  programMode,
  isOnline,
  prefillRequest,
  activeSongId,
  isPlaying,
  onPlayGeneratedTrack,
  onSaveGeneratedTrack,
}: AiSongComposerProps) {
  const [referenceSong, setReferenceSong] = useState('Kesariya');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState('Hinglish');
  const [voiceMode, setVoiceMode] = useState<'male' | 'female' | 'duet'>('male');
  const [moodNotes, setMoodNotes] = useState('');

  const [vocalLevel, setVocalLevel] = useState(1.05);
  const [musicLevel, setMusicLevel] = useState(0.75);

  const [isComposing, setIsComposing] = useState(false);
  const [isRemixing, setIsRemixing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [songPlan, setSongPlan] = useState<GeneratedSongPlan | null>(null);
  const [mixedAudioBlob, setMixedAudioBlob] = useState<Blob | null>(null);
  const [mixedAudioUrl, setMixedAudioUrl] = useState<string>('');
  const [durationMs, setDurationMs] = useState(0);
  const [durationText, setDurationText] = useState('0:00');

  const [guideStatus, setGuideStatus] = useState<GuideCharacterStatus>('idle');
  const [guideMsg, setGuideMsg] = useState<string | undefined>(undefined);

  const mixedUrlRef = useRef<string>('');
  const lastHandledPrefillIdRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (mixedUrlRef.current) {
        URL.revokeObjectURL(mixedUrlRef.current);
      }
    };
  }, []);

  const canUseOnlineAi = programMode === 'online' && isOnline;

  const buildSongResultObject = useCallback(
    (plan: GeneratedSongPlan, url: string, durMs: number, durText: string): SongResult => ({
      id: plan.id,
      title: plan.title,
      artist: `AI Studio · ${plan.referenceSong} Tune`,
      album: `${plan.bpm} BPM · ${plan.keyRoot} ${plan.scaleType}`,
      artworkUrl: '',
      previewUrl: url,
      fullAudioUrl: url,
      durationMs: durMs,
      durationText: durText,
      releaseYear: String(new Date().getFullYear()),
      genre: 'AI Tune Studio',
      youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(plan.referenceSong)}`,
      ytMusicUrl: `https://music.youtube.com/search?q=${encodeURIComponent(plan.referenceSong)}`,
      spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(plan.referenceSong)}`,
      jioSaavnUrl: `https://www.jiosaavn.com/search/song/${encodeURIComponent(plan.referenceSong)}`,
    }),
    []
  );

  const runCompose = useCallback(
    async (overrides?: { refVal?: string; topicVal?: string }) => {
      const targetRef = (overrides?.refVal ?? referenceSong).trim() || 'Bollywood Acoustic Groove';
      const targetTopic = (overrides?.topicVal ?? topic).trim();

      if (!targetTopic) {
        setErrorMsg('Pehle woh topic likhein jis par naya gana banana hai.');
        setGuideStatus('sorry');
        setGuideMsg('Sorry, pehle topic likho (jaise "Dosti" ya "Maa") tabhi gana banaunga!');
        return;
      }

      setIsComposing(true);
      setErrorMsg('');
      setIsSavedOffline(false);
      setGuideStatus('loading');
      setGuideMsg(
        canUseOnlineAi
          ? `"${targetRef}" ki tune aur "${targetTopic}" ke lyrics + music mix bana raha hu...`
          : `Offline mode mein "${targetRef}" ki tune aur music bana raha hu...`
      );

      try {
        let plan: GeneratedSongPlan;

        if (canUseOnlineAi) {
          const res = await fetch('/api/songs/ai-compose', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              referenceSong: targetRef,
              topic: targetTopic,
              language,
              voiceMode,
              moodOverride: moodNotes.trim(),
            }),
          });
          const data = (await res.json()) as GeneratedSongPlan & { error?: string };
          if (!res.ok || !data.title) {
            throw new Error(data.error || 'AI song generate nahi ho paya.');
          }
          plan = data;
        } else {
          plan = buildOfflineSongPlan({
            referenceSong: targetRef,
            topic: targetTopic,
            language,
            voiceMode,
          });
        }

        const rendered = await renderSongStudioMix(plan, { vocalLevel, musicLevel });

        if (mixedUrlRef.current) {
          URL.revokeObjectURL(mixedUrlRef.current);
        }
        mixedUrlRef.current = rendered.audioUrl;

        setSongPlan(plan);
        setMixedAudioBlob(rendered.audioBlob);
        setMixedAudioUrl(rendered.audioUrl);
        setDurationMs(rendered.durationMs);
        setDurationText(rendered.durationText);

        setGuideStatus('found');
        setGuideMsg(
          `Yeh lo "${plan.title}"! "${plan.referenceSong}" ke style aur ${plan.bpm} BPM music ke saath taiyaar hai!`
        );

        // Immediately start playback in Smart Zone Player
        const trackObj = buildSongResultObject(
          plan,
          rendered.audioUrl,
          rendered.durationMs,
          rendered.durationText
        );
        onPlayGeneratedTrack(trackObj, rendered.audioBlob, rendered.audioUrl);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Song banane mein dikkat aa gayi.';
        setErrorMsg(msg);
        setGuideStatus('sorry');
        setGuideMsg('Sorry, abhi song generate nahi ho paya — ek baar dobara try karo!');
      } finally {
        setIsComposing(false);
      }
    },
    [
      buildSongResultObject,
      canUseOnlineAi,
      language,
      moodNotes,
      musicLevel,
      onPlayGeneratedTrack,
      referenceSong,
      topic,
      vocalLevel,
      voiceMode,
    ]
  );

  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastHandledPrefillIdRef.current) return;
    lastHandledPrefillIdRef.current = prefillRequest.id;
    if (prefillRequest.referenceSong) {
      setReferenceSong(prefillRequest.referenceSong);
    }
    if (prefillRequest.topic) {
      setTopic(prefillRequest.topic);
    }
    if (prefillRequest.autoGenerate && prefillRequest.topic.trim()) {
      void runCompose({
        refVal: prefillRequest.referenceSong,
        topicVal: prefillRequest.topic,
      });
    }
  }, [prefillRequest, runCompose]);

  const handleRemix = async () => {
    if (!songPlan || isRemixing) return;
    setIsRemixing(true);
    try {
      const rendered = await renderSongStudioMix(songPlan, { vocalLevel, musicLevel });
      if (mixedUrlRef.current) {
        URL.revokeObjectURL(mixedUrlRef.current);
      }
      mixedUrlRef.current = rendered.audioUrl;
      setMixedAudioBlob(rendered.audioBlob);
      setMixedAudioUrl(rendered.audioUrl);
      setDurationMs(rendered.durationMs);
      setDurationText(rendered.durationText);
      setIsSavedOffline(false);

      const trackObj = buildSongResultObject(
        songPlan,
        rendered.audioUrl,
        rendered.durationMs,
        rendered.durationText
      );
      onPlayGeneratedTrack(trackObj, rendered.audioBlob, rendered.audioUrl);
    } finally {
      setIsRemixing(false);
    }
  };

  const handlePlayToggle = () => {
    if (!songPlan || !mixedAudioBlob || !mixedAudioUrl) return;
    const trackObj = buildSongResultObject(songPlan, mixedAudioUrl, durationMs, durationText);
    onPlayGeneratedTrack(trackObj, mixedAudioBlob, mixedAudioUrl);
  };

  const handleSaveToOffline = async () => {
    if (!songPlan || !mixedAudioBlob || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveGeneratedTrack({
        id: songPlan.id,
        title: songPlan.title,
        artist: `AI Studio (${songPlan.referenceSong} Tune)`,
        album: `${songPlan.bpm} BPM · ${songPlan.keyRoot} ${songPlan.scaleType}`,
        durationMs,
        durationText,
        audioBlob: mixedAudioBlob,
      });
      setIsSavedOffline(true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadWav = () => {
    if (!songPlan || !mixedAudioUrl) return;
    const slug = songPlan.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const a = document.createElement('a');
    a.href = mixedAudioUrl;
    a.download = `${slug || 'smart-zone-song'}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyLyrics = async () => {
    if (!songPlan) return;
    const text = [
      `${songPlan.title} (${songPlan.bpm} BPM · ${songPlan.keyRoot} ${songPlan.scaleType})`,
      songPlan.styleSummary,
      '',
      ...songPlan.sections.flatMap((s) => [`[${s.sectionName}]`, ...s.lines, '']),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLyrics(true);
      setTimeout(() => setCopiedLyrics(false), 1800);
    } catch {
      // ignore
    }
  };

  const isPlayingCurrent = Boolean(songPlan && activeSongId === songPlan.id && isPlaying);

  return (
    <div className="space-y-5">
      <SearchGuideCharacter
        variant="guide-banner"
        status={guideStatus}
        message={guideMsg}
        idleHints={[
          'Suno-style AI Song Maker: Kisi bhi gane ka naam likho (jaise "Kesariya" ya "Pasoori") aur apna topic do — main usi tune aur music style mein naya gana bana dunga!',
          'Banane ke baad Save dabakar bina internet Offline Program mein bhi sun sakte hain aur .WAV download kar sakte hain.',
        ]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_1fr]">
        {/* Left: Song Builder Form */}
        <section className="rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="ai-song-ref"
                className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
              >
                Kis Gane ki Tune / Music Style? *
              </label>
              <input
                id="ai-song-ref"
                type="text"
                value={referenceSong}
                onChange={(e) => setReferenceSong(e.target.value)}
                placeholder='e.g. "Kesariya", "Pasoori", "Tum Hi Ho", "Punjabi Beat"'
                className="min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
              />
            </div>

            <div>
              <label
                htmlFor="ai-song-topic"
                className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
              >
                Kis Topic par Naya Gana Banana hai? *
              </label>
              <input
                id="ai-song-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder='e.g. "Dosti aur College ke din", "Maa ki dua", "Eid"'
                className="min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ai-song-lang"
                  className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                >
                  Lyrics Language
                </label>
                <select
                  id="ai-song-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ai-song-voice"
                  className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                >
                  Singer Voice
                </label>
                <select
                  id="ai-song-voice"
                  value={voiceMode}
                  onChange={(e) => setVoiceMode(e.target.value as 'male' | 'female' | 'duet')}
                  className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  <option value="male">Male Singer</option>
                  <option value="female">Female Singer</option>
                  <option value="duet">Duet (Male + Female)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="ai-song-notes"
                className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
              >
                Extra Mood / Instruments (Optional)
              </label>
              <input
                id="ai-song-notes"
                type="text"
                value={moodNotes}
                onChange={(e) => setMoodNotes(e.target.value)}
                placeholder="e.g. Fast beat, Dholak, Flute, Romantic, Sad..."
                className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={() => void runCompose()}
              disabled={isComposing}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-60 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
            >
              {isComposing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Tune aur Gana Ban Raha Hai...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" />
                  <span>Usi Tune Mein Gana Banao</span>
                </>
              )}
            </button>

            <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
              <p className="mb-2 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                Quick Tune + Topic Presets
              </p>
              <div className="flex flex-wrap gap-1.5">
                {REFERENCE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setReferenceSong(p.ref);
                      setTopic(p.topic);
                      setErrorMsg('');
                    }}
                    className="min-h-[32px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1 text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Generated Track Studio + Mix Controls + Lyrics */}
        <section className="flex flex-col rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
          {songPlan && mixedAudioUrl ? (
            <div className="space-y-5">
              {/* Track Header + Primary Actions */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-semibold text-[#111827] dark:text-white">
                    {songPlan.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
                    {songPlan.styleSummary}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                    <span>{songPlan.bpm} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {songPlan.keyRoot} {songPlan.scaleType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{songPlan.chords.join(' – ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{durationText}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePlayToggle}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                  >
                    {isPlayingCurrent ? (
                      <>
                        <Pause className="h-4 w-4 fill-current" />
                        <span>Pause Song</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        <span>Play Song</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveToOffline}
                    disabled={isSaving || isSavedOffline}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isSavedOffline
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300'
                        : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]'
                    }`}
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isSavedOffline ? (
                      <BookmarkCheck className="h-4 w-4" />
                    ) : (
                      <Bookmark className="h-4 w-4" />
                    )}
                    <span>{isSavedOffline ? 'Saved Offline' : 'Save Offline'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadWav}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download .WAV</span>
                  </button>
                </div>
              </div>

              {songPlan.vocalWarning && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {songPlan.vocalWarning}
                </p>
              )}

              {/* Studio Vocal + Music Balance Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
                <div className="flex flex-wrap items-center gap-5 flex-1">
                  <label className="flex items-center gap-2.5 text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                    <Sliders className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                    <span className="whitespace-nowrap">Vocals</span>
                    <input
                      type="range"
                      min="0"
                      max="1.5"
                      step="0.05"
                      value={vocalLevel}
                      onChange={(e) => setVocalLevel(Number(e.target.value))}
                      className="w-24 accent-[#4338CA]"
                    />
                  </label>

                  <label className="flex items-center gap-2.5 text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
                    <Music2 className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                    <span className="whitespace-nowrap">Music &amp; Beats</span>
                    <input
                      type="range"
                      min="0.2"
                      max="1.3"
                      step="0.05"
                      value={musicLevel}
                      onChange={(e) => setMusicLevel(Number(e.target.value))}
                      className="w-24 accent-[#4338CA]"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleRemix}
                  disabled={isRemixing}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                >
                  {isRemixing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                  )}
                  <span>Re-Mix Audio</span>
                </button>
              </div>

              {/* Lyrics Display */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                    Original Lyrics ({songPlan.language})
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyLyrics}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] px-3 py-1 text-xs font-medium text-[#334155] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:text-[#CBD5E1]"
                  >
                    {copiedLyrics ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedLyrics ? 'Copied' : 'Copy Lyrics'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {songPlan.sections.map((sec) => (
                    <div
                      key={sec.sectionName}
                      className="rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-4 dark:border-[#232A3E] dark:bg-[#0B0E17]"
                    >
                      <p className="text-xs font-semibold text-[#4338CA] dark:text-[#A5B4FC]">
                        {sec.sectionName}
                      </p>
                      <div className="mt-2 space-y-1 text-sm leading-relaxed text-[#111827] dark:text-[#E2E8F0]">
                        {sec.lines.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4338CA] dark:bg-[#6366F1]/15 dark:text-[#818CF8]">
                <Wand2 className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-[#111827] dark:text-white">
                Suno-Style AI Song &amp; Tune Maker (100% Free)
              </h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
                Left side mein kisi bhi pasandida gane ka naam likhein (jaise <strong>Kesariya</strong>,{' '}
                <strong>Pasoori</strong>, ya <strong>Tum Hi Ho</strong>) aur apna topic daalein — AI usi tune ke BPM, chords, beats aur vocals ke saath naya gana banakar bajayega!
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
