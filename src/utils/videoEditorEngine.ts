import {
  TextOverlayAnimation,
  TextOverlayTemplate,
  VideoAspectRatio,
  VideoBlendMode,
  VideoClipColor,
  VideoColorPresetId,
  VideoEditorProject,
  VideoEffectType,
  VideoKeyframeMotion,
  VideoMediaAsset,
  VideoMotionPreset,
  VideoTextTrackItem,
  VideoTimelineClip,
  VideoTransitionType,
} from '../types';

export const VIDEO_ASPECT_RATIOS: Array<{
  id: VideoAspectRatio;
  label: string;
  width: number;
  height: number;
}> = [
  { id: '16:9', label: '16:9 YouTube', width: 1280, height: 720 },
  { id: '9:16', label: '9:16 Reels / Shorts', width: 720, height: 1280 },
  { id: '1:1', label: '1:1 Square', width: 1080, height: 1080 },
  { id: '4:5', label: '4:5 Portrait', width: 864, height: 1080 },
  { id: '21:9', label: '21:9 Cinema', width: 1280, height: 548 },
];

export const VIDEO_COLOR_PRESETS: Array<{
  id: VideoColorPresetId;
  label: string;
  patch: Partial<VideoClipColor>;
}> = [
  {
    id: 'original',
    label: 'Original',
    patch: { brightness: 100, contrast: 100, saturation: 100, warmth: 0, tint: 0, gamma: 100, vignette: 0, blur: 0, sharpen: 0 },
  },
  {
    id: 'teal_orange',
    label: 'Teal & Orange',
    patch: { brightness: 104, contrast: 124, saturation: 128, warmth: 16, tint: -8, gamma: 100, vignette: 26, blur: 0, sharpen: 20 },
  },
  {
    id: 'golden_hour',
    label: 'Golden Hour',
    patch: { brightness: 108, contrast: 112, saturation: 126, warmth: 32, tint: 4, gamma: 105, vignette: 18, blur: 0, sharpen: 10 },
  },
  {
    id: 'blockbuster',
    label: 'Blockbuster',
    patch: { brightness: 98, contrast: 132, saturation: 94, warmth: -10, tint: -4, gamma: 96, vignette: 36, blur: 0, sharpen: 25 },
  },
  {
    id: 'moody_dark',
    label: 'Moody Dark',
    patch: { brightness: 88, contrast: 136, saturation: 78, warmth: -14, tint: 0, gamma: 92, vignette: 48, blur: 0, sharpen: 15 },
  },
  {
    id: 'vibrant_pop',
    label: 'Vibrant Pop',
    patch: { brightness: 108, contrast: 118, saturation: 148, warmth: 6, tint: 0, gamma: 102, vignette: 10, blur: 0, sharpen: 20 },
  },
  {
    id: 'vintage_90s',
    label: 'Vintage 90s',
    patch: { brightness: 103, contrast: 106, saturation: 76, warmth: 24, tint: 8, gamma: 104, vignette: 34, blur: 0, sharpen: 0 },
  },
  {
    id: 'pastel_soft',
    label: 'Soft Pastel',
    patch: { brightness: 112, contrast: 92, saturation: 88, warmth: 10, tint: 6, gamma: 108, vignette: 8, blur: 0.4, sharpen: 0 },
  },
  {
    id: 'cyberpunk',
    label: 'Cyber Neon',
    patch: { brightness: 102, contrast: 134, saturation: 156, warmth: -22, tint: 28, gamma: 100, vignette: 40, blur: 0, sharpen: 25 },
  },
  {
    id: 'bw_contrast',
    label: 'B&W Cinema',
    patch: { brightness: 104, contrast: 138, saturation: 0, warmth: 0, tint: 0, gamma: 100, vignette: 32, blur: 0, sharpen: 20 },
  },
  {
    id: 'warm_vlog',
    label: 'Warm Vlog',
    patch: { brightness: 107, contrast: 110, saturation: 116, warmth: 14, tint: 0, gamma: 102, vignette: 12, blur: 0, sharpen: 12 },
  },
  {
    id: 'crisp_hdr',
    label: 'Crisp HDR',
    patch: { brightness: 105, contrast: 128, saturation: 132, warmth: 4, tint: 0, gamma: 104, vignette: 14, blur: 0, sharpen: 35 },
  },
];

export const VIDEO_TRANSITION_OPTIONS: Array<{ id: VideoTransitionType; label: string }> = [
  { id: 'none', label: 'Hard Cut (None)' },
  { id: 'fade', label: 'Cross Dissolve' },
  { id: 'fade_black', label: 'Fade to Black' },
  { id: 'slide_left', label: 'Slide Left' },
  { id: 'slide_right', label: 'Slide Right' },
  { id: 'slide_up', label: 'Slide Up' },
  { id: 'wipe_left', label: 'Cinema Wipe' },
  { id: 'zoom_in', label: 'Zoom Transition' },
  { id: 'flash_white', label: 'White Flash' },
  { id: 'spin_blur', label: 'Whip Spin' },
];

export const VIDEO_EFFECT_OPTIONS: Array<{ id: VideoEffectType; label: string }> = [
  { id: 'none', label: 'Clean (No FX)' },
  { id: 'cinema_bars', label: '2.35:1 Cinema Bars' },
  { id: 'glitch_rgb', label: 'Glitch RGB Split' },
  { id: 'vhs_retro', label: 'VHS Retro Tape' },
  { id: 'film_grain', label: '35mm Film Grain' },
  { id: 'mirror_split', label: 'Mirror Split' },
  { id: 'beat_zoom', label: 'Beat Zoom Pulse' },
  { id: 'vignette_pulse', label: 'Drama Vignette' },
  { id: 'sparkles', label: 'Magic Sparkles' },
  { id: 'snow', label: 'Snowfall' },
  { id: 'rain', label: 'Cinema Rain' },
  { id: 'confetti', label: 'Party Confetti' },
];

export const VIDEO_MOTION_OPTIONS: Array<{ id: VideoMotionPreset; label: string }> = [
  { id: 'none', label: 'Static (No Motion)' },
  { id: 'ken_burns_in', label: 'Slow Zoom In' },
  { id: 'ken_burns_out', label: 'Slow Zoom Out' },
  { id: 'pan_left', label: 'Smooth Pan Left' },
  { id: 'pan_right', label: 'Smooth Pan Right' },
  { id: 'slide_up_in', label: 'Slide Up Reveal' },
  { id: 'pop_bounce', label: 'Pop Bounce In' },
  { id: 'custom', label: 'Custom Keyframes' },
];

export const VIDEO_BLEND_OPTIONS: Array<{ id: VideoBlendMode; label: string }> = [
  { id: 'source-over', label: 'Normal' },
  { id: 'screen', label: 'Screen (Glow)' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'lighten', label: 'Lighten' },
];

