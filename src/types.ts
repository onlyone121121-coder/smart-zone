export type ActiveView = 'chat' | 'songs' | 'ml' | 'photo' | 'notes' | 'commands' | 'owner';

export interface SongResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  previewUrl: string;
  fullAudioUrl?: string;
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
