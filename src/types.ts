export type ActiveView = 'chat' | 'ppt' | 'alfiyyah' | 'studio' | 'songs' | 'game' | 'ml' | 'photo' | 'film' | 'video_editor' | 'notes' | 'commands' | 'owner';
export type AppMode = 'online' | 'offline';
export type StudioToolType = 'question_paper' | 'thesis' | 'project_analyze' | 'book' | 'study_extra' | 'khutbah';

export interface KhutbahConfig {
  khutbahType: 'jumuah' | 'eid_fitr' | 'eid_adha' | 'nikah' | 'ramadan' | 'special';
  islamicMonth: string;
  islamicDay: string;
  arabicStyle: 'pure_arabic' | 'arabic_urdu' | 'arabic_hinglish' | 'arabic_english';
  durationTone: string;
}

export interface SavedStudioDoc {
  id: string;
  toolType: StudioToolType;
  title: string;
  content: string;
  wordCount: number;
  language: string;
  createdAt: string;
}

export interface SongResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  previewUrl: string;
  fullAudioUrl?: string;
  savedSongId?: string;
  isOfflineSaved?: boolean;
  videoId?: string;
  durationMs: number;
  durationText?: string;
  releaseYear: string;
  genre: string;
  youtubeUrl: string;
  ytMusicUrl: string;
  spotifyUrl: string;
  jioSaavnUrl: string;
}

export interface SavedOfflineSongMeta {
  id: string;
  sourceSongId: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  durationMs: number;
  durationText: string;
  releaseYear: string;
  mimeType: string;
  sizeBytes: number;
  savedAt: string;
  savedTimestamp: number;
  isLocalUpload?: boolean;
}

export type SongGenreStyle =
  | 'bollywood_romantic'
  | 'punjabi_beat'
  | 'sufi_qawwali'
  | 'lofi_chill'
  | 'hiphop_rap'
  | 'upbeat_pop'
  | 'retro_90s';

export interface GeneratedSongSection {
  sectionName: string;
  lines: string[];
}

export interface GeneratedSongPlan {
  id: string;
  title: string;
  referenceSong: string;
  topic: string;
  language: string;
  voiceMode: 'male' | 'female' | 'duet';
  styleSummary: string;
  bpm: number;
  keyRoot: string;
  scaleType: 'major' | 'minor' | 'phrygian' | 'mixolydian';
  genreStyle: SongGenreStyle;
  chords: string[];
  melodyDegrees: number[];
  bassDegrees: number[];
  vocalStylePrompt: string;
  sections: GeneratedSongSection[];
  vocalAudioBase64?: string;
  vocalMimeType?: string;
  vocalWarning?: string;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  text: string;
  createdAt: string;
}

export interface PhotoEditState {
  brightness: number;
  contrast: number;
  saturation: number;
  sepia: number;
  grayscale: number;
  blur: number;
  hueRotate: number;
  warmth: number;
  vignette: number;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  overlayText: string;
  overlayPosition: 'top' | 'center' | 'bottom';
  overlayColor: string;
}

export const DEFAULT_PHOTO_STATE: PhotoEditState = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  sepia: 0,
  grayscale: 0,
  blur: 0,
  hueRotate: 0,
  warmth: 0,
  vignette: 0,
  rotate: 0,
  flipH: false,
  flipV: false,
  overlayText: '',
  overlayPosition: 'bottom',
  overlayColor: '#FFFFFF',
};

export interface PhotoPreset {
  id: string;
  label: string;
  patch: Partial<PhotoEditState>;
}

