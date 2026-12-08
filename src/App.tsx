import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  BrainCircuit,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
  GraduationCap,
  History,
  Image as ImageIcon,
  KeyRound,
  Languages,
  Lightbulb,
  Loader2,
  Mail,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  Music2,
  Pause,
  PenLine,
  Play,
  Plus,
  Send,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ActiveView,
  ChatMessage,
  ChatSession,
  DEFAULT_PHOTO_STATE,
  MessageAction,
  NoteItem,
  PhotoEditState,
  SongResult,
} from './types';
import { parseCommand } from './utils/commandRouter';
import { BLOCKED_CONTENT_MESSAGE, containsBlockedContent } from './utils/contentFilter';
import { createCompactJpegBase64, createImageDataUrl } from './utils/canvasPhoto';
import {
  createSpeechRecognizer,
  speakText,
  SpeechRecognitionLike,
  stopSpeaking,
} from './utils/speech';
import { MessageContent } from './components/MessageContent';
import { PhotoStudio } from './components/PhotoStudio';
import { NotesPanel } from './components/NotesPanel';
import { CommandsPanel } from './components/CommandsPanel';
import { SongCardList } from './components/SongCardList';
import { SongsPanel } from './components/SongsPanel';
import { MLStudio } from './components/MLStudio';
import { OwnerPanel } from './components/OwnerPanel';
import { InstallAppModal } from './components/InstallAppModal';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';

const NOTES_STORAGE_KEY = 'notes';
const THEME_STORAGE_KEY = 'hassaan-theme';
const HISTORY_STORAGE_KEY = 'hassaan-chat-history';
const HISTORY_ENABLED_KEY = 'hassaan-save-history';
const SOUND_BOOST_STORAGE_KEY = 'hassaan-sound-boost-v3';
const WALLPAPER_STORAGE_KEY = 'hassaan-wallpaper-on';
const WALLPAPER_IMAGE_PATH = '/assets/aistudio/image_1ebb357b.png';

function formatPlayerSeconds(totalSec: number): string {
  if (!totalSec || !Number.isFinite(totalSec) || totalSec < 0) return '0:00';
  const whole = Math.floor(totalSec);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function loadNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx) => {
        if (typeof item === 'string') {
          return {
            id: `legacy-${idx}-${item.slice(0, 8)}`,
            text: item,
            createdAt: 'Saved note',
          };
        }
        if (item && typeof item.text === 'string') {
          return {
            id: String(item.id || `note-${idx}`),
            text: item.text,
            createdAt: String(item.createdAt || 'Saved note'),
          };
        }
        return null;
      })
      .filter((x): x is NoteItem => x !== null);
  } catch {
    return [];
  }
}

function saveNotesToStorage(items: NoteItem[]): void {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage full or restricted
  }
}

function loadSaveHistoryEnabled(): boolean {
  try {
    const raw = localStorage.getItem(HISTORY_ENABLED_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function sanitizeMessagesForStorage(msgs: ChatMessage[]): ChatMessage[] {
  return msgs.map((m) => {
    const cleanMsg: ChatMessage = {
      id: m.id,
      role: m.role,
      text: m.text,
      timestamp: m.timestamp,
      isError: m.isError,
    };
    if (m.action) {
      if (m.action.type === 'photo-preview' && m.action.dataUrl.length > 90000) {
        // Skip oversized base64 data URLs to protect localStorage quota
      } else {
        cleanMsg.action = m.action;
      }
    }
    return cleanMsg;
  });
}

function loadChatSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (s): s is ChatSession =>
          Boolean(s && typeof s.id === 'string' && typeof s.title === 'string' && Array.isArray(s.messages))
      )
      .slice(0, 40);
  } catch {
    return [];
  }
}

function saveChatSessionsToStorage(sessions: ChatSession[]): void {
  try {
    const trimmed = sessions.slice(0, 40).map((s) => ({
      ...s,
      messages: sanitizeMessagesForStorage(s.messages),
    }));
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Fallback: keep fewer sessions if localStorage quota is tight
    try {
      const compact = sessions.slice(0, 12).map((s) => ({
        ...s,
        messages: sanitizeMessagesForStorage(s.messages).slice(-30),
      }));
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Storage unavailable
    }
  }
}