export const TEXT_TEMPLATE_OPTIONS: Array<{ id: TextOverlayTemplate; label: string }> = [
  { id: 'custom', label: 'Clean Title' },
  { id: 'cinematic_title', label: 'Cinema Intro' },
  { id: 'lower_third', label: 'Lower Third Bar' },
  { id: 'news_ticker', label: 'News Breaking' },
  { id: 'subscribe_badge', label: 'Subscribe CTA' },
  { id: 'subtitle', label: 'Auto Subtitle' },
];

export const TEXT_ANIMATION_OPTIONS: Array<{ id: TextOverlayAnimation; label: string }> = [
  { id: 'none', label: 'Static' },
  { id: 'fade_up', label: 'Fade Up' },
  { id: 'pop_in', label: 'Pop In' },
  { id: 'slide_left', label: 'Slide In' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'neon_glow', label: 'Neon Pulse' },
  { id: 'bounce', label: 'Bounce' },
];

export const FONT_FAMILY_OPTIONS = [
  'Plus Jakarta Sans',
  'Bricolage Grotesque',
  'Playfair Display',
  'JetBrains Mono',
  'Georgia',
  'Impact',
];

export const STICKER_PACK = ['🔥', '❤️', '⭐', '🎬', '✨', '👑', '⚡', '🎉', '📍', '➡️', '💯', '🎵'];

export function getCanvasSize(ratio: VideoAspectRatio): { width: number; height: number } {
  const found = VIDEO_ASPECT_RATIOS.find((r) => r.id === ratio);
  return found ? { width: found.width, height: found.height } : { width: 1280, height: 720 };
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps) % fps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function createDefaultColor(): VideoClipColor {
  return {
    presetId: 'original',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
    tint: 0,
    gamma: 100,
    vignette: 0,
    blur: 0,
    sharpen: 0,
  };
}

export function buildMotionPreset(preset: VideoMotionPreset): VideoKeyframeMotion {
  switch (preset) {
    case 'ken_burns_in':
      return { preset, easing: 'ease_in_out', startScale: 1, endScale: 1.18, startX: 50, endX: 50, startY: 50, endY: 50, startOpacity: 1, endOpacity: 1, startRotation: 0, endRotation: 0 };
    case 'ken_burns_out':
      return { preset, easing: 'ease_in_out', startScale: 1.2, endScale: 1, startX: 50, endX: 50, startY: 50, endY: 50, startOpacity: 1, endOpacity: 1, startRotation: 0, endRotation: 0 };
    case 'pan_left':
      return { preset, easing: 'linear', startScale: 1.14, endScale: 1.14, startX: 56, endX: 44, startY: 50, endY: 50, startOpacity: 1, endOpacity: 1, startRotation: 0, endRotation: 0 };
    case 'pan_right':
      return { preset, easing: 'linear', startScale: 1.14, endScale: 1.14, startX: 44, endX: 56, startY: 50, endY: 50, startOpacity: 1, endOpacity: 1, startRotation: 0, endRotation: 0 };
    case 'slide_up_in':
      return { preset, easing: 'ease_in_out', startScale: 1, endScale: 1, startX: 50, endX: 50, startY: 72, endY: 50, startOpacity: 0.2, endOpacity: 1, startRotation: 0, endRotation: 0 };
    case 'pop_bounce':
      return { preset, easing: 'bounce', startScale: 0.65, endScale: 1, startX: 50, endX: 50, startY: 50, endY: 50, startOpacity: 0, endOpacity: 1, startRotation: -4, endRotation: 0 };
    case 'none':
    default:
      return { preset: 'none', easing: 'ease_in_out', startScale: 1, endScale: 1, startX: 50, endX: 50, startY: 50, endY: 50, startOpacity: 1, endOpacity: 1, startRotation: 0, endRotation: 0 };
  }
}

export function createTimelineClip(
  asset: VideoMediaAsset,
  track: 'V1' | 'V2' | 'A1',
  startSec: number
): VideoTimelineClip {
  const defaultDur =
    asset.kind === 'image' || asset.kind === 'color_card'
      ? Math.max(3, asset.durationSec || 5)
      : Math.max(0.5, asset.durationSec || 5);

  return {
    id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    track,
    assetId: asset.id,
    name: asset.name,
    startSec: Math.max(0, startSec),
    durationSec: Number(defaultDur.toFixed(2)),
    trimStartSec: 0,
    sourceDurationSec: defaultDur,
    speed: 1,
    reverse: false,
    freezeFrame: false,
    transitionIn: 'none',
    transitionDurationSec: 0.6,
    effect: 'none',
    effectIntensity: 65,
    transform: {
      xPct: track === 'V2' ? 76 : 50,
      yPct: track === 'V2' ? 28 : 50,
      scale: track === 'V2' ? 38 : 100,
      rotationDeg: 0,
      opacity: 100,
      flipH: false,
      flipV: false,
      fitMode: track === 'V2' ? 'cover' : 'contain',
      blendMode: 'source-over',
      cornerRadius: track === 'V2' ? 18 : 0,
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
    },
    color: createDefaultColor(),
    chromaKey: {
      enabled: false,
      keyColor: '#00FF00',
      similarity: 42,
      smoothness: 18,
    },
    keyframe: buildMotionPreset('none'),
    audio: {
      volume: 100,
      muted: false,
      fadeInSec: 0,
      fadeOutSec: 0,
      pan: 0,
      bassDb: 0,
      trebleDb: 0,
    },
  };
}

export function createTextItem(
  text: string,
  startSec: number,
  template: TextOverlayTemplate = 'custom',
  stickerEmoji?: string
): VideoTextTrackItem {
  const isSubtitle = template === 'subtitle';
  const isLowerThird = template === 'lower_third';
  const isSticker = template === 'sticker';
  const isTicker = template === 'news_ticker';
  const isSubBadge = template === 'subscribe_badge';

  return {
    id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    template,
    startSec: Math.max(0, startSec),
    durationSec: isSubtitle ? 3.2 : 4.5,
    xPct: isLowerThird ? 26 : 50,
    yPct: isSubtitle ? 86 : isLowerThird ? 82 : isTicker ? 90 : isSubBadge ? 84 : 50,
    fontSize: isSticker ? 88 : isSubtitle ? 34 : isLowerThird ? 32 : isTicker ? 26 : 54,
    fontFamily: template === 'cinematic_title' ? 'Playfair Display' : 'Plus Jakarta Sans',
    color: '#FFFFFF',
    bgColor: isSubBadge ? '#DC2626' : isLowerThird ? '#4338CA' : '#0B0E17',
    bgOpacity: isSubtitle || isLowerThird || isTicker || isSubBadge ? 82 : 0,
    strokeColor: '#000000',
    strokeWidth: isSubtitle ? 4 : 2,
    shadowBlur: 10,
    letterSpacing: template === 'cinematic_title' ? 4 : 0,
    bold: !isSticker,
    italic: false,
    align: isLowerThird ? 'left' : 'center',
    rotationDeg: 0,
    animation: isSticker ? 'bounce' : isSubtitle ? 'fade_up' : 'pop_in',
    stickerEmoji,
  };
}