export const PHOTO_PRESETS: PhotoPreset[] = [
  {
    id: 'original',
    label: 'Original',
    patch: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      grayscale: 0,
      blur: 0,
      hueRotate: 0,
      warmth: 0,
      vignette: 0,
    },
  },
  {
    id: 'vivid',
    label: 'Vivid',
    patch: {
      brightness: 106,
      contrast: 114,
      saturation: 132,
      sepia: 0,
      grayscale: 0,
      warmth: 6,
      vignette: 10,
    },
  },
  {
    id: 'warm',
    label: 'Warm Sunset',
    patch: {
      brightness: 105,
      contrast: 108,
      saturation: 118,
      sepia: 18,
      grayscale: 0,
      warmth: 24,
      vignette: 22,
    },
  },
  {
    id: 'bw',
    label: 'B&W Classic',
    patch: {
      brightness: 104,
      contrast: 122,
      saturation: 0,
      sepia: 0,
      grayscale: 100,
      warmth: 0,
      vignette: 28,
    },
  },
  {
    id: 'vintage',
    label: 'Vintage Film',
    patch: {
      brightness: 102,
      contrast: 106,
      saturation: 84,
      sepia: 46,
      grayscale: 0,
      warmth: 16,
      vignette: 38,
    },
  },
  {
    id: 'cool',
    label: 'Cool Crisp',
    patch: {
      brightness: 104,
      contrast: 112,
      saturation: 108,
      sepia: 0,
      grayscale: 0,
      warmth: -18,
      vignette: 14,
    },
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    patch: {
      brightness: 98,
      contrast: 124,
      saturation: 92,
      sepia: 10,
      grayscale: 0,
      warmth: 8,
      vignette: 46,
    },
  },
];

export type MessageAction =
  | {
      type: 'link';
      url: string;
      label: string;
      siteName: string;
    }
  | {
      type: 'folder-trigger';
    }
  | {
      type: 'folder-list';
      folderName: string;
      totalCount: number;
      entries: { name: string; kind: 'directory' | 'file' }[];
    }
  | {
      type: 'photo-trigger';
    }
  | {
      type: 'photo-preview';
      dataUrl: string;
      caption?: string;
    }
  | {
      type: 'song-results';
      query: string;
      songs: SongResult[];
      youtubeSearchUrl: string;
      spotifySearchUrl: string;
      ytMusicSearchUrl: string;
    };

export interface ChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  timestamp: string;
  action?: MessageAction;
  isError?: boolean;
  isStreaming?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export type FilmStyle = 'pixar_3d' | 'anime_fantasy' | 'desi_folk' | 'epic_action' | 'scifi_neon';

export type CharacterArchetype =
  | 'hero_boy'
  | 'hero_girl'
  | 'prince'
  | 'princess'
  | 'warrior'
  | 'wizard'
  | 'king'
  | 'farmer'
  | 'robot'
  | 'lion'
  | 'rabbit'
  | 'dragon'
  | 'bird';

export type CharacterProp =
  | 'none'
  | 'sword'
  | 'staff'
  | 'crown'
  | 'book'
  | 'lantern'
  | 'shield'
  | 'glasses'
  | 'wings';

export type CharacterAction =
  | 'idle'
  | 'walk'
  | 'run'
  | 'talk'
  | 'hero_pose'
  | 'jump'
  | 'fly'
  | 'fight'
  | 'dance'
  | 'sad';

export type CharacterEmotion = 'happy' | 'determined' | 'surprised' | 'angry' | 'sad' | 'wise';

export type SceneEnvironment =
  | 'forest'
  | 'palace'
  | 'village'
  | 'desert'
  | 'mountains'
  | 'night_stars'
  | 'space'
  | 'ocean'
  | 'fort'
  | 'classroom';

export type SceneLighting = 'golden_hour' | 'daylight' | 'sunset' | 'moonlight' | 'aurora' | 'storm';

export type CameraMotion =
  | 'wide_establishing'
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'dolly_hero'
  | 'action_shake';

export type ParticleEffect =
  | 'fireflies'
  | 'sparkles'
  | 'petals'
  | 'snow'
  | 'rain'
  | 'stars'
  | 'dust'
  | 'none';

export type FilmMusicMood = 'adventure' | 'heroic' | 'emotional' | 'magical' | 'calm';

export interface FilmCharacter {
  id: string;
  name: string;
  role: string;
  archetype: CharacterArchetype;
  primaryColor: string;
  accentColor: string;
  skinOrFurColor: string;
  prop: CharacterProp;
  voiceRole: 'male' | 'female' | 'child' | 'deep';
}

export interface FilmSceneActor {
  characterId: string;
  xPct: number;
  scale: number;
  facing: 'left' | 'right';
  action: CharacterAction;
  emotion: CharacterEmotion;
}

export interface FilmScene {
  id: string;
  title: string;
  environment: SceneEnvironment;
  lighting: SceneLighting;
  camera: CameraMotion;
  particles: ParticleEffect;
  durationSec: number;
  narration: string;
  dialogueSpeakerId?: string;
  dialogueText?: string;
  captionText?: string;
  cameoImageUrl?: string;
  voiceAudioBase64?: string;
  voiceMimeType?: string;
  actors: FilmSceneActor[];
}