function formatSessionTimestamp(): string {
  return new Date().toLocaleDateString('hi-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function deriveSessionTitle(msgs: ChatMessage[]): string {
  const firstUser = msgs.find((m) => m.role === 'user' && m.text.trim());
  const source = firstUser?.text.trim() || 'Saved Chat';
  return source.length > 44 ? source.slice(0, 44).trimEnd() + '…' : source;
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString('hi-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface QuickChip {
  label: string;
  prefix?: string;
  isPhoto?: boolean;
  isSongs?: boolean;
  isML?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_CHIPS: QuickChip[] = [
  { label: 'ML Lab', isML: true, icon: BrainCircuit },
  { label: 'Songs', isSongs: true, icon: Music2 },
  { label: 'Likho', prefix: 'Mere liye likho: ', icon: PenLine },
  { label: 'Translate', prefix: 'Translate karo English mein: ', icon: Languages },
  { label: 'Code', prefix: 'Code likho: ', icon: Code2 },
  { label: 'Math', prefix: 'Ye math solve karo: ', icon: Calculator },
  { label: 'Summary', prefix: 'Iska summary do: ', icon: FileText },
  { label: 'Idea', prefix: 'Mujhe idea do: ', icon: Lightbulb },
  { label: 'Email', prefix: 'Ek email likho: ', icon: Mail },
  { label: 'Photo edit', isPhoto: true, icon: ImageIcon },
  { label: 'Padhai', prefix: 'Aasan bhasha mein samjhao: ', icon: GraduationCap },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const isOnline = useOnlineStatus();
  const {
    isInstallable,
    isInstalled,
    isIOS,
    platform,
    inIframe,
    install: installPWA,
  } = usePWAInstall();

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('install') === 'smartzone') {
        setInstallModalOpen(true);
        params.delete('install');
        const nextUrl =
          window.location.pathname +
          (params.toString() ? `?${params.toString()}` : '') +
          window.location.hash;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore
    }
  }, []);

  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // ignore
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const [showWallpaper, setShowWallpaper] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(WALLPAPER_STORAGE_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    } catch {
      // ignore
    }
    return true;
  });

  useEffect(() => {
    try {
      localStorage.setItem(WALLPAPER_STORAGE_KEY, String(showWallpaper));
    } catch {
      // ignore
    }
  }, [showWallpaper]);

  // Voice & TTS settings
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [speechLang, setSpeechLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceTarget, setVoiceTarget] = useState<'chat' | 'photo' | 'songs'>('chat');
  const [voiceNotice, setVoiceNotice] = useState<string>('');
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceTriggeredRef = useRef<boolean>(false);

  // Global Songs Search & Shared Audio Player State
  const [songsQuery, setSongsQuery] = useState<string>('');
  const [songsList, setSongsList] = useState<SongResult[]>([]);
  const [songsLinks, setSongsLinks] = useState({
    youtubeSearchUrl: '',
    spotifySearchUrl: '',
    ytMusicSearchUrl: '',
  });
  const [isSearchingSongs, setIsSearchingSongs] = useState<boolean>(false);
  const [songsError, setSongsError] = useState<string>('');
  const [activeSong, setActiveSong] = useState<SongResult | null>(null);
  const [resolvingSongId, setResolvingSongId] = useState<string | null>(null);
  const [isPlayerExpanded, setIsPlayerExpanded] = useState<boolean>(true);
  const [preferVideoMode, setPreferVideoMode] = useState<boolean>(false);
  const [soundBoost, setSoundBoost] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SOUND_BOOST_STORAGE_KEY));
      if (saved === 1.5 || saved === 3 || saved === 4.5 || saved === 6) return saved;
    } catch {
      // ignore
    }
    return 6; // Default 600% Ultra Loud Boost
  });
  const [bassBoost, setBassBoost] = useState<boolean>(true);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(30);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const youtubeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioGainNodeRef = useRef<GainNode | null>(null);
  const audioBassFilterRef = useRef<BiquadFilterNode | null>(null);
  const audioSourceConnectedRef = useRef<boolean>(false);

  const postYoutubeCommand = useCallback(
    (func: 'playVideo' | 'pauseVideo' | 'stopVideo' | 'unMute' | 'setVolume', args: unknown[] = []) => {
      try {
        youtubeIframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func, args }),
          '*'
        );
      } catch {
        // ignore cross-origin issues
      }
    },
    []
  );

  const forceYoutubeMaxVolume = useCallback(() => {
    postYoutubeCommand('unMute');
    postYoutubeCommand('setVolume', [100]);
  }, [postYoutubeCommand]);

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_BOOST_STORAGE_KEY, String(soundBoost));
    } catch {
      // ignore
    }
    if (audioGainNodeRef.current) {
      audioGainNodeRef.current.gain.value = soundBoost;
    }
  }, [soundBoost]);

  useEffect(() => {
    if (audioBassFilterRef.current) {
      audioBassFilterRef.current.gain.value = bassBoost ? 7.5 : 0;
    }
  }, [bassBoost]);

  // Chat, History & Notes state
  const [saveHistoryEnabled, setSaveHistoryEnabled] = useState<boolean>(() =>
    loadSaveHistoryEnabled()
  );
  const [chatSessions, setChatSessions] = useState<ChatSession[]>(() => loadChatSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => createId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());

  // Photo editing state (shared seamlessly between Chat edit mode & Photo Studio)
  const [photoElement, setPhotoElement] = useState<HTMLImageElement | null>(null);
  const [photoName, setPhotoName] = useState<string>('');
  const [photoState, setPhotoState] = useState<PhotoEditState>(DEFAULT_PHOTO_STATE);
  const [photoHistory, setPhotoHistory] = useState<PhotoEditState[]>([]);
  const [isEditingPhotoInChat, setIsEditingPhotoInChat] = useState<boolean>(false);
  const [isAiEditingPhoto, setIsAiEditingPhoto] = useState<boolean>(false);
  const [lastPhotoReply, setLastPhotoReply] = useState<string>('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const photoUploadInputRef = useRef<HTMLInputElement | null>(null);
  const folderFallbackInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const ensureAudioElementAndBooster = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio();
      audio.crossOrigin = 'anonymous';
      audio.volume = 1.0;
      audio.addEventListener('timeupdate', () => {
        setAudioCurrentTime(audio.currentTime || 0);
      });
      audio.addEventListener('loadedmetadata', () => {
        setAudioDuration(audio.duration || 30);
      });
      audio.addEventListener('ended', () => {
        setIsAudioPlaying(false);
        setAudioCurrentTime(0);
      });
      audio.addEventListener('pause', () => {
        setIsAudioPlaying(false);
      });
      audio.addEventListener('play', () => {
        setIsAudioPlaying(true);
      });
      audioRef.current = audio;
    }

    const audio = audioRef.current;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx && !audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {
          // ignore resume failure
        });
      }
      if (ctx && !audioSourceConnectedRef.current) {
        const source = ctx.createMediaElementSource(audio);
        const bassFilter = ctx.createBiquadFilter();
        bassFilter.type = 'lowshelf';
        bassFilter.frequency.value = 115;
        bassFilter.gain.value = bassBoost ? 7.5 : 0;

        const presenceFilter = ctx.createBiquadFilter();
        presenceFilter.type = 'peaking';
        presenceFilter.frequency.value = 2200;
        presenceFilter.Q.value = 0.9;
        presenceFilter.gain.value = 4.5;

        const clarityFilter = ctx.createBiquadFilter();
        clarityFilter.type = 'highshelf';
        clarityFilter.frequency.value = 5000;
        clarityFilter.gain.value = 4.0;

        // Leveler evens out quieter verses BEFORE gain amplification
        const levelCompressor = ctx.createDynamicsCompressor();
        levelCompressor.threshold.value = -26;
        levelCompressor.knee.value = 12;
        levelCompressor.ratio.value = 4.5;
        levelCompressor.attack.value = 0.004;
        levelCompressor.release.value = 0.16;

        // True output boost gain AFTER leveling (up to 6.0x = 600%)
        const gainNode = ctx.createGain();
        gainNode.gain.value = soundBoost;

        // Brickwall safety limiter prevents harsh clipping while preserving max loudness
        const outputLimiter = ctx.createDynamicsCompressor();
        outputLimiter.threshold.value = -0.3;
        outputLimiter.knee.value = 0;
        outputLimiter.ratio.value = 20;
        outputLimiter.attack.value = 0.001;
        outputLimiter.release.value = 0.05;

        source
          .connect(bassFilter)
          .connect(presenceFilter)
          .connect(clarityFilter)
          .connect(levelCompressor)
          .connect(gainNode)
          .connect(outputLimiter)
          .connect(ctx.destination);

        audioBassFilterRef.current = bassFilter;
        audioGainNodeRef.current = gainNode;
        audioSourceConnectedRef.current = true;
      } else if (audioGainNodeRef.current) {
        audioGainNodeRef.current.gain.value = soundBoost;
      }
    } catch {
      // Fallback: regular max HTML5 audio volume if Web Audio API cannot attach
      audio.volume = 1.0;
    }

    return audio;
  }, [bassBoost, soundBoost]);

  const startBoostedAudioPlayback = useCallback(
    (audioUrl: string, songDurationMs?: number) => {
      const audio = ensureAudioElementAndBooster();
      setAudioCurrentTime(0);
      if (songDurationMs && songDurationMs > 0) {
        setAudioDuration(Math.floor(songDurationMs / 1000));
      }
      audio.src = audioUrl;
      audio.volume = 1.0;
      audio.play().catch(() => setIsAudioPlaying(false));
    },
    [ensureAudioElementAndBooster]
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onError = () => {
      if (activeSong?.videoId) {
        setPreferVideoMode(true);
        setIsPlayerExpanded(true);
        setIsAudioPlaying(true);
      } else {
        setIsAudioPlaying(false);
      }
    };
    audio.addEventListener('error', onError);
    return () => audio.removeEventListener('error', onError);
  }, [activeSong]);

  // Full song + sound boosted audio playback controls
  const handleTogglePlaySong = useCallback(
    async (song: SongResult) => {
      stopSpeaking();

      const activeUsingBoostedAudio = Boolean(
        activeSong && !preferVideoMode && (activeSong.fullAudioUrl || !activeSong.videoId)
      );

      if (activeSong?.id === song.id) {
        if (activeUsingBoostedAudio) {
          const audio = ensureAudioElementAndBooster();
          if (audio.paused) {
            audio.play().catch(() => setIsAudioPlaying(false));
          } else {
            audio.pause();
          }
          return;
        }
        if (activeSong.videoId) {
          if (isAudioPlaying) {
            postYoutubeCommand('pauseVideo');
            setIsAudioPlaying(false);
          } else {
            forceYoutubeMaxVolume();
            postYoutubeCommand('playVideo');
            setIsAudioPlaying(true);
          }
          return;
        }
        return;
      }

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }

      let targetSong = song;

      if (!targetSong.fullAudioUrl && !targetSong.videoId) {
        setResolvingSongId(song.id);
        try {
          const res = await fetch('/api/songs/resolve-full', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: song.title, artist: song.artist }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              videoId?: string;
              fullAudioUrl?: string;
              durationText?: string;
              durationMs?: number;
              youtubeUrl?: string;
              ytMusicUrl?: string;
            };
            if (data.fullAudioUrl || data.videoId) {
              targetSong = {
                ...song,
                fullAudioUrl: data.fullAudioUrl || song.fullAudioUrl,
                videoId: data.videoId || song.videoId,
                durationText: data.durationText || song.durationText,
                durationMs: data.durationMs || song.durationMs,
                youtubeUrl: data.youtubeUrl || song.youtubeUrl,
                ytMusicUrl: data.ytMusicUrl || song.ytMusicUrl,
              };
              setSongsList((prev) =>
                prev.map((item) => (item.id === song.id ? targetSong : item))
              );
            }
          }
        } catch {
          // fallback below
        } finally {
          setResolvingSongId(null);
        }
      }

      // Prefer 320kbps Full Audio with Web Audio Sound Booster when available
      if (targetSong.fullAudioUrl) {
        setPreferVideoMode(false);
        setActiveSong(targetSong);
        startBoostedAudioPlayback(targetSong.fullAudioUrl, targetSong.durationMs);
        fetch('/api/usage/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: 'song_play' }),
        }).catch(() => {});
        return;
      }

      if (targetSong.videoId) {
        setPreferVideoMode(true);
        setActiveSong(targetSong);
        setIsAudioPlaying(true);
        setIsPlayerExpanded(true);
        fetch('/api/usage/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: 'song_play' }),
        }).catch(() => {});
        return;
      }

      if (!targetSong.previewUrl) return;
      setPreferVideoMode(false);
      setActiveSong(targetSong);
      startBoostedAudioPlayback(targetSong.previewUrl, targetSong.durationMs);
    },
    [
      activeSong,
      ensureAudioElementAndBooster,
      forceYoutubeMaxVolume,
      isAudioPlaying,
      postYoutubeCommand,
      preferVideoMode,
      startBoostedAudioPlayback,
    ]
  );

  const handleStopAudio = useCallback(() => {
    postYoutubeCommand('stopVideo');
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setActiveSong(null);
    setPreferVideoMode(false);
    setIsAudioPlaying(false);
    setAudioCurrentTime(0);
  }, [postYoutubeCommand]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const searchSongsForPanel = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    if (containsBlockedContent(trimmed)) {
      setSongsError(BLOCKED_CONTENT_MESSAGE);
      setSongsList([]);
      return;
    }
    setIsSearchingSongs(true);
    setSongsError('');
    setSongsQuery(trimmed);
    try {
      const res = await fetch('/api/songs/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Song search mein dikkat aa gayi.');
      }
      setSongsQuery(String(data.query || trimmed));
      setSongsList(Array.isArray(data.songs) ? data.songs : []);
      setSongsLinks({
        youtubeSearchUrl: String(data.youtubeSearchUrl || ''),
        spotifySearchUrl: String(data.spotifySearchUrl || ''),
        ytMusicSearchUrl: String(data.ytMusicSearchUrl || ''),
      });
    } catch (err) {
      setSongsError(err instanceof Error ? err.message : 'Song search mein dikkat aa gayi.');
    } finally {
      setIsSearchingSongs(false);
    }
  }, []);

  // Sync notes to localStorage
  useEffect(() => {
    saveNotesToStorage(notes);
  }, [notes]);

  // Persist Save History preference
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_ENABLED_KEY, String(saveHistoryEnabled));
    } catch {
      // ignore
    }
  }, [saveHistoryEnabled]);

  // Auto-save active chat session whenever messages settle
  useEffect(() => {
    if (!saveHistoryEnabled) return;
    if (messages.length === 0) return;
    if (!messages.some((m) => m.role === 'user')) return;
    if (messages.some((m) => m.isStreaming)) return;

    setChatSessions((prev) => {
      const existing = prev.find((s) => s.id === activeSessionId);
      const updatedSession: ChatSession = {
        id: activeSessionId,
        title: existing?.title || deriveSessionTitle(messages),
        messages: sanitizeMessagesForStorage(messages),
        updatedAt: formatSessionTimestamp(),
      };
      const rest = prev.filter((s) => s.id !== activeSessionId);
      const next = [updatedSession, ...rest].slice(0, 40);
      saveChatSessionsToStorage(next);
      return next;
    });
  }, [messages, activeSessionId, saveHistoryEnabled]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const appendMessage = useCallback(
    (
      role: 'user' | 'bot',
      text: string,
      options?: { action?: MessageAction; isError?: boolean; isStreaming?: boolean; speak?: boolean }
    ): string => {
      const id = createId();
      const msg: ChatMessage = {
        id,
        role,
        text,
        timestamp: formatNowTime(),
        action: options?.action,
        isError: options?.isError,
        isStreaming: options?.isStreaming,
      };
      setMessages((prev) => [...prev, msg]);
      if (role === 'bot' && (options?.speak || autoSpeak) && !options?.isStreaming) {
        speakText(text, speechLang);
      }
      return id;
    },
    [autoSpeak, speechLang]
  );

  // Folder Picker Logic (showDirectoryPicker with webkitdirectory fallback)
  const handleFolderFallbackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const firstPath = (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const rootName = firstPath.split('/')[0] || 'Chuna hua folder';
    const seen = new Map<string, 'directory' | 'file'>();
    for (const f of files) {
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const parts = rel.split('/');
      if (parts.length > 2) {
        seen.set(parts[1], 'directory');
      } else if (parts.length === 2) {
        seen.set(parts[1], 'file');
      } else {
        seen.set(f.name, 'file');
      }
      if (seen.size >= 30) break;
    }
    const entries = Array.from(seen.entries()).map(([name, kind]) => ({ name, kind }));
    appendMessage('bot', `Folder "${rootName}" khul gaya. Isme kul ${files.length} files hain 📁`, {
      action: {
        type: 'folder-list',
        folderName: rootName,
        totalCount: files.length,
        entries,
      },
    });
    setActiveView('chat');
  };

  const triggerRealFolderPick = useCallback(async () => {
    const win = window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        entries: () => AsyncIterable<[string, { kind: 'directory' | 'file' }]>;
      }>;
    };
    if (!win.showDirectoryPicker) {
      folderFallbackInputRef.current?.click();
      return;
    }
    try {
      const handle = await win.showDirectoryPicker();
      const entries: { name: string; kind: 'directory' | 'file' }[] = [];
      for await (const [name, entry] of handle.entries()) {
        entries.push({ name, kind: entry.kind });
        if (entries.length >= 30) break;
      }
      entries.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      appendMessage(
        'bot',
        `Folder "${handle.name}" khul gaya. Isme ${entries.length} cheezein dikh rahi hain 📁`,
        {
          action: {
            type: 'folder-list',
            folderName: handle.name,
            totalCount: entries.length,
            entries,
          },
        }
      );
      setActiveView('chat');
    } catch (err) {
      if (err && (err as { name?: string }).name === 'AbortError') {
        appendMessage('bot', 'Folder chunna cancel ho gaya.');
        return;
      }
      // Fallback for iframe / browser restrictions
      folderFallbackInputRef.current?.click();
    }
  }, [appendMessage]);

  // Photo loading & editing helpers
  const loadPhotoFile = useCallback(
    (file: File, announceInChat = false) => {
      const reader = new FileReader();
      reader.onload = () => {
        const src = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          setPhotoElement(img);
          setPhotoName(file.name);
          setPhotoState(DEFAULT_PHOTO_STATE);
          setPhotoHistory([]);
          setIsEditingPhotoInChat(true);
          setLastPhotoReply('Photo taiyaar hai! Bolo ya likho kya edit karna hai 🎨');
          if (announceInChat) {
            const previewUrl = createImageDataUrl(img, DEFAULT_PHOTO_STATE, 900);
            appendMessage(
              'bot',
              `"${file.name}" upload ho gayi! 🎨 Ab aap edit mode mein hain — bolo ya likho kya badalna hai (jaise "thoda bright aur warm karo", "black and white bana do", "upar caption likho"), ya "download" bolkar save karein. Band karne ke liye "edit band" bolein.`,
              {
                action: {
                  type: 'photo-preview',
                  dataUrl: previewUrl,
                  caption: file.name,
                },
              }
            );
          }
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    },
    [appendMessage]
  );

  const handlePhotoUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    loadPhotoFile(file, activeView === 'chat');
  };

  const handleUpdatePhotoState = useCallback(
    (next: PhotoEditState, recordUndo = false) => {
      if (recordUndo) {
        setPhotoHistory((prev) => [...prev.slice(-14), photoState]);
      }
      setPhotoState(next);
    },
    [photoState]
  );

  const handleUndoPhoto = useCallback(() => {
    setPhotoHistory((prev) => {
      if (!prev.length) return prev;
      const last = prev[prev.length - 1];
      setPhotoState(last);
      return prev.slice(0, -1);
    });
  }, []);

  const handleResetPhoto = useCallback(() => {
    setPhotoHistory((prev) => [...prev.slice(-14), photoState]);
    setPhotoState(DEFAULT_PHOTO_STATE);
    setLastPhotoReply('Photo wapas original look mein aa gayi ✨');
  }, [photoState]);

  const handleDownloadPhoto = useCallback(() => {
    if (!photoElement) return;
    const dataUrl = createImageDataUrl(photoElement, photoState, 1800);
    const a = document.createElement('a');
    const baseName = photoName.replace(/\.[^.]+$/, '') || 'hassaan-photo';
    a.href = dataUrl;
    a.download = `${baseName}-edited.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [photoElement, photoState, photoName]);

  const runAiPhotoEdit = useCallback(
    async (instruction: string, postResultToChat: boolean) => {
      if (!photoElement) {
        if (postResultToChat) {
          appendMessage('bot', 'Pehle koi photo upload kijiye, tab main edit kar paunga 🖼️', {
            action: { type: 'photo-trigger' },
          });
        }
        return;
      }

      setIsAiEditingPhoto(true);
      try {
        const imageBase64 = createCompactJpegBase64(photoElement, 448);
        const res = await fetch('/api/photo-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction,
            currentState: photoState,
            imageBase64,
            mimeType: 'image/jpeg',
          }),
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Photo edit failed.');
        }

        const nextState: PhotoEditState = {
          brightness: Number(data.state?.brightness ?? photoState.brightness),
          contrast: Number(data.state?.contrast ?? photoState.contrast),
          saturation: Number(data.state?.saturation ?? photoState.saturation),
          sepia: Number(data.state?.sepia ?? photoState.sepia),
          grayscale: Number(data.state?.grayscale ?? photoState.grayscale),
          blur: Number(data.state?.blur ?? photoState.blur),
          hueRotate: Number(data.state?.hueRotate ?? photoState.hueRotate),
          warmth: Number(data.state?.warmth ?? photoState.warmth),
          vignette: Number(data.state?.vignette ?? photoState.vignette),
          rotate: Number(data.state?.rotate ?? photoState.rotate),
          flipH: Boolean(data.state?.flipH ?? photoState.flipH),
          flipV: Boolean(data.state?.flipV ?? photoState.flipV),
          overlayText: String(data.state?.overlayText ?? ''),
          overlayPosition:
            data.state?.overlayPosition === 'top' ||
            data.state?.overlayPosition === 'center' ||
            data.state?.overlayPosition === 'bottom'
              ? data.state.overlayPosition
              : 'bottom',
          overlayColor: String(data.state?.overlayColor || '#FFFFFF'),
        };

        setPhotoHistory((prev) => [...prev.slice(-14), photoState]);
        setPhotoState(nextState);
        const reply = String(data.reply || 'Photo update ho gayi! ✨');
        setLastPhotoReply(reply);

        if (postResultToChat) {
          const previewUrl = createImageDataUrl(photoElement, nextState, 900);
          appendMessage('bot', reply, {
            action: {
              type: 'photo-preview',
              dataUrl: previewUrl,
              caption: photoName,
            },
          });
        } else if (autoSpeak) {
          speakText(reply, speechLang);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Photo edit mein dikkat aa gayi.';
        setLastPhotoReply(msg);
        if (postResultToChat) {
          appendMessage('bot', msg, { isError: true });
        }
      } finally {
        setIsAiEditingPhoto(false);
      }
    },
    [photoElement, photoState, photoName, appendMessage, autoSpeak, speechLang]
  );

  // Streaming AI Chat call to /api/chat
  const askAI = useCallback(
    async (prompt: string, mode: 'chat' | 'article', shouldSpeakBack: boolean) => {
      if (isBusy) {
        appendMessage('bot', 'Ruko, pehla jawab pura ho raha hai.');
        return;
      }
      setIsBusy(true);

      const historyPayload = messages
        .filter((m) => !m.isError && m.text.trim())
        .slice(-14)
        .map((m) => ({
          role: m.role === 'user' ? ('user' as const) : ('model' as const),
          text: m.text,
        }));
      historyPayload.push({ role: 'user', text: prompt });

      const botMsgId = createId();
      setMessages((prev) => [
        ...prev,
        {
          id: botMsgId,
          role: 'bot',
          text: '',
          timestamp: formatNowTime(),
          isStreaming: true,
        },
      ]);

      let fullText = '';

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            notes: notes.map((n) => n.text),
            mode,
          }),
        });

        if (!response.ok || !response.body) {
          let errMsg = 'Server se jawab nahi mil paya.';
          try {
            const errJson = await response.json();
            if (errJson?.error) errMsg = errJson.error;
          } catch {
            // ignore
          }
          throw new Error(errMsg);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        let wasBlocked = false;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const evt of events) {
            const line = evt.trim();
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            const parsed = JSON.parse(jsonStr);
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.blocked) {
              wasBlocked = true;
              fullText = String(parsed.text || BLOCKED_CONTENT_MESSAGE);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botMsgId
                    ? { ...m, text: fullText, isError: true, isStreaming: false }
                    : m
                )
              );
              continue;
            }
            if (parsed.text && !wasBlocked) {
              fullText += parsed.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === botMsgId ? { ...m, text: fullText } : m))
              );
            }
          }
        }

        const isBlockedReply =
          wasBlocked || fullText.trim() === BLOCKED_CONTENT_MESSAGE;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  text: fullText || 'Maaf kijiye, koi jawab nahi ban paya.',
                  isError: isBlockedReply,
                  isStreaming: false,
                }
              : m
          )
        );

        if ((shouldSpeakBack || autoSpeak) && fullText) {
          speakText(fullText, speechLang);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Connection mein dikkat aa gayi hai. Kripya dobara koshish karein.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? { ...m, text: message, isError: true, isStreaming: false }
              : m
          )
        );
      } finally {
        setIsBusy(false);
      }
    },
    [isBusy, messages, notes, appendMessage, autoSpeak, speechLang]
  );

  // Main Command Handler
  const handleCommand = useCallback(
    async (rawInput: string, fromVoice = false) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;

      const intent = parseCommand(trimmed, isEditingPhotoInChat);
      if (intent.type === 'empty') return;

      if (intent.type === 'new_chat') {
        stopSpeaking();
        setActiveSessionId(createId());
        setMessages([]);
        setIsEditingPhotoInChat(false);
        setActiveView('chat');
        appendMessage('bot', 'Nayi chat shuru ho gayi hai 😊 Purani chat history mein safe hai. Bataiye main aapki kya madad karu?', {
          speak: fromVoice,
        });
        return;
      }

      setActiveView('chat');
      appendMessage('user', trimmed);

      switch (intent.type) {
        case 'blocked': {
          appendMessage('bot', BLOCKED_CONTENT_MESSAGE, {
            isError: true,
            speak: fromVoice,
          });
          break;
        }

        case 'not_understood': {
          appendMessage(
            'bot',
            'Sorry main sawal nahi samjha 🤔 Thoda aur saaf bol ya likh kar batao, main zaroor madad karunga!',
            { speak: fromVoice }
          );
          break;
        }

        case 'song_search': {
          const loadingId = createId();
          setMessages((prev) => [
            ...prev,
            {
              id: loadingId,
              role: 'bot',
              text: '',
              timestamp: formatNowTime(),
              isStreaming: true,
            },
          ]);
          try {
            const res = await fetch('/api/songs/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query: intent.query }),
            });
            const data = await res.json();
            if (!res.ok || data.error) {
              throw new Error(data.error || 'Gana dhundhne mein dikkat aa gayi.');
            }
            const foundSongs: SongResult[] = Array.isArray(data.songs) ? data.songs : [];
            const resolvedQuery = String(data.query || intent.query);
            const replyText =
              foundSongs.length > 0
                ? `"${resolvedQuery}" ke liye ${foundSongs.length} full gane mil gaye 🎵 Play button dabakar yahin poora gana sunein:`
                : `"${resolvedQuery}" ke liye direct match nahi mila, par neeche YouTube, YT Music ya Spotify par full song turant sun sakte hain 🎵`;

            setMessages((prev) =>
              prev.map((m) =>
                m.id === loadingId
                  ? {
                      ...m,
                      text: replyText,
                      isStreaming: false,
                      action: {
                        type: 'song-results',
                        query: resolvedQuery,
                        songs: foundSongs,
                        youtubeSearchUrl: String(data.youtubeSearchUrl || ''),
                        spotifySearchUrl: String(data.spotifySearchUrl || ''),
                        ytMusicSearchUrl: String(data.ytMusicSearchUrl || ''),
                      },
                    }
                  : m
              )
            );
            if (fromVoice || autoSpeak) {
              speakText(replyText, speechLang);
            }
          } catch (err) {
            const errText =
              err instanceof Error ? err.message : 'Gana search karne mein dikkat aa gayi.';
            setMessages((prev) =>
              prev.map((m) =>
                m.id === loadingId
                  ? { ...m, text: errText, isError: true, isStreaming: false }
                  : m
              )
            );
          }
          break;
        }

        case 'ml_open': {
          setActiveView('ml');
          appendMessage(
            'bot',
            'Machine Learning Lab khol diya hai 🧠 Yahan aap Neural Networks, Regression, K-Means Clustering, CSV AutoML, Q-Learning RL, Computer Vision aur NLP sab live chala sakte hain!',
            { speak: fromVoice }
          );
          break;
        }

        case 'owner_open': {
          setActiveView('owner');
          appendMessage(
            'bot',
            'Mere Paas (Owner Console) khol diya hai 🔐 onlyone121121@gmail.com par 6-digit code bhejkar verify karein aur app usage analytics dekhein.',
            { speak: fromVoice }
          );
          break;
        }

        case 'install_app': {
          setInstallModalOpen(true);
          appendMessage(
            'bot',
            'Smart Zone ko Windows 11 ya Mobile par ek asli standalone App ke roop mein install karne ki window khol di hai 💻📱',
            { speak: fromVoice }
          );
          break;
        }

        case 'download_chat': {
          if (messages.length === 0) {
            appendMessage('bot', 'Abhi download karne ke liye koi chat messages nahi hain.', {
              speak: fromVoice,
            });
          } else {
            const lines = messages.map(
              (m) => `[${m.timestamp}] ${m.role === 'user' ? 'Aap' : 'Smart Zone'}: ${m.text}`
            );
            const blob = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `smart-zone-chat-${new Date().toISOString().slice(0, 10)}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            appendMessage('bot', 'Aapki chat history `.txt` file ke roop mein download ho rahi hai 💾', {
              speak: fromVoice,
            });
          }
          break;
        }

        case 'folder': {
          appendMessage('bot', 'Folder kholne ke liye neeche button dabao 📁', {
            action: { type: 'folder-trigger' },
            speak: fromVoice,
          });
          break;
        }

        case 'clear_notes': {
          setNotes([]);
          appendMessage('bot', 'Maine saari saved notes aur yaadein saaf kar di hain 🧹', {
            speak: fromVoice,
          });
          break;
        }

        case 'add_note': {
          if (!intent.noteText) {
            appendMessage(
              'bot',
              'Kya yaad rakhna hai? Jaise bolo: "yaad rakho kal 5 baje padhai" 📝',
              { speak: fromVoice }
            );
          } else {
            const newItem: NoteItem = {
              id: createId(),
              text: intent.noteText,
              createdAt: new Date().toLocaleDateString('hi-IN', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
            setNotes((prev) => [newItem, ...prev]);
            appendMessage('bot', `Theek hai, yaad rakh liya: "${intent.noteText}" 👍`, {
              speak: fromVoice,
            });
          }
          break;
        }

        case 'list_notes': {
          if (notes.length === 0) {
            appendMessage(
              'bot',
              'Abhi kuch bhi saved nahi hai 🤔 Kuch yaad rakhwane ke liye bolo "yaad rakho ...".',
              { speak: fromVoice }
            );
          } else {
            const formatted = notes.map((n, i) => `${i + 1}. ${n.text}`).join('\n');
            appendMessage('bot', `Mujhe ye sab yaad hai:\n${formatted}`, {
              speak: fromVoice,
            });
          }
          break;
        }

        case 'time': {
          const timeStr = new Date().toLocaleTimeString('hi-IN', {
            hour: '2-digit',
            minute: '2-digit',
          });
          appendMessage('bot', `Abhi samay hai ${timeStr} 🕒`, { speak: fromVoice });
          break;
        }

        case 'date': {
          const dateStr = new Date().toLocaleDateString('hi-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          });
          appendMessage('bot', `Aaj ki tarikh hai ${dateStr} 📅`, { speak: fromVoice });
          break;
        }

        case 'greeting': {
          appendMessage('bot', 'Hello! 😊 Bataiye aaj main aapki kya madad karu?', {
            speak: fromVoice,
          });
          break;
        }

        case 'photo_start': {
          appendMessage(
            'bot',
            'Photo edit karne ke liye neeche se apni photo chuno 🖼️ Phir aap bolkar ya Photo Studio mein live edit kar sakte hain.',
            {
              action: { type: 'photo-trigger' },
              speak: fromVoice,
            }
          );
          break;
        }

        case 'photo_exit': {
          setIsEditingPhotoInChat(false);
          appendMessage('bot', 'Edit mode band ho gaya 👍 Ab aap normal chat kar sakte hain.', {
            speak: fromVoice,
          });
          break;
        }

        case 'photo_save': {
          if (photoElement) {
            handleDownloadPhoto();
            appendMessage('bot', 'Aapki edited photo download ho rahi hai 💾', {
              speak: fromVoice,
            });
          } else {
            appendMessage('bot', 'Abhi koi photo upload nahi hai. Pehle photo chuno 🖼️', {
              action: { type: 'photo-trigger' },
              speak: fromVoice,
            });
          }
          break;
        }

        case 'photo_edit': {
          await runAiPhotoEdit(intent.instruction, true);
          break;
        }

        case 'open_url': {
          appendMessage('bot', intent.replyText, {
            action: {
              type: 'link',
              url: intent.url,
              label: intent.buttonLabel,
              siteName: intent.siteName,
            },
            speak: fromVoice,
          });
          break;
        }

        case 'article': {
          await askAI(intent.prompt, 'article', fromVoice);
          break;
        }

        case 'ai_chat': {
          await askAI(intent.prompt, 'chat', fromVoice);
          break;
        }
      }
    },
    [
      isEditingPhotoInChat,
      appendMessage,
      messages,
      notes,
      photoElement,
      handleDownloadPhoto,
      runAiPhotoEdit,
      askAI,
      autoSpeak,
      speechLang,
    ]
  );

  // Voice Recognition Toggle
  const toggleListening = useCallback(
    (target: 'chat' | 'photo' | 'songs' = 'chat') => {
      setVoiceNotice('');
      if (isListening && recognizerRef.current) {
        recognizerRef.current.stop();
        setIsListening(false);
        return;
      }

      const recognizer = createSpeechRecognizer();
      if (!recognizer) {
        setVoiceNotice(
          'Aapke browser mein voice recognition support nahi hai. Chrome ya Edge try karein, ya neeche type karein.'
        );
        return;
      }

      stopSpeaking();
      recognizer.lang = speechLang;
      recognizer.interimResults = true;
      recognizer.continuous = false;
      recognizer.maxAlternatives = 1;

      setVoiceTarget(target);
      voiceTriggeredRef.current = true;

      let finalTranscript = '';

      recognizer.onstart = () => {
        setIsListening(true);
      };

      recognizer.onresult = (event) => {
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalTranscript += text + ' ';
          } else {
            interim += text;
          }
        }
        if (target === 'chat') {
          setInputText((finalTranscript + interim).trim());
        }
      };

      recognizer.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setVoiceNotice('Microphone ki permission nahi mili. Browser settings mein mic allow karein.');
        } else if (event.error === 'no-speech') {
          setVoiceNotice('Koi awaaz sunai nahi di. Dobara mic dabakar bolein.');
        } else if (event.error !== 'aborted') {
          setVoiceNotice(`Voice input ruk gaya (${event.error}). Dobara koshish karein.`);
        }
      };

      recognizer.onend = () => {
        setIsListening(false);
        const spoken = finalTranscript.trim();
        if (spoken) {
          if (target === 'photo') {
            runAiPhotoEdit(spoken, false);
          } else if (target === 'songs') {
            searchSongsForPanel(spoken);
          } else {
            setInputText('');
            handleCommand(spoken, true);
          }
        }
      };

      recognizerRef.current = recognizer;
      try {
        recognizer.start();
      } catch {
        setIsListening(false);
      }
    },
    [isListening, speechLang, handleCommand, runAiPhotoEdit, searchSongsForPanel]
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = inputText.trim();
    if (!val || isBusy) return;
    setInputText('');
    handleCommand(val, false);
  };

  const handleChipClick = (chip: QuickChip) => {
    if (chip.isML) {
      setActiveView('ml');
      return;
    }
    if (chip.isSongs) {
      setActiveView('songs');
      return;
    }
    if (chip.isPhoto) {
      if (photoElement) {
        setActiveView('photo');
      } else {
        photoUploadInputRef.current?.click();
      }
      return;
    }
    if (chip.prefix) {
      setInputText(chip.prefix);
      setActiveView('chat');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleNewChat = () => {
    stopSpeaking();
    setActiveSessionId(createId());
    setMessages([]);
    setIsEditingPhotoInChat(false);
    setActiveView('chat');
    setMobileMenuOpen(false);
  };

  const handleSelectSession = (session: ChatSession) => {
    stopSpeaking();
    setActiveSessionId(session.id);
    setMessages(session.messages);
    setIsEditingPhotoInChat(false);
    setActiveView('chat');
    setMobileMenuOpen(false);
  };

  const handleDeleteSession = (sessionId: string) => {
    setChatSessions((prev) => {
      const next = prev.filter((s) => s.id !== sessionId);
      saveChatSessionsToStorage(next);
      return next;
    });
    if (sessionId === activeSessionId) {
      setActiveSessionId(createId());
      setMessages([]);
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadChatTranscript = () => {
    if (messages.length === 0) return;
    const lines = messages.map(
      (m) => `[${m.timestamp}] ${m.role === 'user' ? 'Aap' : 'Smart Zone'}: ${m.text}`
    );
    const blob = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-zone-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const navItems: { id: ActiveView; label: string }[] = [
    { id: 'chat', label: 'Chat' },
    { id: 'songs', label: 'Songs' },
    { id: 'ml', label: 'ML Lab' },
    { id: 'photo', label: 'Photo Studio' },
    { id: 'notes', label: 'Yaadein' },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4 bg-white px-4 py-5 dark:bg-[#131724]">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-0.5">
        {/* Quick Utilities */}
        <div className="space-y-1.5">
          <p className="px-2.5 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
            Quick Tools
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setActiveView('ml');
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <BrainCircuit className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">ML Lab (Machine Learning)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setActiveView('songs');
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <Music2 className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">World Songs</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              triggerRealFolderPick();
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <FolderOpen className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">Folder Chuno</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setActiveView('photo');
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">Photo Studio</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setActiveView('commands');
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <BookOpen className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">Commands Guide</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setActiveView('owner');
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <KeyRound className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">Mere Paas (Owner Key)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (isInstallable && !isInstalled) {
                installPWA();
              } else {
                setInstallModalOpen(true);
              }
            }}
            className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
          >
            <Download className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            <span className="truncate">
              {isInstalled ? 'Downloads & Backup' : 'Download / Install App'}
            </span>
          </button>
        </div>

        {/* Mobile Nav Links inside Drawer */}
        <div className="space-y-1 md:hidden">
          <p className="px-2.5 text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
            Sections
          </p>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                activeView === item.id
                  ? 'bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/15 dark:text-[#C7D2FE]'
                  : 'text-[#111827] hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'notes' && notes.length > 0 && (
                <span className="font-mono text-xs tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
                  {notes.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Chat History List (click any old chat to continue from where you left off) */}
        <div className="border-t border-[#E5E8F0] pt-5 dark:border-[#232A3E]">
          <div className="flex items-center justify-between px-2.5">
            <span className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
              Chat History
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
              {chatSessions.length}
            </span>
          </div>
          {chatSessions.length === 0 ? (
            <p className="mt-2 px-2.5 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              {saveHistoryEnabled
                ? 'Aapki purani chats yahan save hongi. Kisi par bhi click karke aage se continue kar sakte hain.'
                : 'History save abhi Off hai. Neeche se On karein.'}
            </p>
          ) : (
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto pr-0.5">
              {chatSessions.map((session) => {
                const isCurrent = session.id === activeSessionId && activeView === 'chat';
                return (
                  <div
                    key={session.id}
                    className={`group flex items-center gap-1 rounded-xl transition-colors ${
                      isCurrent
                        ? 'bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/15 dark:text-[#C7D2FE]'
                        : 'text-[#334155] hover:bg-[#F1F3F9] dark:text-[#CBD5E1] dark:hover:bg-[#1C2235]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSession(session)}
                      className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left"
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{session.title}</p>
                        <p className="truncate text-[10px] opacity-65 tabular-nums">
                          {session.messages.length} msgs · {session.updatedAt}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(session.id)}
                      aria-label={`Delete chat ${session.title}`}
                      className="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] opacity-70 transition-colors hover:bg-red-50 hover:text-[#DC2626] hover:opacity-100 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Saved Yaadein Preview */}
        <div className="border-t border-[#E5E8F0] pt-5 dark:border-[#232A3E]">
          <div className="flex items-center justify-between px-2.5">
            <span className="text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
              Yaadein
            </span>
            <button
              type="button"
              onClick={() => {
                setActiveView('notes');
                setMobileMenuOpen(false);
              }}
              className="text-xs font-medium text-[#4338CA] hover:underline dark:text-[#818CF8]"
            >
              <span className="tabular-nums">{notes.length}</span> saved
            </button>
          </div>
          {notes.length === 0 ? (
            <p className="mt-2 px-2.5 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              Bolo &ldquo;yaad rakho ...&rdquo; aur Hassaan usse hamesha yaad rakhega.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-1.5 px-2.5">
              {notes.slice(0, 3).map((note) => (
                <li
                  key={note.id}
                  className="truncate text-xs leading-relaxed text-[#334155] dark:text-[#CBD5E1]"
                  title={note.text}
                >
                  • {note.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Sidebar Footer: History Save, Voice, Language & Theme Controls */}
      <div className="space-y-2.5 border-t border-[#E5E8F0] pt-4 dark:border-[#232A3E]">
        {/* Save Chat History Toggle */}
        <button
          type="button"
          onClick={() => setSaveHistoryEnabled((v) => !v)}
          className="flex min-h-[38px] w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
        >
          <span className="inline-flex items-center gap-2">
            <History
              className={`h-4 w-4 ${
                saveHistoryEnabled ? 'text-[#4338CA] dark:text-[#818CF8]' : 'text-[#64748B]'
              }`}
            />
            <span>History Save</span>
          </span>
          <span className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
            {saveHistoryEnabled ? 'On' : 'Off'}
          </span>
        </button>

        {/* Background Picture Toggle */}
        <button
          type="button"
          onClick={() => setShowWallpaper((v) => !v)}
          className="flex min-h-[38px] w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
        >
          <span className="inline-flex items-center gap-2">
            <ImageIcon
              className={`h-4 w-4 ${
                showWallpaper ? 'text-[#4338CA] dark:text-[#818CF8]' : 'text-[#64748B]'
              }`}
            />
            <span>Background Photo</span>
          </span>
          <span className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
            {showWallpaper ? 'On' : 'Off'}
          </span>
        </button>

        {/* Auto-Speak Toggle */}
        <button
          type="button"
          onClick={() => {
            if (autoSpeak) stopSpeaking();
            setAutoSpeak((v) => !v);
          }}
          className="flex min-h-[38px] w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
        >
          <span className="inline-flex items-center gap-2">
            {autoSpeak ? (
              <Volume2 className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#64748B]" />
            )}
            <span>Awaaz (Voice Reply)</span>
          </span>
          <span className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
            {autoSpeak ? 'On' : 'Off'}
          </span>
        </button>

        {/* Speech Language Segmented Control */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
          <button
            type="button"
            onClick={() => setSpeechLang('hi-IN')}
            className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              speechLang === 'hi-IN'
                ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
            }`}
          >
            Hindi / Hinglish
          </button>
          <button
            type="button"
            onClick={() => setSpeechLang('en-IN')}
            className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              speechLang === 'en-IN'
                ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
            }`}
          >
            English
          </button>
        </div>

        {/* Light / Dark Mode Switch */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              theme === 'light'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#525B6D] hover:text-white dark:text-[#94A3B8]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              theme === 'dark'
                ? 'bg-[#1C2235] text-white shadow-xs'
                : 'text-[#525B6D] hover:text-[#111827]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#F6F7FB] text-[#111827] dark:bg-[#0B0E17] dark:text-[#F1F5F9]">
      {/* Hidden native inputs for photo upload & fallback folder pick */}
      <input
        ref={photoUploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoUploadChange}
      />
      <input
        ref={folderFallbackInputRef}
        type="file"
        multiple
        // @ts-expect-error webkitdirectory is supported by Chromium/WebKit browsers
        webkitdirectory=""
        className="hidden"
        onChange={handleFolderFallbackChange}
      />

      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#E5E8F0] bg-white px-4 sm:px-6 dark:border-[#232A3E] dark:bg-[#131724]">
        {/* Zone 1: Brand wordmark (plus mobile drawer trigger on narrow screens) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#525B6D] transition-colors hover:bg-[#F1F3F9] hover:text-[#111827] lg:hidden dark:text-[#94A3B8] dark:hover:bg-[#1C2235] dark:hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveView('chat')}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 dark:text-white"
          >
            <img
              src="/smart-zone-icon.png"
              alt="Smart Zone Icon"
              className="h-8 w-8 rounded-lg object-cover shrink-0 shadow-2xs"
            />
            <span>Smart Zone</span>
          </button>
        </div>

        {/* Zone 2: 4 clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#4338CA] dark:text-[#A5B4FC]'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#4338CA] dark:bg-[#818CF8]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={handleNewChat}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Nayi Chat</span>
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col border-r border-[#E5E8F0] bg-white dark:border-[#232A3E] dark:bg-[#131724]">
            <div className="flex h-14 items-center justify-between border-b border-[#E5E8F0] px-4 dark:border-[#232A3E]">
              <div className="flex items-center gap-2">
                <img
                  src="/smart-zone-icon.png"
                  alt="Smart Zone Icon"
                  className="h-7 w-7 rounded-lg object-cover shrink-0"
                />
                <span className="font-display text-base font-bold text-[#111827] dark:text-white">
                  Smart Zone
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#525B6D] hover:bg-[#F1F3F9] dark:text-[#94A3B8] dark:hover:bg-[#1C2235]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{SidebarContent}</div>
          </aside>
        </div>
      )}

      {/* Workspace Body: Desktop Sidebar + Main Viewport */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-[272px] shrink-0 border-r border-[#E5E8F0] lg:block dark:border-[#232A3E]">
          {SidebarContent}
        </aside>

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {showWallpaper && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
            >
              <img
                src={WALLPAPER_IMAGE_PATH}
                alt=""
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#F6F7FB]/65 via-[#F6F7FB]/48 to-[#F6F7FB]/74 dark:from-[#0B0E17]/72 dark:via-[#0B0E17]/58 dark:to-[#0B0E17]/78" />
            </div>
          )}

          {activeView === 'chat' && (
            <div className="relative z-10 flex h-full flex-col overflow-hidden">
              {/* Active Photo Edit Banner inside Chat */}
              {isEditingPhotoInChat && photoElement && (
                <div className="border-b border-[#E5E8F0] bg-[#EEF2FF]/85 px-4 py-2.5 backdrop-blur-sm dark:border-[#232A3E] dark:bg-[#191F38]/85">
                  <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[#3730A3] dark:text-[#C7D2FE]">
                      <ImageIcon className="h-4 w-4 shrink-0" />
                      <span className="font-medium truncate max-w-[200px] sm:max-w-xs">
                        Photo Edit Mode: {photoName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveView('photo')}
                        className="rounded-md bg-white px-2.5 py-1 font-medium text-[#111827] shadow-2xs transition-colors hover:bg-[#F1F3F9] whitespace-nowrap dark:bg-[#232A3E] dark:text-white"
                      >
                        Studio Kholein
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPhoto}
                        className="rounded-md bg-[#4338CA] px-2.5 py-1 font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1]"
                      >
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingPhotoInChat(false)}
                        className="rounded-md px-2 py-1 font-medium text-[#525B6D] hover:text-[#111827] whitespace-nowrap dark:text-[#94A3B8] dark:hover:text-white"
                      >
                        Edit Band
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Mobile/Tablet Chat History Strip (desktop already has sidebar visible) */}
              {chatSessions.length > 0 && (
                <div className="border-b border-[#E5E8F0] bg-white/85 px-4 py-2 backdrop-blur-sm lg:hidden dark:border-[#232A3E] dark:bg-[#131724]/85">
                  <div className="no-scrollbar mx-auto flex max-w-3xl items-center gap-2 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(true)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#525B6D] whitespace-nowrap shrink-0 hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>History ({chatSessions.length})</span>
                    </button>
                    {chatSessions.slice(0, 6).map((session) => {
                      const isCurrent = session.id === activeSessionId;
                      return (
                        <button
                          key={session.id}
                          type="button"
                          onClick={() => handleSelectSession(session)}
                          className={`min-h-[32px] max-w-[160px] truncate rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            isCurrent
                              ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                              : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                          }`}
                        >
                          {session.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Scrollable Chat Conversation Area */}
              <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
                  {messages.length === 0 ? (
                    <div className="py-6 sm:py-12">
                      <div
                        className={
                          showWallpaper
                            ? 'inline-block rounded-2xl bg-white/75 px-4 py-3 backdrop-blur-md dark:bg-[#0B0E17]/70'
                            : ''
                        }
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src="/smart-zone-icon.png"
                            alt="Smart Zone"
                            className="h-12 w-12 rounded-2xl object-cover shrink-0 shadow-sm"
                          />
                          <div>
                            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827] [text-wrap:balance] sm:text-4xl dark:text-white">
                              Smart Zone
                            </h1>
                            <p className="text-xs font-medium text-[#4338CA] dark:text-[#A5B4FC]">
                              Machine Learning Software Application &amp; AI Assistant
                            </p>
                          </div>
                        </div>
                        <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                          Machine Learning Lab (Neural Networks, AutoML, Q-Learning, Vision &amp; NLP), 600% Sound World Songs, Notes Memory, Photo Studio aur Smart Voice Chat — sab ek standalone software app mein.
                        </p>
                      </div>

                      {/* 10 Interactive Starter Action Buttons */}
                      <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                        {QUICK_CHIPS.map((chip) => {
                          const Icon = chip.icon;
                          return (
                            <button
                              key={chip.label}
                              type="button"
                              onClick={() => handleChipClick(chip)}
                              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-white/88 px-3.5 py-2.5 text-left text-sm font-medium text-[#111827] backdrop-blur-md transition-all hover:border-[#4338CA] hover:bg-[#EEF2FF]/90 dark:border-[#232A3E] dark:bg-[#131724]/86 dark:text-[#E2E8F0] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2136]"
                            >
                              <Icon className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
                              <span className="truncate">{chip.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Subtle Voice & Command Examples */}
                      <div className="mt-8 border-t border-[#E5E8F0]/70 pt-6 dark:border-[#232A3E]/70">
                        <p
                          className={`text-xs font-medium text-[#334155] dark:text-[#CBD5E1] ${
                            showWallpaper
                              ? 'inline-block rounded-lg bg-white/75 px-2.5 py-1 backdrop-blur-sm dark:bg-[#0B0E17]/65'
                              : ''
                          }`}
                        >
                          Kuch turant try karne ke commands
                        </p>
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {[
                            'arijit singh ka kesariya gana bajao',
                            'pasoori song sunao',
                            'yaad rakho kal 5 baje padhai',
                            'app download karo',
                          ].map((cmd) => (
                            <button
                              key={cmd}
                              type="button"
                              onClick={() => handleCommand(cmd, false)}
                              className="flex min-h-[42px] items-center justify-between rounded-xl border border-[#E5E8F0] bg-white/85 px-3.5 py-2 text-left text-sm text-[#1E293B] backdrop-blur-md transition-colors hover:border-[#4338CA] hover:text-[#111827] dark:border-[#232A3E] dark:bg-[#131724]/85 dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-white"
                            >
                              <span className="truncate">&ldquo;{cmd}&rdquo;</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-45" />
                            </button>
                          ))}
                        </div>

                        {!isInstalled && (
                          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E8F0] bg-white/88 px-4 py-3 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/88">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#111827] dark:text-white">
                                Windows 11 aur Mobile mein Mukammal App Install Karein
                              </p>
                              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                                Koi link ya shortcut nahi — Start Menu, Desktop aur App Drawer mein asli standalone App ke roop mein save karein.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (isInstallable) {
                                  installPWA();
                                } else {
                                  setInstallModalOpen(true);
                                }
                              }}
                              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#4338CA] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>{isInstallable ? 'Install Smart Zone' : 'Install App'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-4 py-3 sm:max-w-[82%] ${
                            msg.role === 'user'
                              ? 'bg-[#4338CA] text-white dark:bg-[#4F46E5]'
                              : msg.isError
                              ? 'border border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/35 dark:text-red-200'
                              : 'border border-[#E5E8F0] bg-white text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#F1F5F9]'
                          }`}
                        >
                          {msg.isStreaming && !msg.text ? (
                            <div className="flex items-center gap-2 text-sm text-[#525B6D] dark:text-[#94A3B8]">
                              <Loader2 className="h-4 w-4 animate-spin text-[#4338CA] dark:text-[#818CF8]" />
                              <span>Soch raha hu...</span>
                            </div>
                          ) : msg.role === 'user' ? (
                            <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                          ) : (
                            <MessageContent text={msg.text} />
                          )}

                          {/* Interactive Action Cards inside Bot Replies */}
                          {msg.action?.type === 'link' && (
                            <a
                              href={msg.action.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-3 flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:hover:border-[#6366F1]"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium">{msg.action.label}</p>
                                <p className="truncate text-xs font-normal text-[#525B6D] dark:text-[#94A3B8]">
                                  {msg.action.siteName} · Naye tab mein khulega
                                </p>
                              </div>
                              <ExternalLink className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
                            </a>
                          )}

                          {msg.action?.type === 'folder-trigger' && (
                            <button
                              type="button"
                              onClick={triggerRealFolderPick}
                              className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                            >
                              <FolderOpen className="h-4 w-4" />
                              <span>Folder Chuno</span>
                            </button>
                          )}

                          {msg.action?.type === 'folder-list' && (
                            <div className="mt-3 overflow-hidden rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] dark:border-[#232A3E] dark:bg-[#0B0E17]">
                              <div className="flex items-center justify-between border-b border-[#E5E8F0] px-3.5 py-2 text-xs text-[#525B6D] dark:border-[#232A3E] dark:text-[#94A3B8]">
                                <span className="font-medium text-[#111827] dark:text-white">
                                  {msg.action.folderName}
                                </span>
                                <span className="font-mono tabular-nums">
                                  {msg.action.totalCount} items
                                </span>
                              </div>
                              {msg.action.entries.length === 0 ? (
                                <p className="px-3.5 py-3 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                                  Khali folder
                                </p>
                              ) : (
                                <ul className="max-h-56 divide-y divide-[#E5E8F0]/70 overflow-y-auto px-3.5 py-1 text-xs font-mono dark:divide-[#232A3E]/70">
                                  {msg.action.entries.map((entry, idx) => (
                                    <li key={idx} className="flex items-center gap-2 py-1.5">
                                      {entry.kind === 'directory' ? (
                                        <Folder className="h-3.5 w-3.5 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
                                      ) : (
                                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />
                                      )}
                                      <span className="truncate text-[#111827] dark:text-[#E2E8F0]">
                                        {entry.name}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}

                          {msg.action?.type === 'photo-trigger' && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => photoUploadInputRef.current?.click()}
                                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                              >
                                <ImageIcon className="h-4 w-4" />
                                <span>Photo Chuno</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveView('photo')}
                                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#ECEFF6] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                              >
                                <SlidersHorizontal className="h-4 w-4" />
                                <span>Photo Studio</span>
                              </button>
                            </div>
                          )}

                          {msg.action?.type === 'photo-preview' && (
                            <div className="mt-3 space-y-2.5">
                              <img
                                src={msg.action.dataUrl}
                                alt={msg.action.caption || 'Edited photo preview'}
                                referrerPolicy="no-referrer"
                                className="max-h-72 w-auto rounded-xl border border-[#E5E8F0] object-contain dark:border-[#232A3E]"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={handleDownloadPhoto}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1]"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Download PNG</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveView('photo')}
                                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#ECEFF6] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                                >
                                  <SlidersHorizontal className="h-3.5 w-3.5" />
                                  <span>Studio mein Fine-Tune</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {msg.action?.type === 'song-results' && (
                            <SongCardList
                              songs={msg.action.songs}
                              query={msg.action.query}
                              youtubeSearchUrl={msg.action.youtubeSearchUrl}
                              spotifySearchUrl={msg.action.spotifySearchUrl}
                              ytMusicSearchUrl={msg.action.ytMusicSearchUrl}
                              activeSongId={activeSong?.id || null}
                              resolvingSongId={resolvingSongId}
                              isPlaying={isAudioPlaying}
                              onTogglePlay={handleTogglePlaySong}
                              compact
                            />
                          )}
                        </div>

                        {/* Message Footer: Timestamp + Copy / Speak Actions */}
                        <div className="mt-1.5 flex items-center gap-2.5 px-1 text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                          <span>{msg.timestamp}</span>
                          {msg.role === 'bot' && !msg.isStreaming && msg.text && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => speakText(msg.text, speechLang)}
                                className="inline-flex items-center gap-1 transition-colors hover:text-[#111827] dark:hover:text-white"
                              >
                                <Volume2 className="h-3 w-3" />
                                <span>Suno</span>
                              </button>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.text)}
                                className="inline-flex items-center gap-1 transition-colors hover:text-[#111827] dark:hover:text-white"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="h-3 w-3 text-[#059669]" />
                                    <span className="text-[#059669]">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
              </div>

              {/* Bottom Composer Dock */}
              <div className="shrink-0 border-t border-[#E5E8F0] bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 dark:border-[#232A3E] dark:bg-[#131724]/90">
                <div className="mx-auto w-full max-w-3xl space-y-2.5">
                  {/* Voice Error Notice */}
                  {voiceNotice && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                      <span>{voiceNotice}</span>
                      <button
                        type="button"
                        onClick={() => setVoiceNotice('')}
                        aria-label="Dismiss notice"
                        className="shrink-0 p-1 hover:opacity-75"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Compact horizontal chips strip when chat is active */}
                  {messages.length > 0 && (
                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {QUICK_CHIPS.map((chip) => {
                        const Icon = chip.icon;
                        return (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => handleChipClick(chip)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1 text-xs font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#111827] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-white"
                          >
                            <Icon className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                            <span>{chip.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Unified Text + Voice Form */}
                  <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => photoUploadInputRef.current?.click()}
                      title="Photo upload / edit"
                      aria-label="Photo upload"
                      className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] text-[#525B6D] transition-colors hover:border-[#4338CA] hover:text-[#111827] shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8] dark:hover:border-[#6366F1] dark:hover:text-white"
                    >
                      <ImageIcon className="h-4.5 w-4.5" />
                    </button>

                    <input
                      ref={inputRef}
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder={
                        isEditingPhotoInChat
                          ? 'Photo edit command likho (ya "download" / "edit band")...'
                          : 'Kuch bhi poocho ya command likho...'
                      }
                      className="min-h-[46px] flex-1 min-w-0 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-4 text-[15px] text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:placeholder:text-[#64748B] dark:focus:border-[#6366F1] dark:focus:bg-[#131724]"
                    />

                    {/* Primary Tactile Voice Mic Button */}
                    <button
                      type="button"
                      onClick={() => toggleListening('chat')}
                      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 sm:px-4 ${
                        isListening && voiceTarget === 'chat'
                          ? 'bg-[#DC2626] text-white'
                          : 'border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] hover:border-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#F1F5F9] dark:hover:border-[#6366F1] dark:hover:bg-[#1B2136]'
                      }`}
                      aria-label={isListening ? 'Bolna band karein' : 'Bolne ke liye dabao'}
                    >
                      {isListening && voiceTarget === 'chat' ? (
                        <>
                          <MicOff className="h-4 w-4" />
                          <span className="hidden sm:inline">Sun raha hu...</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
                          <span className="hidden sm:inline">Bolein</span>
                        </>
                      )}
                    </button>

                    <button
                      type="submit"
                      disabled={isBusy || isAiEditingPhoto || !inputText.trim()}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] disabled:opacity-45 whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                    >
                      {isBusy || isAiEditingPhoto ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span className="hidden sm:inline">Bhejo</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {activeView === 'songs' && (
            <div className="relative z-10 h-full overflow-y-auto">
              <SongsPanel
                query={songsQuery}
                songs={songsList}
                youtubeSearchUrl={songsLinks.youtubeSearchUrl}
                spotifySearchUrl={songsLinks.spotifySearchUrl}
                ytMusicSearchUrl={songsLinks.ytMusicSearchUrl}
                isLoading={isSearchingSongs}
                error={songsError}
                activeSongId={activeSong?.id || null}
                resolvingSongId={resolvingSongId}
                isPlaying={isAudioPlaying}
                isListening={isListening && voiceTarget === 'songs'}
                onSearchSongs={searchSongsForPanel}
                onTogglePlay={handleTogglePlaySong}
                onToggleVoiceForSongs={() => toggleListening('songs')}
              />
            </div>
          )}

          {activeView === 'ml' && (
            <div className="relative z-10 h-full overflow-y-auto">
              <MLStudio />
            </div>
          )}

          {activeView === 'photo' && (
            <div className="relative z-10 h-full overflow-y-auto">
              <PhotoStudio
                imageElement={photoElement}
                imageName={photoName}
                editState={photoState}
                canUndo={photoHistory.length > 0}
                isAiEditing={isAiEditingPhoto}
                lastReply={lastPhotoReply}
                isListening={isListening && voiceTarget === 'photo'}
                onSelectPhotoFile={(file) => loadPhotoFile(file, false)}
                onUpdateState={handleUpdatePhotoState}
                onAiInstruction={(inst) => runAiPhotoEdit(inst, false)}
                onUndo={handleUndoPhoto}
                onReset={handleResetPhoto}
                onDownload={handleDownloadPhoto}
                onToggleVoiceForPhoto={() => toggleListening('photo')}
              />
            </div>
          )}

          {activeView === 'notes' && (
            <div className="relative z-10 h-full overflow-y-auto">
              <NotesPanel
                notes={notes}
                onAddNote={(text) =>
                  setNotes((prev) => [
                    {
                      id: createId(),
                      text,
                      createdAt: new Date().toLocaleDateString('hi-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    },
                    ...prev,
                  ])
                }
                onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
                onClearNotes={() => setNotes([])}
              />
            </div>
          )}

          {activeView === 'commands' && (
            <div className="relative z-10 h-full overflow-y-auto">
              <CommandsPanel
                onRunCommand={(cmd, autoSend) => {
                  setActiveView('chat');
                  if (autoSend) {
                    handleCommand(cmd, false);
                  } else {
                    setInputText(cmd);
                    requestAnimationFrame(() => inputRef.current?.focus());
                  }
                }}
              />
            </div>
          )}

          {activeView === 'owner' && (
            <div className="relative z-10 h-full overflow-y-auto">
              <OwnerPanel />
            </div>
          )}

          {/* Global Full Song & Sound Booster Player Bar */}
          {activeSong && (() => {
            const showYoutubePlayer = Boolean(
              activeSong.videoId && (preferVideoMode || !activeSong.fullAudioUrl)
            );
            const showAudioPlayer = !showYoutubePlayer && Boolean(activeSong.fullAudioUrl || activeSong.previewUrl);

            return (
              <div className="relative z-20 shrink-0 border-t border-[#E5E8F0] bg-[#EEF2FF]/95 px-4 py-2.5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#151B30]/95">
                <div className="mx-auto max-w-5xl space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {showYoutubePlayer && activeSong.videoId && !isPlayerExpanded && (
                        <div className="relative h-10 w-18 shrink-0 overflow-hidden rounded-lg border border-[#CBD2E1] bg-black dark:border-[#2E3856]">
                          <iframe
                            ref={youtubeIframeRef}
                            src={`https://www.youtube.com/embed/${activeSong.videoId}?autoplay=1&rel=0&playsinline=1&enablejsapi=1`}
                            title={activeSong.title}
                            onLoad={() => {
                              forceYoutubeMaxVolume();
                              setTimeout(forceYoutubeMaxVolume, 500);
                              setTimeout(forceYoutubeMaxVolume, 1400);
                            }}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full border-0"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleTogglePlaySong(activeSong)}
                        aria-label={isAudioPlaying ? 'Pause song' : 'Play song'}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4338CA] text-white transition-colors hover:bg-[#3730A3] dark:bg-[#6366F1]"
                      >
                        {isAudioPlaying ? (
                          <Pause className="h-4 w-4 fill-current" />
                        ) : (
                          <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#111827] dark:text-white">
                          {activeSong.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          <span className="truncate">{activeSong.artist}</span>
                          {activeSong.durationText && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 font-mono tabular-nums">
                                {activeSong.durationText}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0 font-medium text-[#4338CA] dark:text-[#A5B4FC]">
                            {showAudioPlayer ? `Sound ${Math.round(soundBoost * 100)}%` : 'Full Volume'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {showAudioPlayer && (
                      <div className="hidden md:flex flex-1 max-w-xs items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
                          {formatPlayerSeconds(audioCurrentTime)}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(1, Math.floor(audioDuration))}
                          value={Math.floor(audioCurrentTime)}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (audioRef.current) {
                              audioRef.current.currentTime = val;
                            }
                            setAudioCurrentTime(val);
                          }}
                          aria-label="Song progress"
                          className="h-1 flex-1 cursor-pointer accent-[#4338CA] dark:accent-[#818CF8]"
                        />
                        <span className="font-mono text-[11px] tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
                          {formatPlayerSeconds(audioDuration)}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {showAudioPlayer && (
                        <>
                          <div
                            className="inline-flex items-center overflow-hidden rounded-lg border border-[#CBD2E1] bg-white dark:border-[#2E3856] dark:bg-[#0B0E17]"
                            role="group"
                            aria-label="Sound volume boost"
                          >
                            {[
                              { level: 1.5, label: '150%' },
                              { level: 3, label: '300%' },
                              { level: 4.5, label: '450%' },
                              { level: 6, label: '600% Max' },
                            ].map((opt) => (
                              <button
                                key={opt.level}
                                type="button"
                                onClick={() => setSoundBoost(opt.level)}
                                className={`min-h-[30px] px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                  soundBoost === opt.level
                                    ? 'bg-[#4338CA] text-white dark:bg-[#6366F1]'
                                    : 'text-[#334155] hover:bg-[#EEF2FF] dark:text-[#CBD5E1] dark:hover:bg-[#1E2540]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setBassBoost((prev) => !prev)}
                            className={`inline-flex min-h-[30px] items-center rounded-lg border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                              bassBoost
                                ? 'border-[#4338CA] bg-[#4338CA]/10 text-[#4338CA] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#A5B4FC]'
                                : 'border-[#CBD2E1] bg-white text-[#525B6D] dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                            }`}
                          >
                            Bass+
                          </button>
                        </>
                      )}

                      {activeSong.videoId && activeSong.fullAudioUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            if (showAudioPlayer) {
                              if (audioRef.current) audioRef.current.pause();
                              setPreferVideoMode(true);
                              setIsAudioPlaying(true);
                              setIsPlayerExpanded(true);
                            } else {
                              postYoutubeCommand('stopVideo');
                              setPreferVideoMode(false);
                              if (activeSong.fullAudioUrl) {
                                startBoostedAudioPlayback(activeSong.fullAudioUrl, activeSong.durationMs);
                              }
                            }
                          }}
                          className="inline-flex min-h-[30px] items-center rounded-lg border border-[#CBD2E1] bg-white px-2.5 text-[11px] font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                        >
                          {showAudioPlayer ? 'Video' : 'Loud Audio'}
                        </button>
                      )}

                      {showYoutubePlayer && activeSong.videoId && (
                        <>
                          <button
                            type="button"
                            onClick={forceYoutubeMaxVolume}
                            title="YouTube sound 100% full karein"
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#CBD2E1] bg-white px-2 text-[11px] font-medium text-[#4338CA] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#A5B4FC]"
                          >
                            <Volume2 className="h-3 w-3" />
                            <span>Max</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsPlayerExpanded((prev) => !prev)}
                            aria-label={isPlayerExpanded ? 'Mini player' : 'Expand player'}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#CBD2E1] bg-white px-2 text-[11px] font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                          >
                            {isPlayerExpanded ? (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Mini</span>
                              </>
                            ) : (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Player</span>
                              </>
                            )}
                          </button>
                        </>
                      )}

                      <a
                        href={activeSong.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#CBD2E1] bg-white px-2.5 text-[11px] font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#2E3856] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={handleStopAudio}
                        aria-label="Close player"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#525B6D] hover:bg-white/60 hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {showYoutubePlayer && activeSong.videoId && isPlayerExpanded && (
                    <div className="overflow-hidden rounded-xl border border-[#CBD2E1] bg-black dark:border-[#2E3856]">
                      <iframe
                        ref={youtubeIframeRef}
                        src={`https://www.youtube.com/embed/${activeSong.videoId}?autoplay=1&rel=0&playsinline=1&enablejsapi=1`}
                        title={activeSong.title}
                        onLoad={() => {
                          forceYoutubeMaxVolume();
                          setTimeout(forceYoutubeMaxVolume, 500);
                          setTimeout(forceYoutubeMaxVolume, 1400);
                        }}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-44 w-full border-0 sm:h-52"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </main>
      </div>

      {/* Offline Status Notice */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-md dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Offline Mode — Saved chats aur notes available hain</span>
        </div>
      )}

      {/* Windows 11 & Mobile App Install Modal */}
      <InstallAppModal
        isOpen={installModalOpen}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        platform={platform}
        inIframe={inIframe}
        hasChatMessages={messages.length > 0}
        onInstallNative={installPWA}
        onDownloadChatTranscript={handleDownloadChatTranscript}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
}