export function createEmptyProject(title = 'Mera Naya Video Project'): VideoEditorProject {
  return {
    id: `vproj-${Date.now()}`,
    title,
    aspectRatio: '16:9',
    fps: 30,
    bgColor: '#090D16',
    tracksMuted: { V1: false, V2: false, T1: false, A1: false },
    tracksLocked: { V1: false, V2: false, T1: false, A1: false },
    clips: [],
    textItems: [],
    loopInSec: null,
    loopOutSec: null,
    updatedAt: new Date().toISOString(),
  };
}

// Extract real 48-bar audio waveform peaks from an audio or video File/URL
async function extractWaveformPeaksFromBuffer(arrayBuffer: ArrayBuffer, bars = 48): Promise<number[]> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return [];
    const ctx = new AudioCtx();
    const audioBuf = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const channel = audioBuf.getChannelData(0);
    const step = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let max = 0;
      const start = i * step;
      const end = Math.min(channel.length, start + step);
      for (let j = start; j < end; j += Math.max(1, Math.floor(step / 24))) {
        const val = Math.abs(channel[j]);
        if (val > max) max = val;
      }
      peaks.push(Math.max(0.08, Math.min(1, max)));
    }
    void ctx.close();
    return peaks;
  } catch {
    return Array.from({ length: bars }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin(i * 0.6)));
  }
}

export async function probeMediaFile(file: File): Promise<VideoMediaAsset> {
  const url = URL.createObjectURL(file);
  const lower = file.name.toLowerCase();
  const kind: 'video' | 'image' | 'audio' = file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/.test(lower)
    ? 'video'
    : file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/.test(lower)
      ? 'audio'
      : 'image';

  return probeMediaUrl(url, file.name, kind, file);
}