export interface AnimatedFilmProject {
  id: string;
  title: string;
  subtitle: string;
  moralOrTagline: string;
  storyText: string;
  style: FilmStyle;
  aspectRatio: '16:9' | '9:16';
  language: 'hinglish' | 'hindi' | 'urdu' | 'english';
  musicMood: FilmMusicMood;
  characters: FilmCharacter[];
  scenes: FilmScene[];
  createdAt: string;
}

export interface FilmPrefillRequest {
  id: number;
  story: string;
  style?: FilmStyle;
  openTab?: 'film' | 'camera';
  autoGenerate?: boolean;
}

export type VideoAspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9';

export type VideoTransitionType =
  | 'none'
  | 'fade'
  | 'fade_black'
  | 'slide_left'
  | 'slide_right'
  | 'slide_up'
  | 'wipe_left'
  | 'zoom_in'
  | 'flash_white'
  | 'spin_blur';

export type VideoEffectType =
  | 'none'
  | 'glitch_rgb'
  | 'vhs_retro'
  | 'film_grain'
  | 'cinema_bars'
  | 'mirror_split'
  | 'beat_zoom'
  | 'vignette_pulse'
  | 'sparkles'
  | 'snow'
  | 'rain'
  | 'confetti';

export type VideoMotionPreset =
  | 'none'
  | 'ken_burns_in'
  | 'ken_burns_out'
  | 'pan_left'
  | 'pan_right'
  | 'slide_up_in'
  | 'pop_bounce'
  | 'custom';

export type VideoColorPresetId =
  | 'original'
  | 'teal_orange'
  | 'golden_hour'
  | 'blockbuster'
  | 'moody_dark'
  | 'vibrant_pop'
  | 'vintage_90s'
  | 'pastel_soft'
  | 'cyberpunk'
  | 'bw_contrast'
  | 'warm_vlog'
  | 'crisp_hdr';

export type VideoBlendMode = 'source-over' | 'screen' | 'multiply' | 'overlay' | 'lighten';
export type VideoFitMode = 'contain' | 'cover' | 'fill' | 'blur_fill';

export interface VideoMediaAsset {
  id: string;
  name: string;
  kind: 'video' | 'image' | 'audio' | 'color_card';
  url: string;
  durationSec: number;
  width?: number;
  height?: number;
  thumbnailUrl?: string;
  waveformPeaks?: number[];
  cardColor?: string;
  cardGradientEnd?: string;
}

export interface VideoClipTransform {
  xPct: number;
  yPct: number;
  scale: number;
  rotationDeg: number;
  opacity: number;
  flipH: boolean;
  flipV: boolean;
  fitMode: VideoFitMode;
  blendMode: VideoBlendMode;
  cornerRadius: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
}

export interface VideoClipColor {
  presetId: VideoColorPresetId;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  gamma: number;
  vignette: number;
  blur: number;
  sharpen: number;
}

export interface VideoChromaKey {
  enabled: boolean;
  keyColor: string;
  similarity: number;
  smoothness: number;
}

export interface VideoKeyframeMotion {
  preset: VideoMotionPreset;
  easing: 'linear' | 'ease_in_out' | 'bounce';
  startScale: number;
  endScale: number;
  startX: number;
  endX: number;
  startY: number;
  endY: number;
  startOpacity: number;
  endOpacity: number;
  startRotation: number;
  endRotation: number;
}

export interface VideoClipAudio {
  volume: number;
  muted: boolean;
  fadeInSec: number;
  fadeOutSec: number;
  pan: number;
  bassDb: number;
  trebleDb: number;
}

export interface VideoTimelineClip {
  id: string;
  track: 'V1' | 'V2' | 'A1';
  assetId: string;
  name: string;
  startSec: number;
  durationSec: number;
  trimStartSec: number;
  sourceDurationSec: number;
  speed: number;
  reverse: boolean;
  freezeFrame: boolean;
  transitionIn: VideoTransitionType;
  transitionDurationSec: number;
  effect: VideoEffectType;
  effectIntensity: number;
  transform: VideoClipTransform;
  color: VideoClipColor;
  chromaKey: VideoChromaKey;
  keyframe: VideoKeyframeMotion;
  audio: VideoClipAudio;
}

