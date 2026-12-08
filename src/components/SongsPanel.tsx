import React, { useState } from 'react';
import { Loader2, Mic, MicOff, Music2, Search } from 'lucide-react';
import { SongResult } from '../types';
import { SongCardList } from './SongCardList';

interface SongsPanelProps {
  query: string;
  songs: SongResult[];
  youtubeSearchUrl: string;
  spotifySearchUrl: string;
  ytMusicSearchUrl: string;
  isLoading: boolean;
  error: string;
  activeSongId: string | null;
  resolvingSongId?: string | null;
  isPlaying: boolean;
  isListening: boolean;
  onSearchSongs: (q: string) => Promise<void>;
  onTogglePlay: (song: SongResult) => void;
  onToggleVoiceForSongs: () => void;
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
  query,
  songs,
  youtubeSearchUrl,
  spotifySearchUrl,
  ytMusicSearchUrl,
  isLoading,
  error,
  activeSongId,
  resolvingSongId = null,
  isPlaying,
  isListening,
  onSearchSongs,
  onTogglePlay,
  onToggleVoiceForSongs,
}: SongsPanelProps) {
  const [searchInput, setSearchInput] = useState(query);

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
      <div className="border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
          World Music &amp; Full Song Search
        </h1>
        <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
          Duniya ka koi bhi gana poora sunein — Hindi, Punjabi, Urdu, English, Arabic, K-Pop, purane ya naye. Gane ka naam, singer, ya lyrics ka koi hissa likhein ya bolein.
        </p>
      </div>

      {/* Search Form with Voice Mic */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder='Koi bhi gana, singer ya lyrics likhein (jaise: "Kesariya", "Pasoori", "Shape of You")...'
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
          disabled={isLoading || !searchInput.trim()}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#4338CA] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          <span>Search</span>
        </button>
      </form>

      {/* Popular Quick Categories */}
      <div>
        <p className="mb-2.5 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
          Popular Searches
        </p>
        <div className="flex flex-wrap gap-2">
          {DISCOVER_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => handleQuickTopic(topic)}
              className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]"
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
            isPlaying={isPlaying}
            onTogglePlay={onTogglePlay}
          />
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-[#E5E8F0] bg-white px-6 py-16 text-center dark:border-[#232A3E] dark:bg-[#131724]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4338CA] dark:bg-[#6366F1]/15 dark:text-[#818CF8]">
            <Music2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-[#111827] dark:text-white">
            Koi bhi gana search karein aur poora sunein
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Aap upar kisi bhi song ka naam, singer, film, ya toote-phoote lyrics likhein — 30 second nahi, poora gana yahin Hassaan mein chalega.
          </p>
        </div>
      )}
    </div>
  );
}