export async function probeMediaUrl(
  url: string,
  name: string,
  kind: 'video' | 'image' | 'audio',
  sourceFile?: File
): Promise<VideoMediaAsset> {
  const id = `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (kind === 'image') {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({
          id,
          name,
          kind: 'image',
          url,
          durationSec: 5,
          width: img.naturalWidth,
          height: img.naturalHeight,
          thumbnailUrl: url,
        });
      };
      img.onerror = () => {
        resolve({ id, name, kind: 'image', url, durationSec: 5, thumbnailUrl: url });
      };
      img.src = url;
    });
  }

  if (kind === 'audio') {
    let peaks: number[] = [];
    if (sourceFile) {
      try {
        const buf = await sourceFile.arrayBuffer();
        peaks = await extractWaveformPeaksFromBuffer(buf);
      } catch {
        // ignore
      }
    } else {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        peaks = await extractWaveformPeaksFromBuffer(buf);
      } catch {
        // ignore
      }
    }

    return new Promise((resolve) => {
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 10;
        resolve({
          id,
          name,
          kind: 'audio',
          url,
          durationSec: Number(dur.toFixed(2)),
          waveformPeaks: peaks.length
            ? peaks
            : Array.from({ length: 48 }, (_, i) => 0.22 + 0.55 * Math.abs(Math.sin(i * 0.55))),
        });
      };
      audio.onerror = () => {
        resolve({
          id,
          name,
          kind: 'audio',
          url,
          durationSec: 8,
          waveformPeaks: Array.from({ length: 48 }, (_, i) => 0.22 + 0.55 * Math.abs(Math.sin(i * 0.55))),
        });
      };
      audio.src = url;
    });
  }

  // Video probing: metadata + poster thumbnail + audio peaks
  let videoPeaks: number[] = [];
  if (sourceFile && sourceFile.size < 45 * 1024 * 1024) {
    try {
      const buf = await sourceFile.arrayBuffer();
      videoPeaks = await extractWaveformPeaksFromBuffer(buf);
    } catch {
      // ignore
    }
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    let settled = false;

    const finalize = (thumb?: string) => {
      if (settled) return;
      settled = true;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 6;
      resolve({
        id,
        name,
        kind: 'video',
        url,
        durationSec: Number(dur.toFixed(2)),
        width: video.videoWidth || 1280,
        height: video.videoHeight || 720,
        thumbnailUrl: thumb,
        waveformPeaks: videoPeaks.length
          ? videoPeaks
          : Array.from({ length: 48 }, (_, i) => 0.18 + 0.4 * Math.abs(Math.cos(i * 0.5))),
      });
    };

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(0.4, (video.duration || 2) / 4);
      } catch {
        finalize();
      }
    };
    video.onseeked = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 240;
        c.height = 135;
        const cctx = c.getContext('2d');
        if (cctx) {
          cctx.drawImage(video, 0, 0, c.width, c.height);
          finalize(c.toDataURL('image/jpeg', 0.72));
          return;
        }
      } catch {
        // ignore
      }
      finalize();
    };
    video.onerror = () => finalize();
    window.setTimeout(() => finalize(), 2800);
    video.src = url;
  });
}

// Offline Demo Video Clip Generator (renders a real playable 6-second WebM video clip)
export async function generateDemoMotionVideoAsset(
  theme: 'sunset_city' | 'neon_cyber' | 'nature_vlog' = 'sunset_city'
): Promise<VideoMediaAsset> {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const ctx = c.getContext('2d');

  const drawFrame = (progress: number) => {
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 0, c.height);
    if (theme === 'neon_cyber') {
      grad.addColorStop(0, '#090D24');
      grad.addColorStop(0.55, '#312E81');
      grad.addColorStop(1, '#0F172A');
    } else if (theme === 'nature_vlog') {
      grad.addColorStop(0, '#0EA5E9');
      grad.addColorStop(0.6, '#38BDF8');
      grad.addColorStop(1, '#059669');
    } else {
      grad.addColorStop(0, '#1E1B4B');
      grad.addColorStop(0.5, '#EA580C');
      grad.addColorStop(1, '#FBBF24');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);

    // Moving sun / orb
    const sunX = 180 + progress * 560;
    const sunY = 210 - Math.sin(progress * Math.PI) * 90;
    const orb = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 110);
    orb.addColorStop(0, 'rgba(255,255,240,0.95)');
    orb.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
    ctx.fill();

    // Parallax hills
    ctx.fillStyle = theme === 'neon_cyber' ? '#1E1B4B' : '#0F172A';
    ctx.beginPath();
    ctx.moveTo(0, c.height);
    for (let x = 0; x <= c.width; x += 20) {
      const y = 370 + Math.sin(x * 0.008 + progress * 2.5) * 38;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(c.width, c.height);
    ctx.closePath();
    ctx.fill();

    // Floating particles
    for (let i = 0; i < 18; i++) {
      const px = ((i * 83 + progress * 220) % c.width);
      const py = ((i * 57 + Math.sin(progress * 6 + i) * 35) % (c.height * 0.78));
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(px, py, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawFrame(0.2);
  const thumb = c.toDataURL('image/jpeg', 0.8);

  if (typeof MediaRecorder === 'undefined' || typeof c.captureStream !== 'function') {
    return {
      id: `asset-demo-${Date.now()}`,
      name: theme === 'neon_cyber' ? 'Cyber Motion Clip' : theme === 'nature_vlog' ? 'Nature Sky Clip' : 'Sunset Cinema Clip',
      kind: 'image',
      url: thumb,
      durationSec: 6,
      width: 960,
      height: 540,
      thumbnailUrl: thumb,
    };
  }

  return new Promise((resolve) => {
    const stream = c.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_200_000 });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      resolve({
        id: `asset-demo-${Date.now()}`,
        name: theme === 'neon_cyber' ? 'Cyber Motion.webm' : theme === 'nature_vlog' ? 'Nature Sky.webm' : 'Sunset Cinema.webm',
        kind: 'video',
        url,
        durationSec: 5,
        width: 960,
        height: 540,
        thumbnailUrl: thumb,
      });
    };

    rec.start();
    const start = performance.now();
    const durMs = 1800; // fast synthesis at 3x motion, plays as crisp 5s clip
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / durMs);
      drawFrame(p);
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        rec.stop();
      }
    };
    requestAnimationFrame(step);
  });
}

// Offline PCM WAV Generator for Built-In BGM & SFX Clips
function encodeWavBlob(samples: Float32Array, sampleRate = 22050): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  let idx = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(idx, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    idx += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export function generateBuiltinAudioAsset(
  preset: 'cinema_bgm' | 'lofi_chill' | 'whoosh' | 'boom' | 'pop'
): VideoMediaAsset {
  const sr = 22050;
  const dur = preset === 'cinema_bgm' || preset === 'lofi_chill' ? 10 : preset === 'whoosh' ? 1.2 : preset === 'boom' ? 1.6 : 0.45;
  const len = Math.floor(sr * dur);
  const data = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    if (preset === 'whoosh') {
      const env = Math.sin((t / dur) * Math.PI);
      const noise = (Math.random() * 2 - 1) * 0.4;
      const sweep = Math.sin(2 * Math.PI * (140 + t * 520) * t) * 0.35;
      data[i] = (noise + sweep) * env;
    } else if (preset === 'boom') {
      const env = Math.exp(-t * 3.1);
      const freq = 110 * Math.exp(-t * 2.2) + 36;
      data[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.85;
    } else if (preset === 'pop') {
      const env = Math.exp(-t * 14);
      data[i] = Math.sin(2 * Math.PI * (620 - t * 380) * t) * env * 0.7;
    } else if (preset === 'lofi_chill') {
      const chords = [261.63, 329.63, 392.0, 493.88];
      const bar = Math.floor(t / 2.5) % chords.length;
      const f = chords[bar];
      const beat = t % 0.625;
      const kick = beat < 0.14 ? Math.sin(2 * Math.PI * (90 - beat * 300) * beat) * Math.exp(-beat * 18) * 0.45 : 0;
      const pad = (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.25 * t)) * 0.16;
      data[i] = kick + pad;
    } else {
      // cinema_bgm
      const scale = [220, 261.63, 293.66, 329.63, 392];
      const step = Math.floor(t * 2) % scale.length;
      const f = scale[step];
      const local = t % 0.5;
      const pluck = Math.sin(2 * Math.PI * f * t) * Math.exp(-local * 3.8) * 0.28;
      const sub = Math.sin(2 * Math.PI * 110 * t) * 0.18;
      data[i] = pluck + sub;
    }
  }

  const blob = encodeWavBlob(data, sr);
  const url = URL.createObjectURL(blob);
  const labelMap: Record<typeof preset, string> = {
    cinema_bgm: 'Cinema Score BGM.wav',
    lofi_chill: 'Lo-Fi Chill Beat.wav',
    whoosh: 'Transition Whoosh.wav',
    boom: 'Cinematic Boom.wav',
    pop: 'Title Pop SFX.wav',
  };

  const peaks: number[] = [];
  const step = Math.max(1, Math.floor(len / 48));
  for (let b = 0; b < 48; b++) {
    let m = 0;
    for (let k = b * step; k < Math.min(len, (b + 1) * step); k += 4) {
      m = Math.max(m, Math.abs(data[k]));
    }
    peaks.push(Math.max(0.1, Math.min(1, m)));
  }

  return {
    id: `asset-sfx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: labelMap[preset],
    kind: 'audio',
    url,
    durationSec: dur,
    waveformPeaks: peaks,
  };
}