export type TextOverlayAnimation =
  | 'none'
  | 'fade_up'
  | 'pop_in'
  | 'slide_left'
  | 'typewriter'
  | 'neon_glow'
  | 'bounce';

export type TextOverlayTemplate =
  | 'custom'
  | 'lower_third'
  | 'cinematic_title'
  | 'news_ticker'
  | 'subscribe_badge'
  | 'subtitle'
  | 'sticker';

export interface VideoTextTrackItem {
  id: string;
  text: string;
  template: TextOverlayTemplate;
  startSec: number;
  durationSec: number;
  xPct: number;
  yPct: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  bgColor: string;
  bgOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  shadowBlur: number;
  letterSpacing: number;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  rotationDeg: number;
  animation: TextOverlayAnimation;
  stickerEmoji?: string;
}

export interface VideoEditorProject {
  id: string;
  title: string;
  aspectRatio: VideoAspectRatio;
  fps: 24 | 30 | 60;
  bgColor: string;
  tracksMuted: { V1: boolean; V2: boolean; T1: boolean; A1: boolean };
  tracksLocked: { V1: boolean; V2: boolean; T1: boolean; A1: boolean };
  clips: VideoTimelineClip[];
  textItems: VideoTextTrackItem[];
  loopInSec: number | null;
  loopOutSec: number | null;
  updatedAt: string;
}

export interface VideoEditorPrefillRequest {
  id: number;
  mediaUrl?: string;
  mediaName?: string;
  mediaKind?: 'video' | 'image' | 'audio';
  initialCommand?: string;
}

export type PptSlideLayout =
  | 'title'
  | 'bullets'
  | 'two_column'
  | 'comparison'
  | 'stats'
  | 'timeline'
  | 'table'
  | 'quote'
  | 'image_split'
  | 'conclusion';

export type PptThemeId =
  | 'indigo_executive'
  | 'midnight_obsidian'
  | 'emerald_islamic'
  | 'editorial_ivory'
  | 'ocean_cobalt'
  | 'terracotta_warm'
  | 'slate_minimal'
  | 'royal_plum';

export type PptTransition = 'none' | 'fade' | 'slide' | 'zoom';

export type PptLanguage = 'hinglish' | 'hindi' | 'english' | 'urdu' | 'arabic';

export type PptTone =
  | 'professional'
  | 'academic'
  | 'creative'
  | 'pitch'
  | 'islamic_formal'
  | 'simple_kids';

export interface PptStatItem {
  value: string;
  label: string;
  note?: string;
}

export interface PptTimelineStep {
  step: string;
  title: string;
  detail: string;
}

export interface PptSlide {
  id: string;
  layout: PptSlideLayout;
  kicker?: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  leftTitle?: string;
  leftBullets?: string[];
  rightTitle?: string;
  rightBullets?: string[];
  stats?: PptStatItem[];
  steps?: PptTimelineStep[];
  tableHeaders?: string[];
  tableRows?: string[][];
  quoteText?: string;
  quoteAuthor?: string;
  visualCaption?: string;
  visualIcon?: string;
  imageDataUrl?: string;
  speakerNotes?: string;
}

export interface PptDeck {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  instruction: string;
  language: PptLanguage;
  audience: string;
  tone: PptTone;
  themeId: PptThemeId;
  aspectRatio: '16:9' | '4:3';
  transition: PptTransition;
  showSlideNumbers: boolean;
  showFooter: boolean;
  footerText: string;
  slides: PptSlide[];
  updatedAt: string;
}

export interface PptPrefillRequest {
  id: number;
  instruction?: string;
  slideCount?: number;
  language?: PptLanguage;
  autoGenerate?: boolean;
  initialAction?: 'edit' | 'present' | 'share';
  initialDeck?: PptDeck;
}

export type ReminderRepeat = 'none' | 'daily' | 'weekly';
export type ReminderStatus = 'pending' | 'snoozed' | 'done';

export interface ReminderItem {
  id: string;
  title: string;
  note: string;
  dueAtMs: number;
  repeat: ReminderRepeat;
  status: ReminderStatus;
  snoozeCount: number;
  soundEnabled: boolean;
  voiceEnabled: boolean;
  completedAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  syncedToCloud?: boolean;
}

export interface ReminderPrefillRequest {
  id: number;
  action: 'open' | 'add';
  title?: string;
  dueAtMs?: number | null;
  repeat?: ReminderRepeat;
  autoSave?: boolean;
}




