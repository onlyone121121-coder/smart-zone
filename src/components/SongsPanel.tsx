import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  FolderPlus,
  Loader2,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Search,
  Trash2,
  Volume2,
  Wand2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AppMode, SavedOfflineSongMeta, SongResult } from '../types';
import { formatSongBytes } from '../utils/offlineSongsDb';
import { AiSongComposer, AiSongPrefillRequest } from './AiSongComposer';
import { GuideCharacterStatus, SearchGuideCharacter } from './SearchGuideCharacter';
import { SongCardList } from './SongCardList';

interface SongsPanelProps {
  programMode: AppMode;
  isOnline: boolean;
  query: string;
  songs: SongResult[];
  savedSongs: SavedOfflineSongMeta[];
  youtubeSearchUrl: string;
  spotifySearchUrl: string;
  ytMusicSearchUrl: string;
  isLoading: boolean;
  error: string;
  saveMessage: string;
  activeSongId: string | null;
  resolvingSongId?: string | null;
  savingSongId?: string | null;
  savedSourceIds?: Set<string>;
  isPlaying: boolean;
  isListening: boolean;
  onSwitchProgramMode: (mode: AppMode) => void;
  onSearchSongs: (q: string) => Promise<void>;
  onTogglePlay: (song: SongResult) => void;
  onSaveSong: (song: SongResult) => void;
  onPlaySavedSong: (meta: SavedOfflineSongMeta) => void;
  onDeleteSavedSong: (id: string) => void;
  onImportLocalAudioFiles: (files: FileList) => void;
  onToggleVoiceForSongs: () => void;
  aiSongPrefill?: AiSongPrefillRequest | null;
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

const DISCOVER_TOPICS = [
  'Arijit Singh Hits',
  'Bollywood Romantic',
  'Punjabi Hits',
  '90s Hindi Classics',
  'Coke Studio Pakistan',
  'Atif Aslam',
  'Nusrat Fateh Ali Khan Qawwali',
  'English Pop Hits',
  'Lofi Chill Beats',
  'Sidhu Moose Wala',
];

export function SongsPanel({
  programMode,
  isOnline,
  query,
  songs,
  savedSongs,
  youtubeSearchUrl,
  spotifySearchUrl,
  ytMusicSearchUrl,
  isLoading,
  error,
  saveMessage,
  activeSongId,
  resolvingSongId = null,
  savingSongId = null,
  savedSourceIds,
  isPlaying,
  isListening,
  onSwitchProgramMode,
  onSearchSongs,
  onTogglePlay,
  onSaveSong,
  onPlaySavedSong,
  onDeleteSavedSong,
  onImportLocalAudioFiles,
  onToggleVoiceForSongs,
  aiSongPrefill,
  onPlayGeneratedTrack,
  onSaveGeneratedTrack,
}: SongsPanelProps) {
  const [searchInput, setSearchInput] = useState(query);
  const [songsTab, setSongsTab] = useState<'library' | 'ai_studio'>(() =>
    aiSongPrefill ? 'ai_studio' : 'library'
  );
  const localAudioInputRef = useRef<HTMLInputElement | null>(null);
  const lastPrefillIdRef = useRef<number>(0);

  useEffect(() => {
    if (aiSongPrefill && aiSongPrefill.id !== lastPrefillIdRef.current) {
      lastPrefillIdRef.current = aiSongPrefill.id;
      setSongsTab('ai_studio');
    }
  }, [aiSongPrefill]);

  const canSearchOnline = programMode === 'online' && isOnline;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed || isLoading) return;
    onSearchSongs(trimmed);
  };

  const handleQuickTopic = (topic: string) => {
    setSearchInput(topic);
    onSearchSongs(topic);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <input
        ref={localAudioInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportLocalAudioFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            World Music, AI Song Maker &amp; Offline Saved
          </h1>
          <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
            {songsTab === 'ai_studio'
              ? 'Kisi bhi gane ki tune & music style par apne topic ka naya AI gana banayein, sunein aur Offline Save karein.'
              : 'Online Program mein naye gane search karke Save karein, ya device ke gane add karke bina network 100x–1000x Smooth sunein.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-1 dark:border-[#232A3E] dark:bg-[#0B0E17]">
            <button
              type="button"
              onClick={() => setSongsTab('library')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                songsTab === 'library'
                  ? 'bg-white text-[#111827] shadow-xs dark:bg-[#131724] dark:text-white'
                  : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              <Music2 className="h-3.5 w-3.5" />
              <span>World &amp; Saved</span>
            </button>
            <button
              type="button"
              onClick={() => setSongsTab('ai_studio')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                songsTab === 'ai_studio'
                  ? 'bg-[#4338CA] text-white shadow-xs dark:bg-[#6366F1]'
                  : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>AI Song Maker (Suno)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => localAudioInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#4338CA]/35 bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#3730A3] transition-colors hover:bg-[#E0E7FF] whitespace-nowrap shrink-0 dark:border-[#6366F1]/45 dark:bg-[#191F38] dark:text-[#C7D2FE] dark:hover:bg-[#232B4B]"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Device se Song Add</span>
          </button>
        </div>
      </div>

      {songsTab === 'ai_studio' ? (
        <AiSongComposer
          programMode={programMode}
          isOnline={isOnline}
          prefillRequest={aiSongPrefill}
          activeSongId={activeSongId}
          isPlaying={isPlaying}
          onPlayGeneratedTrack={onPlayGeneratedTrack}
          onSaveGeneratedTrack={onSaveGeneratedTrack}
        />
      ) : (
        <>

      {/* Saved Offline Songs Library (Available in Both Online & Offline Programs) */}
      <section className="rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <BookmarkCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                Saved Songs (Bina Internet Chalne Wale)
              </h2>
              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                App ke andar safe — PC band karke dubara kholne par bhi yahin milenge.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-medium tabular-nums text-[#4338CA] dark:text-[#A5B4FC]">
            {savedSongs.length} saved
          </span>
        </div>

        {saveMessage && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
            {saveMessage}
          </div>
        )}

        {savedSongs.length === 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#CBD2E1] bg-[#F6F7FB] px-4 py-4 text-xs text-[#525B6D] dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#94A3B8]">
            <span>
              Abhi koi gana saved nahi hai. Online search mein kisi bhi gane ke aage{' '}
              <strong className="text-[#111827] dark:text-white">Save</strong> button dabayein, ya apni device se audio file chunein.
            </span>
            <button
              type="button"
              onClick={() => localAudioInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap hover:bg-[#3730A3] dark:bg-[#6366F1]"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Song File Chunein</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#E5E8F0] overflow-hidden rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] dark:divide-[#232A3E] dark:border-[#232A3E] dark:bg-[#0B0E17]">
            {savedSongs.map((meta) => {
              const isCurrent = activeSongId === meta.id;
              const playingThis = isCurrent && isPlaying;
              return (
                <div
                  key={meta.id}
                  className={`flex items-center gap-3 px-3 py-2.5 transition-colors ${
                    isCurrent
                      ? 'bg-[#EEF2FF]/85 dark:bg-[#181F38]'
                      : 'hover:bg-white dark:hover:bg-[#131724]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlaySavedSong(meta)}
                    aria-label={playingThis ? `Pause ${meta.title}` : `Play saved song ${meta.title}`}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      playingThis
                        ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                        : 'bg-[#EEF2FF] text-[#4338CA] hover:bg-[#4338CA] hover:text-white dark:bg-[#1E2540] dark:text-[#818CF8]'
                    }`}
                  >
                    {playingThis ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlaySavedSong(meta)}
                    className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#4338CA]"
                  >
                    <div className="flex items-center gap-2">
                      <p
                        className={`truncate text-sm font-semibold ${
                          isCurrent
                            ? 'text-[#3730A3] dark:text-[#A5B4FC]'
                            : 'text-[#111827] dark:text-white'
                        }`}
                      >
                        {meta.title}
                      </p>
                      {playingThis && (
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                      <span className="truncate">{meta.artist}</span>
                      {meta.durationText && meta.durationText !== '--:--' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{meta.durationText}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatSongBytes(meta.sizeBytes)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        Offline Ready
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteSavedSong(meta.id)}
                    aria-label={`Delete saved song ${meta.title}`}
                    title="Saved library se hatayein"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-red-50 hover:text-[#DC2626] dark:text-[#94A3B8] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Online Search Notice when Offline or in Offline Program */}
      {!canSearchOnline && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              {programMode === 'offline'
                ? 'Abhi Offline Program chalu hai — upar aapke Saved Songs bina internet chal rahe hain. Naye online songs search karne ke liye Online Program chunein.'
                : 'Online World Song Search sirf network se chalta hai. Abhi internet band hai — bina internet Saved Songs chalane ke liye Offline Program chunein.'}
            </span>
          </div>
          {programMode === 'offline' && isOnline ? (
            <button
              type="button"
              onClick={() => onSwitchProgramMode('online')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 hover:bg-[#3730A3] dark:bg-[#6366F1]"
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>Online Program Chunein</span>
            </button>
          ) : programMode === 'online' && !isOnline ? (
            <button
              type="button"
              onClick={() => onSwitchProgramMode('offline')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#111827] px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0 dark:bg-white dark:text-[#111827]"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span>Offline Program Chalu Karein</span>
            </button>
          ) : null}
        </div>
      )}

      {/* Running Search Guide Character + Search Form with Voice Mic */}
      <div className="space-y-1.5">
        {(() => {
          let charStatus: GuideCharacterStatus = 'idle';
          let charMessage: string | undefined;
          if (isLoading) {
            charStatus = 'loading';
            charMessage = 'Gana dhundh raha hu... idhar udhar search kar raha hu!';
          } else if (error) {
            charStatus = 'sorry';
            charMessage = 'Sorry, abhi yeh gana nahi mil paya — doosra try karo!';
          } else if (query && songs.length === 0) {
            charStatus = 'sorry';
            charMessage = 'Sorry, is naam ka gana nahi mila — thoda alag naam likho!';
          } else if (query && songs.length > 0) {
            charStatus = 'found';
            charMessage = `Haan, yeh lo aapka "${query}" gana! Pasand aaye toh Save dabao.`;
          }
          return (
            <SearchGuideCharacter
              status={charStatus}
              message={charMessage}
              idleHints={[
                'Yahan koi bhi gana likh kar ya bolkar search karo!',
                'Loud Audio gane par Save dabao — phir bina internet Offline Program mein suno!',
                'Player mein 100x se 1000x Smooth Sound Booster chuno ya device se .mp3/.m4a file add karo.',
              ]}
            />
          );
        })()}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder='Online gana search karein (jaise: "Kesariya", "Pasoori", "Shape of You")...'
              className="min-h-[46px] w-full rounded-xl border border-[#E5E8F0] bg-white pl-10 pr-4 text-[15px] text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white dark:focus:border-[#6366F1]"
            />
          </div>
          <button
            type="button"
            onClick={onToggleVoiceForSongs}
            aria-label="Bolkar gana search karein"
            className={`inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl transition-colors shrink-0 ${
              isListening
                ? 'bg-[#DC2626] text-white'
                : 'border border-[#E5E8F0] bg-white text-[#111827] hover:border-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:border-[#6366F1]'
            }`}
          >
            {isListening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
          </button>
          <button
            type="submit"
            disabled={isLoading || !searchInput.trim() || !canSearchOnline}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#4338CA] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span>Search</span>
          </button>
        </form>
      </div>

      {/* Popular Quick Categories */}
      <div>
        <p className="mb-2.5 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
          Online Popular Searches
        </p>
        <div className="flex flex-wrap gap-2">
          {DISCOVER_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              disabled={!canSearchOnline}
              onClick={() => handleQuickTopic(topic)}
              className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] disabled:opacity-50 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Results / Loading / Empty State */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E5E8F0] bg-white py-16 text-sm text-[#525B6D] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#94A3B8]">
          <Loader2 className="h-6 w-6 animate-spin text-[#4338CA] dark:text-[#818CF8]" />
          <span>Full gana dhundh raha hu...</span>
        </div>
      ) : query ? (
        <div className="rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-white">
              Results for &ldquo;{query}&rdquo;
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
              {songs.length} full tracks
            </span>
          </div>
          <SongCardList
            songs={songs}
            query={query}
            youtubeSearchUrl={youtubeSearchUrl}
            spotifySearchUrl={spotifySearchUrl}
            ytMusicSearchUrl={ytMusicSearchUrl}
            activeSongId={activeSongId}
            resolvingSongId={resolvingSongId}
            savingSongId={savingSongId}
            savedSourceIds={savedSourceIds}
            isPlaying={isPlaying}
            onTogglePlay={onTogglePlay}
            onSaveSong={onSaveSong}
          />
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-[#E5E8F0] bg-white px-6 py-12 text-center dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4338CA] dark:bg-[#6366F1]/15 dark:text-[#818CF8]">
            <Music2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-[#111827] dark:text-white">
            Koi bhi gana search karein, Save karein aur 1000x Smooth sunein
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Online search se milne wale har audio song ko Save button se app ke andar save karein — taaki PC shutdown ya bina internet ke bhi chalta rahe.
          </p>
        </div>
      )}
        </>
      )}
    </div>
  );
}