export function createColorCardAsset(name: string, color1: string, color2: string, durationSec = 5): VideoMediaAsset {
  return {
    id: `asset-card-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name,
    kind: 'color_card',
    url: '',
    durationSec,
    width: 1280,
    height: 720,
    cardColor: color1,
    cardGradientEnd: color2,
  };
}

// Parse .SRT or plain script lines into timed subtitles on T1
export function parseSubtitlesToTextItems(raw: string, startSec = 0): VideoTextTrackItem[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const parseSrtTime = (ts: string): number => {
    const m = ts.trim().match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
    if (!m) return 0;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
  };

  if (trimmed.includes('-->')) {
    const blocks = trimmed.split(/\r?\n\r?\n/);
    const out: VideoTextTrackItem[] = [];
    for (const blk of blocks) {
      const lines = blk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeLineIdx >= 0) {
        const [a, b] = lines[timeLineIdx].split('-->');
        const t1 = parseSrtTime(a);
        const t2 = Math.max(t1 + 0.8, parseSrtTime(b));
        const txt = lines.slice(timeLineIdx + 1).join(' ');
        if (txt) {
          const item = createTextItem(txt, t1, 'subtitle');
          item.durationSec = Number((t2 - t1).toFixed(2));
          out.push(item);
        }
      }
    }
    if (out.length > 0) return out;
  }

  // Plain sentences -> sequential 2.8s captions
  const sentences = trimmed
    .split(/(?<=[.!?।])\s+|\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let cursor = startSec;
  return sentences.map((line) => {
    const item = createTextItem(line, cursor, 'subtitle');
    const dur = Math.max(2.2, Math.min(5, line.split(/\s+/).length * 0.45));
    item.durationSec = Number(dur.toFixed(2));
    cursor += dur;
    return item;
  });
}

// Easing + Keyframe Interpolation
function applyEasing(t: number, easing: VideoKeyframeMotion['easing']): number {
  const c = Math.max(0, Math.min(1, t));
  if (easing === 'linear') return c;
  if (easing === 'bounce') {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (c < 1 / d1) return n1 * c * c;
    if (c < 2 / d1) {
      const u = c - 1.5 / d1;
      return n1 * u * u + 0.75;
    }
    if (c < 2.5 / d1) {
      const u = c - 2.25 / d1;
      return n1 * u * u + 0.9375;
    }
    const u = c - 2.625 / d1;
    return n1 * u * u + 0.984375;
  }
  // ease_in_out
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export function interpolateKeyframe(clip: VideoTimelineClip, localSec: number) {
  const kf = clip.keyframe;
  if (kf.preset === 'none') {
    return {
      xPct: clip.transform.xPct,
      yPct: clip.transform.yPct,
      scale: clip.transform.scale,
      opacity: clip.transform.opacity,
      rotationDeg: clip.transform.rotationDeg,
    };
  }
  const progress = applyEasing(localSec / Math.max(0.2, clip.durationSec), kf.easing);
  const lerp = (a: number, b: number) => a + (b - a) * progress;
  return {
    xPct: (clip.transform.xPct - 50) + lerp(kf.startX, kf.endX),
    yPct: (clip.transform.yPct - 50) + lerp(kf.startY, kf.endY),
    scale: (clip.transform.scale / 100) * lerp(kf.startScale, kf.endScale) * 100,
    opacity: (clip.transform.opacity / 100) * lerp(kf.startOpacity, kf.endOpacity) * 100,
    rotationDeg: clip.transform.rotationDeg + lerp(kf.startRotation, kf.endRotation),
  };
}

// Shared offscreen scratch canvas for Chroma Key green/blue screen pixel keying
let chromaScratchCanvas: HTMLCanvasElement | null = null;

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0, 255, 0];
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 255,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function drawVisualClipLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  clip: VideoTimelineClip,
  asset: VideoMediaAsset | undefined,
  mediaEl: HTMLVideoElement | HTMLImageElement | null | undefined,
  playheadSec: number,
  bypassGrading: boolean,
  overrideAlpha = 1,
  offsetX = 0,
  offsetY = 0,
  extraScale = 1
) {
  if (!asset) return;
  const localSec = Math.max(0, playheadSec - clip.startSec);
  const kf = interpolateKeyframe(clip, localSec);

  let cx = (kf.xPct / 100) * w + offsetX;
  let cy = (kf.yPct / 100) * h + offsetY;
  let scaleFactor = (kf.scale / 100) * extraScale;

  if (!bypassGrading && clip.effect === 'beat_zoom') {
    scaleFactor *= 1 + Math.abs(Math.sin(playheadSec * Math.PI * 2.2)) * (0.04 + (clip.effectIntensity / 100) * 0.08);
  }

  const alpha = Math.max(0, Math.min(1, (kf.opacity / 100) * overrideAlpha));
  if (alpha <= 0.01) return;

  // Source geometry
  let srcW = 1280;
  let srcH = 720;
  if (mediaEl instanceof HTMLVideoElement) {
    srcW = mediaEl.videoWidth || asset.width || 1280;
    srcH = mediaEl.videoHeight || asset.height || 720;
  } else if (mediaEl instanceof HTMLImageElement) {
    srcW = mediaEl.naturalWidth || asset.width || 1280;
    srcH = mediaEl.naturalHeight || asset.height || 720;
  }

  // Crop source rect
  const cLeft = (clip.transform.cropLeft / 100) * srcW;
  const cRight = (clip.transform.cropRight / 100) * srcW;
  const cTop = (clip.transform.cropTop / 100) * srcH;
  const cBottom = (clip.transform.cropBottom / 100) * srcH;
  const sx = Math.min(srcW - 10, Math.max(0, cLeft));
  const sy = Math.min(srcH - 10, Math.max(0, cTop));
  const sw = Math.max(10, srcW - cLeft - cRight);
  const sh = Math.max(10, srcH - cTop - cBottom);

  // Target draw box based on fitMode
  let drawW = w;
  let drawH = h;
  const srcAspect = sw / sh;
  const canvasAspect = w / h;

  if (clip.transform.fitMode === 'contain' || clip.transform.fitMode === 'blur_fill') {
    if (srcAspect > canvasAspect) {
      drawW = w;
      drawH = w / srcAspect;
    } else {
      drawH = h;
      drawW = h * srcAspect;
    }
  } else if (clip.transform.fitMode === 'cover') {
    if (srcAspect > canvasAspect) {
      drawH = h;
      drawW = h * srcAspect;
    } else {
      drawW = w;
      drawH = w / srcAspect;
    }
  }

  // Optional Blur-Fill background behind contain media (Instagram/Reels style!)
  if (clip.transform.fitMode === 'blur_fill' && mediaEl && clip.track === 'V1') {
    ctx.save();
    ctx.filter = 'blur(26px) brightness(0.65)';
    const bgW = srcAspect > canvasAspect ? h * srcAspect : w;
    const bgH = srcAspect > canvasAspect ? h : w / srcAspect;
    ctx.drawImage(mediaEl, sx, sy, sw, sh, (w - bgW) / 2, (h - bgH) / 2, bgW, bgH);
    ctx.restore();
  }

  // Color grading CSS filter string
  const col = clip.color;
  const filterStr = bypassGrading
    ? 'none'
    : `brightness(${col.brightness}%) contrast(${col.contrast + col.sharpen * 0.25}%) saturate(${col.saturation}%) sepia(${Math.max(0, col.warmth * 0.6)}%) hue-rotate(${col.tint + (col.warmth < 0 ? col.warmth * 0.45 : 0)}deg) blur(${col.blur}px)`;

  // Resolve drawable source (apply Chroma Key green/blue screen removal if enabled!)
  let drawable: CanvasImageSource | null = mediaEl || null;
  if (drawable && clip.chromaKey.enabled && !bypassGrading) {
    if (!chromaScratchCanvas) chromaScratchCanvas = document.createElement('canvas');
    const kw = 320;
    const kh = Math.max(180, Math.round(320 / srcAspect));
    chromaScratchCanvas.width = kw;
    chromaScratchCanvas.height = kh;
    const kctx = chromaScratchCanvas.getContext('2d', { willReadFrequently: true });
    if (kctx) {
      kctx.clearRect(0, 0, kw, kh);
      kctx.drawImage(drawable, sx, sy, sw, sh, 0, 0, kw, kh);
      const frame = kctx.getImageData(0, 0, kw, kh);
      const d = frame.data;
      const [kr, kg, kb] = hexToRgbTuple(clip.chromaKey.keyColor);
      const tol = (clip.chromaKey.similarity / 100) * 185 + 20;
      const smooth = Math.max(4, (clip.chromaKey.smoothness / 100) * 90);
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.hypot(d[i] - kr, d[i + 1] - kg, d[i + 2] - kb);
        if (dist < tol) {
          d[i + 3] = 0;
        } else if (dist < tol + smooth) {
          d[i + 3] = Math.round(((dist - tol) / smooth) * d[i + 3]);
        }
      }
      kctx.putImageData(frame, 0, 0);
      drawable = chromaScratchCanvas;
    }
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = bypassGrading ? 'source-over' : clip.transform.blendMode;
  ctx.filter = filterStr;
  ctx.translate(cx, cy);
  ctx.rotate((kf.rotationDeg * Math.PI) / 180);
  ctx.scale(
    scaleFactor * (clip.transform.flipH ? -1 : 1),
    scaleFactor * (clip.transform.flipV ? -1 : 1)
  );

  // Rounded corner clipping for PiP or stylized video
  if (clip.transform.cornerRadius > 0) {
    const r = Math.min(clip.transform.cornerRadius * 2, drawW / 2, drawH / 2);
    const x0 = -drawW / 2;
    const y0 = -drawH / 2;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x0 + drawW, y0, x0 + drawW, y0 + drawH, r);
    ctx.arcTo(x0 + drawW, y0 + drawH, x0, y0 + drawH, r);
    ctx.arcTo(x0, y0 + drawH, x0, y0, r);
    ctx.arcTo(x0, y0, x0 + drawW, y0, r);
    ctx.closePath();
    ctx.clip();
  }

  if (asset.kind === 'color_card') {
    const cg = ctx.createLinearGradient(-drawW / 2, -drawH / 2, drawW / 2, drawH / 2);
    cg.addColorStop(0, asset.cardColor || '#1E1B4B');
    cg.addColorStop(1, asset.cardGradientEnd || '#4338CA');
    ctx.fillStyle = cg;
    ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
  } else if (drawable) {
    if (drawable === chromaScratchCanvas && chromaScratchCanvas) {
      ctx.drawImage(chromaScratchCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.drawImage(drawable, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    }
  }

  ctx.restore();

  // Warmth / Gamma overlay + Vignette
  if (!bypassGrading && col.vignette > 0 && clip.track === 'V1') {
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(0,0,0,${(col.vignette / 100) * 0.85})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  // VFX Effects Layer
  if (!bypassGrading && clip.effect !== 'none') {
    const inten = Math.max(0.15, Math.min(1, clip.effectIntensity / 100));
    if (clip.effect === 'cinema_bars') {
      const barH = Math.round(h * 0.11 * inten);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
    } else if (clip.effect === 'vhs_retro') {
      ctx.fillStyle = `rgba(255,255,255,${0.06 * inten})`;
      for (let y = (Math.floor(playheadSec * 40) % 6); y < h; y += 5) {
        ctx.fillRect(0, y, w, 1.5);
      }
      ctx.fillStyle = `rgba(16, 185, 129, ${0.06 * inten})`;
      ctx.fillRect(0, ((playheadSec * 190) % h), w, 14);
    } else if (clip.effect === 'glitch_rgb') {
      const jitter = Math.sin(playheadSec * 45) * 14 * inten;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = `rgba(239, 68, 68, ${0.14 * inten})`;
      ctx.fillRect(jitter, (playheadSec * 310) % (h * 0.7), w, h * 0.12);
      ctx.fillStyle = `rgba(6, 182, 212, ${0.14 * inten})`;
      ctx.fillRect(-jitter, ((playheadSec * 430) + 120) % (h * 0.75), w, h * 0.08);
      ctx.restore();
    } else if (clip.effect === 'film_grain') {
      for (let i = 0; i < Math.round(90 * inten); i++) {
        const gx = ((Math.sin(i * 19.3 + playheadSec * 70) + 1) * 0.5) * w;
        const gy = ((Math.cos(i * 31.7 + playheadSec * 53) + 1) * 0.5) * h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(gx, gy, 2, 2);
      }
    } else if (clip.effect === 'vignette_pulse') {
      const pulse = 0.45 + 0.35 * Math.sin(playheadSec * 5);
      const vg = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.68);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(10,0,25,${(pulse * inten).toFixed(2)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    } else if (clip.effect === 'sparkles' || clip.effect === 'snow' || clip.effect === 'rain' || clip.effect === 'confetti') {
      const count = 34;
      for (let i = 0; i < count; i++) {
        const speed = clip.effect === 'rain' ? 420 : clip.effect === 'snow' ? 75 : 50;
        const px = ((i * 97.3 + Math.sin(playheadSec * 1.4 + i) * 28) % w + w) % w;
        const py = ((i * 63.1 + playheadSec * speed) % h + h) % h;
        if (clip.effect === 'rain') {
          ctx.strokeStyle = `rgba(186, 230, 253, ${(0.45 * inten).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 6, py + 22);
          ctx.stroke();
        } else if (clip.effect === 'confetti') {
          const colors = ['#F43F5E', '#FBBF24', '#34D399', '#60A5FA', '#A78BFA'];
          ctx.fillStyle = colors[i % colors.length];
          ctx.fillRect(px, py, 8, 5);
        } else {
          ctx.fillStyle = clip.effect === 'sparkles' ? `rgba(254, 240, 138, ${0.75 * inten})` : `rgba(255,255,255,${0.7 * inten})`;
          ctx.beginPath();
          ctx.arc(px, py, clip.effect === 'sparkles' ? 3.2 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

export function renderVideoEditorFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: VideoEditorProject,
  assetsMap: Record<string, VideoMediaAsset>,
  mediaElementsMap: Record<string, HTMLVideoElement | HTMLImageElement | null>,
  playheadSec: number,
  options?: { showGuides?: boolean; compareOriginal?: boolean; selectedTextId?: string | null }
) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = project.bgColor || '#090D16';
  ctx.fillRect(0, 0, w, h);

  const bypass = Boolean(options?.compareOriginal);

  // 1. Track V1 (Main Video / Photo with Transitions)
  if (!project.tracksMuted.V1) {
    const v1Clips = project.clips
      .filter((c) => c.track === 'V1')
      .sort((a, b) => a.startSec - b.startSec);

    const activeIdx = v1Clips.findIndex(
      (c) => playheadSec >= c.startSec && playheadSec <= c.startSec + c.durationSec
    );

    if (activeIdx >= 0) {
      const cur = v1Clips[activeIdx];
      const prev = activeIdx > 0 ? v1Clips[activeIdx - 1] : null;
      const localSec = playheadSec - cur.startSec;
      const transDur = cur.transitionIn !== 'none' ? Math.min(cur.transitionDurationSec, cur.durationSec * 0.65) : 0;
      const inTrans = transDur > 0 && localSec < transDur;
      const p = inTrans ? Math.max(0, Math.min(1, localSec / transDur)) : 1;

      if (inTrans && prev) {
        drawVisualClipLayer(
          ctx,
          w,
          h,
          prev,
          assetsMap[prev.assetId],
          mediaElementsMap[prev.id],
          playheadSec,
          bypass,
          cur.transitionIn === 'fade' ? 1 - p : 1
        );
      }

      if (inTrans) {
        switch (cur.transitionIn) {
          case 'fade':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, p);
            break;
          case 'fade_black':
            if (p < 0.5 && prev) {
              drawVisualClipLayer(ctx, w, h, prev, assetsMap[prev.assetId], mediaElementsMap[prev.id], playheadSec, bypass, 1 - p * 2);
            } else {
              drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, Math.max(0, (p - 0.5) * 2));
            }
            break;
          case 'slide_left':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1, (1 - p) * w, 0);
            break;
          case 'slide_right':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1, -(1 - p) * w, 0);
            break;
          case 'slide_up':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1, 0, (1 - p) * h);
            break;
          case 'wipe_left':
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, w * p, h);
            ctx.clip();
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1);
            ctx.restore();
            break;
          case 'zoom_in':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, p, 0, 0, 1.35 - 0.35 * p);
            break;
          case 'flash_white':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1);
            ctx.fillStyle = `rgba(255,255,255,${(1 - p).toFixed(2)})`;
            ctx.fillRect(0, 0, w, h);
            break;
          case 'spin_blur':
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, p, 0, 0, 0.7 + 0.3 * p);
            break;
          default:
            drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1);
        }
      } else {
        drawVisualClipLayer(ctx, w, h, cur, assetsMap[cur.assetId], mediaElementsMap[cur.id], playheadSec, bypass, 1);
      }
    }
  }

  // 2. Track V2 (Overlays, PiP & Chroma Key Green Screen)
  if (!project.tracksMuted.V2) {
    const v2Clips = project.clips.filter(
      (c) => c.track === 'V2' && playheadSec >= c.startSec && playheadSec <= c.startSec + c.durationSec
    );
    v2Clips.forEach((clip) => {
      drawVisualClipLayer(
        ctx,
        w,
        h,
        clip,
        assetsMap[clip.assetId],
        mediaElementsMap[clip.id],
        playheadSec,
        bypass,
        1
      );
    });
  }

  // 3. Track T1 (Text, Titles, Lower Thirds, Subtitles, Stickers)
  if (!project.tracksMuted.T1) {
    const activeTexts = project.textItems.filter(
      (t) => playheadSec >= t.startSec && playheadSec <= t.startSec + t.durationSec
    );
    activeTexts.forEach((item) => {
      const elapsed = Math.max(0, playheadSec - item.startSec);
      const enterProgress = Math.min(1, elapsed / 0.45);
      let alpha = 1;
      let yOffset = 0;
      let xOffset = 0;
      let scale = 1;
      let renderText = item.stickerEmoji || item.text;

      if (item.animation === 'fade_up') {
        alpha = enterProgress;
        yOffset = (1 - enterProgress) * 28;
      } else if (item.animation === 'pop_in') {
        scale = 0.6 + 0.4 * applyEasing(enterProgress, 'bounce');
        alpha = enterProgress;
      } else if (item.animation === 'slide_left') {
        xOffset = (1 - enterProgress) * -90;
        alpha = enterProgress;
      } else if (item.animation === 'typewriter' && !item.stickerEmoji) {
        const chars = Math.max(1, Math.floor(renderText.length * Math.min(1, elapsed / Math.max(0.6, item.durationSec * 0.55))));
        renderText = renderText.slice(0, chars);
      } else if (item.animation === 'bounce') {
        yOffset = Math.abs(Math.sin(elapsed * 4.2)) * -12;
      }

      const tx = (item.xPct / 100) * w + xOffset;
      const ty = (item.yPct / 100) * h + yOffset;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(tx, ty);
      ctx.rotate((item.rotationDeg * Math.PI) / 180);
      ctx.scale(scale, scale);

      const fontStyle = `${item.italic ? 'italic ' : ''}${item.bold ? '700 ' : '500 '}${item.fontSize}px "${item.fontFamily}", "Noto Sans Devanagari", sans-serif`;
      ctx.font = fontStyle;
      ctx.textAlign = item.align;
      ctx.textBaseline = 'middle';

      const metrics = ctx.measureText(renderText || ' ');
      const padX = item.template === 'lower_third' ? 22 : 18;
      const padY = item.template === 'lower_third' ? 14 : 10;
      const boxW = metrics.width + padX * 2;
      const boxH = item.fontSize * 1.35 + padY;
      const boxX = item.align === 'left' ? -padX : item.align === 'right' ? -boxW + padX : -boxW / 2;
      const boxY = -boxH / 2;

      if (item.template === 'news_ticker') {
        ctx.fillStyle = `rgba(185, 28, 28, ${(item.bgOpacity || 88) / 100})`;
        ctx.fillRect(-w / 2, boxY, w, boxH);
      } else if (item.bgOpacity > 0 && !item.stickerEmoji) {
        ctx.save();
        ctx.globalAlpha = alpha * (item.bgOpacity / 100);
        ctx.fillStyle = item.bgColor || '#0B0E17';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 10);
        ctx.fill();
        ctx.restore();
        if (item.template === 'lower_third') {
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(boxX, boxY, 6, boxH);
        }
      }

      if (item.animation === 'neon_glow') {
        ctx.shadowColor = item.color || '#38BDF8';
        ctx.shadowBlur = 18 + Math.sin(playheadSec * 8) * 6;
      } else if (item.shadowBlur > 0) {
        ctx.shadowColor = 'rgba(0,0,0,0.75)';
        ctx.shadowBlur = item.shadowBlur;
      }

      if (item.strokeWidth > 0 && !item.stickerEmoji) {
        ctx.strokeStyle = item.strokeColor || '#000000';
        ctx.lineWidth = item.strokeWidth * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(renderText, 0, 0);
      }

      ctx.fillStyle = item.color || '#FFFFFF';
      ctx.fillText(renderText, 0, 0);

      if (options?.selectedTextId === item.id) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(boxX - 4, boxY - 4, boxW + 8, boxH + 8);
      }
      ctx.restore();
    });
  }

  // 4. Optional Safe Zone / Rule-of-Thirds Guides (Monitor Preview Only)
  if (options?.showGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    // Rule of thirds
    [w / 3, (2 * w) / 3].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    });
    [h / 3, (2 * h) / 3].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    });
    // Safe margin 8%
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84);
    ctx.restore();
  }
}

