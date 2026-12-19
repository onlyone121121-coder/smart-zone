import React, { useState } from 'react';
import { Bookmark, BookmarkCheck, ExternalLink, Loader2, Music2, Pause, Play, Volume2 } from 'lucide-react';
import { SongResult } from '../types';

function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '--:--';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface SongArtworkProps {
  src: string;
  alt: string;
  sizeClass?: string;
}

function SongArtwork({ src, alt, sizeClass = 'h-12 w-12' }: SongArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4338CA] dark:bg-[#1E2540] dark:text-[#818CF8]`}
      >
        <Music2 className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-lg border border-[#E5E8F0] object-cover dark:border-[#232A3E]`}
    />
  );
}

interface SongCardListProps {
  songs: SongResult[];
  query: string;
  youtubeSearchUrl: string;
  spotifySearchUrl: string;
  ytMusicSearchUrl: string;
  activeSongId: string | null;
  resolvingSongId?: string | null;
  savingSongId?: string | null;
  savedSourceIds?: Set<string>;
  isPlaying: boolean;
  onTogglePlay: (song: SongResult) => void;
  onSaveSong?: (song: SongResult) => void;
  compact?: boolean;
}

export function SongCardList({
  songs,
  query,
  youtubeSearchUrl,
  spotifySearchUrl,
  ytMusicSearchUrl,
  activeSongId,
  resolvingSongId = null,
  savingSongId = null,
  savedSourceIds,
  isPlaying,
  onTogglePlay,
  onSaveSong,
  compact = false,
}: SongCardListProps) {
  const displaySongs = compact ? songs.slice(0, 6) : songs;

  return (
    <div className="mt-3 space-y-3">
      {displaySongs.length > 0 ? (
        <div className="divide-y divide-[#E5E8F0] overflow-hidden rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] dark:divide-[#232A3E] dark:border-[#232A3E] dark:bg-[#0B0E17]">
          {displaySongs.map((song) => {
            const isCurrent = activeSongId === song.id || activeSongId === `saved-${song.id}`;
            const playingThis = isCurrent && isPlaying;
            const isResolvingThis = resolvingSongId === song.id;
            const isSavingThis = savingSongId === song.id;
            const isSaved = Boolean(song.isOfflineSaved || savedSourceIds?.has(song.id));
            const durationDisplay = song.durationText || formatDuration(song.durationMs);

            return (
              <div
                key={song.id}
                className={`flex items-center gap-3 px-3 py-2.5 transition-colors ${
                  isCurrent
                    ? 'bg-[#EEF2FF]/80 dark:bg-[#181F38]'
                    : 'hover:bg-white dark:hover:bg-[#131724]'
                }`}
              >
                <button
                  type="button"
                  disabled={isResolvingThis}
                  onClick={() => onTogglePlay(song)}
                  aria-label={playingThis ? `Pause ${song.title}` : `Play full song ${song.title}`}
                  className="relative flex shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-[#4338CA] disabled:cursor-wait"
                >
                  <SongArtwork src={song.artworkUrl} alt={song.title} sizeClass="h-11 w-11" />
                  <span
                    className={`absolute inset-0 flex items-center justify-center rounded-lg transition-colors ${
                      playingThis
                        ? 'bg-black/55 text-white'
                        : 'bg-black/35 text-white hover:bg-black/50'
                    }`}
                  >
                    {isResolvingThis ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : playingThis ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                    )}
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isCurrent
                          ? 'text-[#3730A3] dark:text-[#A5B4FC]'
                          : 'text-[#111827] dark:text-white'
                      }`}
                    >
                      {song.title}
                    </p>
                    {playingThis && (
                      <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                    <span className="truncate">{song.artist}</span>
                    {song.releaseYear && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 font-mono tabular-nums">{song.releaseYear}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 font-mono tabular-nums">{durationDisplay}</span>
                    {(song.fullAudioUrl || song.videoId) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 font-medium text-[#4338CA] dark:text-[#818CF8]">
                          {song.fullAudioUrl ? 'Loud Audio' : 'Full Song'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Save Offline & Direct Platform Links */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {onSaveSong && (
                    <button
                      type="button"
                      disabled={isSavingThis}
                      onClick={() => onSaveSong(song)}
                      title={
                        isSaved
                          ? 'Offline Library mein saved hai'
                          : 'Offline sunne ke liye app mein save karein'
                      }
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-wait ${
                        isSaved
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-[#E5E8F0] bg-white text-[#111827] hover:border-[#4338CA] hover:text-[#4338CA] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]'
                      }`}
                    >
                      {isSavingThis ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isSaved ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      <span>{isSavingThis ? 'Saving' : isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                  )}
                  <a
                    href={song.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="YouTube par full song kholein"
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={song.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Spotify par kholein"
                    className="hidden sm:inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]"
                  >
                    <span>Spotify</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
          Direct full song match nahi mila, par aap neeche YouTube, YT Music ya Spotify par turant sun sakte hain:
        </p>
      )}

      {/* Universal Full-Track Search Bar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[#525B6D] dark:text-[#94A3B8]">Full song kholein:</span>
        <a
          href={youtubeSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[32px] items-center gap-1 font-medium text-[#4338CA] underline decoration-[#4338CA]/30 underline-offset-2 hover:decoration-[#4338CA] whitespace-nowrap dark:text-[#818CF8]"
        >
          <span>YouTube (&ldquo;{query}&rdquo;)</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <span aria-hidden="true" className="text-[#CBD2E1] dark:text-[#334155]">
          ·
        </span>
        <a
          href={ytMusicSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[32px] items-center gap-1 font-medium text-[#4338CA] underline decoration-[#4338CA]/30 underline-offset-2 hover:decoration-[#4338CA] whitespace-nowrap dark:text-[#818CF8]"
        >
          <span>YT Music</span>
          <ExternalLink className="h-3 w-3" />
        </a>
        <span aria-hidden="true" className="text-[#CBD2E1] dark:text-[#334155]">
          ·
        </span>
        <a
          href={spotifySearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[32px] items-center gap-1 font-medium text-[#4338CA] underline decoration-[#4338CA]/30 underline-offset-2 hover:decoration-[#4338CA] whitespace-nowrap dark:text-[#818CF8]"
        >
          <span>Spotify</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