export interface HistogramBins {
  r: number[];
  g: number[];
  b: number[];
}

export function computeCanvasHistogram(ctx: CanvasRenderingContext2D, w: number, h: number): HistogramBins {
  const bins = 24;
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  try {
    const sampleW = 96;
    const sampleH = 54;
    const tmp = document.createElement('canvas');
    tmp.width = sampleW;
    tmp.height = sampleH;
    const tctx = tmp.getContext('2d');
    if (!tctx) return { r, g, b };
    tctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sampleW, sampleH);
    const data = tctx.getImageData(0, 0, sampleW, sampleH).data;
    for (let i = 0; i < data.length; i += 4) {
      r[Math.min(bins - 1, Math.floor((data[i] / 256) * bins))]++;
      g[Math.min(bins - 1, Math.floor((data[i + 1] / 256) * bins))]++;
      b[Math.min(bins - 1, Math.floor((data[i + 2] / 256) * bins))]++;
    }
    const maxVal = Math.max(1, ...r, ...g, ...b);
    for (let j = 0; j < bins; j++) {
      r[j] /= maxVal;
      g[j] /= maxVal;
      b[j] /= maxVal;
    }
  } catch {
    // ignore tainted canvas
  }
  return { r, g, b };
}

export function applyOfflineVideoCommand(
  project: VideoEditorProject,
  rawCmd: string,
  selectedClipId: string | null,
  playheadSec: number
): { project: VideoEditorProject; summary: string } {
  const q = rawCmd.toLowerCase();
  const next: VideoEditorProject = {
    ...project,
    clips: project.clips.map((c) => ({
      ...c,
      transform: { ...c.transform },
      color: { ...c.color },
      chromaKey: { ...c.chromaKey },
      keyframe: { ...c.keyframe },
      audio: { ...c.audio },
    })),
    textItems: project.textItems.map((t) => ({ ...t })),
    updatedAt: new Date().toISOString(),
  };

  const targetClip =
    next.clips.find((c) => c.id === selectedClipId) ||
    next.clips.find((c) => c.track === 'V1' && playheadSec >= c.startSec && playheadSec <= c.startSec + c.durationSec) ||
    next.clips[0];

  const actionsDone: string[] = [];

  if (targetClip) {
    if (/\b(slow|slowmo|slow motion|dheema|dhima)\b/.test(q)) {
      targetClip.speed = 0.5;
      targetClip.durationSec = Number(Math.min(60, targetClip.durationSec * 1.5).toFixed(2));
      actionsDone.push('Slow Motion (0.5x)');
    } else if (/\b(fast|tez|timelapse|speed up|2x)\b/.test(q)) {
      targetClip.speed = 2;
      targetClip.durationSec = Number(Math.max(1, targetClip.durationSec / 2).toFixed(2));
      actionsDone.push('Fast Motion (2x)');
    }

    if (/\b(reverse|ulta)\b/.test(q)) {
      targetClip.reverse = !targetClip.reverse;
      actionsDone.push(targetClip.reverse ? 'Reverse ON' : 'Reverse OFF');
    }

    if (/\b(teal|orange|cinema|cinematic|movie|blockbuster)\b/.test(q)) {
      const p = VIDEO_COLOR_PRESETS.find((x) => x.id === 'teal_orange')!;
      targetClip.color = { ...targetClip.color, presetId: 'teal_orange', ...p.patch };
      targetClip.effect = 'cinema_bars';
      actionsDone.push('Teal & Orange + Cinema Bars');
    } else if (/\b(vintage|retro|90s|purana)\b/.test(q)) {
      const p = VIDEO_COLOR_PRESETS.find((x) => x.id === 'vintage_90s')!;
      targetClip.color = { ...targetClip.color, presetId: 'vintage_90s', ...p.patch };
      targetClip.effect = 'vhs_retro';
      actionsDone.push('Vintage 90s VHS Look');
    } else if (/\b(black and white|b&w|bw|kala safed)\b/.test(q)) {
      const p = VIDEO_COLOR_PRESETS.find((x) => x.id === 'bw_contrast')!;
      targetClip.color = { ...targetClip.color, presetId: 'bw_contrast', ...p.patch };
      actionsDone.push('B&W Cinema Look');
    } else if (/\b(bright|roshni|chamka)\b/.test(q)) {
      targetClip.color.brightness = Math.min(180, targetClip.color.brightness + 18);
      actionsDone.push('Brightness +18%');
    }

    if (/\b(glitch)\b/.test(q)) {
      targetClip.effect = 'glitch_rgb';
      actionsDone.push('Glitch RGB');
    } else if (/\b(snow|barf)\b/.test(q)) {
      targetClip.effect = 'snow';
      actionsDone.push('Snowfall FX');
    } else if (/\b(rain|barish)\b/.test(q)) {
      targetClip.effect = 'rain';
      actionsDone.push('Rain FX');
    } else if (/\b(sparkle|chamak)\b/.test(q)) {
      targetClip.effect = 'sparkles';
      actionsDone.push('Sparkles FX');
    }

    if (/\b(zoom|ken burns)\b/.test(q)) {
      targetClip.keyframe = buildMotionPreset('ken_burns_in');
      actionsDone.push('Smooth Zoom In Keyframe');
    }

    if (/\b(mute|chup|awaaz band)\b/.test(q)) {
      targetClip.audio.muted = true;
      actionsDone.push('Clip Muted');
    } else if (/\b(loud|tez awaaz|boost)\b/.test(q)) {
      targetClip.audio.muted = false;
      targetClip.audio.volume = 175;
      actionsDone.push('Volume Boost 175%');
    }

    if (/\b(green screen|chroma|background hatao)\b/.test(q)) {
      targetClip.chromaKey.enabled = true;
      actionsDone.push('Green Screen Chroma Key ON');
    }
  }

  // Title / text extraction
  const titleMatch = rawCmd.match(/['"]([^'"]+)['"]/);
  if (titleMatch || /\b(title|text|likho|caption)\b/.test(q)) {
    const txt = titleMatch ? titleMatch[1] : 'Smart Zone Studio';
    next.textItems.push(createTextItem(txt, playheadSec, 'cinematic_title'));
    actionsDone.push(`Title "${txt}" added`);
  }

  if (/\b(reels|shorts|tiktok|9:16|vertical)\b/.test(q)) {
    next.aspectRatio = '9:16';
    actionsDone.push('Aspect Ratio 9:16 Reels');
  } else if (/\b(youtube|16:9|landscape)\b/.test(q)) {
    next.aspectRatio = '16:9';
    actionsDone.push('Aspect Ratio 16:9');
  }

  return {
    project: next,
    summary: actionsDone.length
      ? `Applied: ${actionsDone.join(', ')}`
      : 'Edit command apply nahi ho paya — kripya "slow motion", "teal & orange", "glitch", "zoom in", ya title quotes mein likhein.',
  };
}
