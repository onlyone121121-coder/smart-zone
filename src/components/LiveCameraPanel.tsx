import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clapperboard,
  Download,
  Film,
  FlipHorizontal2,
  ImagePlus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Timer,
  Video,
  Wand2,
} from 'lucide-react';

export type LiveArEffect = 'none' | 'sparkles' | 'hearts' | 'cinema_rec' | 'crown' | 'hero_aura' | 'snow';

interface LiveCameraPreset {
  id: string;
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  blur: number;
  vignette: number;
  grayscale: number;
  sepia: number;
  hueRotate: number;
}

const LIVE_PRESETS: LiveCameraPreset[] = [
  { id: 'studio', label: 'Studio Glow', brightness: 110, contrast: 112, saturation: 114, warmth: 8, blur: 0, vignette: 18, grayscale: 0, sepia: 0, hueRotate: 0 },
  { id: 'cinema', label: 'Golden Cinema', brightness: 104, contrast: 122, saturation: 120, warmth: 24, blur: 0, vignette: 36, grayscale: 0, sepia: 10, hueRotate: 0 },
  { id: 'toon', label: '3D Toon Pop', brightness: 112, contrast: 136, saturation: 165, warmth: 6, blur: 0, vignette: 14, grayscale: 0, sepia: 0, hueRotate: 0 },
  { id: 'neon', label: 'Cyber Neon', brightness: 104, contrast: 128, saturation: 155, warmth: -18, blur: 0, vignette: 42, grayscale: 0, sepia: 0, hueRotate: 18 },
  { id: 'portrait', label: 'Soft Portrait', brightness: 114, contrast: 104, saturation: 108, warmth: 12, blur: 1, vignette: 26, grayscale: 0, sepia: 0, hueRotate: 0 },
  { id: 'vintage', label: 'Vintage 90s', brightness: 102, contrast: 108, saturation: 82, warmth: 18, blur: 0, vignette: 40, grayscale: 0, sepia: 42, hueRotate: 0 },
  { id: 'noir', label: 'B&W Noir', brightness: 106, contrast: 134, saturation: 0, warmth: 0, blur: 0, vignette: 46, grayscale: 100, sepia: 0, hueRotate: 0 },
  { id: 'original', label: 'Natural', brightness: 100, contrast: 100, saturation: 100, warmth: 0, blur: 0, vignette: 0, grayscale: 0, sepia: 0, hueRotate: 0 },
];

const AR_EFFECTS: Array<{ id: LiveArEffect; label: string }> = [
  { id: 'none', label: 'No FX' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'hearts', label: 'Heart Bokeh' },
  { id: 'cinema_rec', label: 'Cinema REC' },
  { id: 'crown', label: 'Royal Crown' },
  { id: 'hero_aura', label: 'Hero Aura' },
  { id: 'snow', label: 'Snowfall' },
];

interface LiveCameraPanelProps {
  onSendToPhotoStudio?: (dataUrl: string, fileName: string) => void;
  onUseInFilm?: (dataUrl: string) => void;
  onSendToVideoEditor?: (url: string, name: string, kind: 'video' | 'image') => void;
}

export function LiveCameraPanel({
  onSendToPhotoStudio,
  onUseInFilm,
  onSendToVideoEditor,
}: LiveCameraPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirror, setMirror] = useState(true);
  const [activePreset, setActivePreset] = useState('studio');
  const [arEffect, setArEffect] = useState<LiveArEffect>('sparkles');

  const [brightness, setBrightness] = useState(110);
  const [contrast, setContrast] = useState(112);
  const [saturation, setSaturation] = useState(114);
  const [warmth, setWarmth] = useState(8);
  const [blur, setBlur] = useState(0);
  const [vignette, setVignette] = useState(18);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [hueRotate, setHueRotate] = useState(0);
  const [overlayText, setOverlayText] = useState('');

  const [countdown, setCountdown] = useState<number | null>(null);
  const [flashBurst, setFlashBurst] = useState(false);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [hasFallbackPhoto, setHasFallbackPhoto] = useState(false);
  const [sentBadge, setSentBadge] = useState('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      setCameraError('');
      stopCamera();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Is browser mein Live Camera available nahi hai — neeche se photo upload karke Live FX use karein.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: mode,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } catch {
        setCameraError('Camera permission nahi mili ya webcam connect nahi hai. Permission Allow karein ya photo upload karke Live FX dekhein.');
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    return () => {
      stopCamera();
      if (recordedVideoUrl) URL.revokeObjectURL(recordedVideoUrl);
    };
  }, [stopCamera, recordedVideoUrl]);

  const applyPreset = (preset: LiveCameraPreset) => {
    setActivePreset(preset.id);
    setBrightness(preset.brightness);
    setContrast(preset.contrast);
    setSaturation(preset.saturation);
    setWarmth(preset.warmth);
    setBlur(preset.blur);
    setVignette(preset.vignette);
    setGrayscale(preset.grayscale);
    setSepia(preset.sepia);
    setHueRotate(preset.hueRotate);
  };

  // Real-time 60fps Live Camera & AR FX Canvas Loop
  useEffect(() => {
    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      const fallbackImg = fallbackImgRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = 960;
          const h = 540;
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          const t = (performance.now() - startMs) / 1000;

          ctx.clearRect(0, 0, w, h);

          const hasLiveVideo = cameraActive && video && video.readyState >= 2 && video.videoWidth > 0;
          const source = hasLiveVideo ? video : hasFallbackPhoto && fallbackImg ? fallbackImg : null;

          if (!source) {
            const bg = ctx.createLinearGradient(0, 0, w, h);
            bg.addColorStop(0, '#0F172A');
            bg.addColorStop(0.5, '#1E1B4B');
            bg.addColorStop(1, '#312E81');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);

            ctx.textAlign = 'center';
            ctx.fillStyle = '#F8FAFC';
            ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
            ctx.fillText('Live Camera Studio Ready', w / 2, h * 0.45);
            ctx.fillStyle = '#CBD5E1';
            ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
            ctx.fillText('Upar "Camera Chalu Karein" dabayein ya apni Photo upload karke Live Filters dekhein', w / 2, h * 0.54);
          } else {
            const srcW = hasLiveVideo ? video!.videoWidth : fallbackImg!.naturalWidth || w;
            const srcH = hasLiveVideo ? video!.videoHeight : fallbackImg!.naturalHeight || h;
            const scale = Math.max(w / srcW, h / srcH);
            const drawW = srcW * scale;
            const drawH = srcH * scale;
            const dx = (w - drawW) / 2;
            const dy = (h - drawH) / 2;

            ctx.save();
            ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%) hue-rotate(${hueRotate}deg) blur(${blur}px)`;
            if (mirror && facingMode === 'user') {
              ctx.translate(w, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(source, dx, dy, drawW, drawH);
            ctx.restore();

            if (warmth !== 0) {
              ctx.fillStyle =
                warmth > 0
                  ? `rgba(255, 145, 45, ${Math.min(0.28, warmth / 180)})`
                  : `rgba(56, 189, 248, ${Math.min(0.28, Math.abs(warmth) / 180)})`;
              ctx.fillRect(0, 0, w, h);
            }

            if (vignette > 0) {
              const vGrad = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.62);
              vGrad.addColorStop(0, 'rgba(0,0,0,0)');
              vGrad.addColorStop(1, `rgba(0,0,0,${(vignette / 100) * 0.85})`);
              ctx.fillStyle = vGrad;
              ctx.fillRect(0, 0, w, h);
            }
          }

          // Live AR Overlays
          if (arEffect === 'sparkles' || arEffect === 'snow') {
            for (let i = 0; i < 24; i++) {
              const x = ((i * 113 + Math.sin(t * 1.4 + i) * 32) % w + w) % w;
              const y = ((i * 79 + t * (arEffect === 'snow' ? 64 : 26)) % h);
              const a = 0.4 + 0.55 * Math.abs(Math.sin(t * 3 + i));
              ctx.fillStyle =
                arEffect === 'snow' ? `rgba(255,255,255,${a.toFixed(2)})` : `rgba(253,224,71,${a.toFixed(2)})`;
              ctx.beginPath();
              ctx.arc(x, y, arEffect === 'snow' ? 3.5 : 4, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (arEffect === 'hearts') {
            ctx.textAlign = 'center';
            for (let i = 0; i < 12; i++) {
              const hx = ((i * 147 + Math.sin(t + i) * 24) % w + w) % w;
              const hy = h - ((i * 93 + t * 55) % (h + 40));
              ctx.fillStyle = `rgba(244, 114, 182, ${(0.45 + 0.4 * Math.sin(t * 2 + i)).toFixed(2)})`;
              ctx.font = '24px sans-serif';
              ctx.fillText('♥', hx, hy);
            }
          } else if (arEffect === 'crown') {
            ctx.save();
            ctx.translate(w / 2, h * 0.17 + Math.sin(t * 2.5) * 4);
            ctx.fillStyle = '#FBBF24';
            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-48, 22);
            ctx.lineTo(-38, -22);
            ctx.lineTo(-14, 2);
            ctx.lineTo(0, -32);
            ctx.lineTo(14, 2);
            ctx.lineTo(38, -22);
            ctx.lineTo(48, 22);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          } else if (arEffect === 'hero_aura') {
            const aura = ctx.createRadialGradient(w / 2, h / 2, h * 0.22, w / 2, h / 2, w * 0.56);
            aura.addColorStop(0, 'rgba(99,102,241,0)');
            aura.addColorStop(0.8, `rgba(56,189,248,${(0.18 + 0.1 * Math.sin(t * 4)).toFixed(2)})`);
            aura.addColorStop(1, 'rgba(244,114,182,0.34)');
            ctx.fillStyle = aura;
            ctx.fillRect(0, 0, w, h);
          } else if (arEffect === 'cinema_rec') {
            ctx.strokeStyle = 'rgba(255,255,255,0.65)';
            ctx.lineWidth = 2;
            ctx.strokeRect(24, 24, w - 48, h - 48);
            ctx.fillStyle = '#EF4444';
            ctx.beginPath();
            ctx.arc(48, 48, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '600 14px "JetBrains Mono", monospace';
            ctx.textAlign = 'left';
            ctx.fillText('LIVE STUDIO · 60FPS', 64, 53);
          }

          if (overlayText.trim()) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = '700 32px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillText(overlayText.trim(), w / 2 + 2, h - 38);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(overlayText.trim(), w / 2, h - 40);
            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    cameraActive,
    hasFallbackPhoto,
    mirror,
    facingMode,
    brightness,
    contrast,
    saturation,
    warmth,
    blur,
    vignette,
    grayscale,
    sepia,
    hueRotate,
    arEffect,
    overlayText,
  ]);

  const snapPhotoNow = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setFlashBurst(true);
    window.setTimeout(() => setFlashBurst(false), 220);
    const dataUrl = canvas.toDataURL('image/png');
    setCapturedPhotoUrl(dataUrl);
  };

  const triggerTimerCapture = (sec: number) => {
    if (sec <= 0) {
      snapPhotoNow();
      return;
    }
    setCountdown(sec);
    let left = sec;
    const id = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(id);
        setCountdown(null);
        snapPhotoNow();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const toggleRecording = () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        if (recordedVideoUrl) URL.revokeObjectURL(recordedVideoUrl);
        setRecordedVideoUrl(URL.createObjectURL(blob));
      };
      rec.start(200);
      recorderRef.current = rec;
      setIsRecording(true);
    } catch {
      setCameraError('Live Video recording is browser par supported nahi hai.');
    }
  };

  const handleUploadFallbackPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        fallbackImgRef.current = img;
        setHasFallbackPhoto(true);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <video ref={videoRef} playsInline muted className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadFallbackPhoto}
      />

      {/* Camera Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
        <div className="flex flex-wrap items-center gap-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] dark:bg-[#6366F1]"
            >
              <Camera className="h-4 w-4" />
              <span>Camera Chalu Karein</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5" />
              <span>Camera Band Karein</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = facingMode === 'user' ? 'environment' : 'user';
              setFacingMode(next);
              if (cameraActive) void startCamera(next);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Flip Cam</span>
          </button>
          <button
            type="button"
            onClick={() => setMirror((m) => !m)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
              mirror
                ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/15 dark:text-[#C7D2FE]'
                : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#525B6D] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            <span>Mirror</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-2 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Photo Upload FX</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerTimerCapture(0)}
            disabled={!cameraActive && !hasFallbackPhoto}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-45"
          >
            <Camera className="h-4 w-4" />
            <span>Photo Khicho</span>
          </button>
          <button
            type="button"
            onClick={() => triggerTimerCapture(3)}
            disabled={(!cameraActive && !hasFallbackPhoto) || countdown !== null}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] bg-white px-3 py-2 text-xs font-medium text-[#111827] hover:border-[#4338CA] disabled:opacity-45 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{countdown !== null ? `${countdown}s...` : '3s Timer'}</span>
          </button>
          <button
            type="button"
            onClick={toggleRecording}
            disabled={!cameraActive && !hasFallbackPhoto}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-45 ${
              isRecording ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#1E293B] hover:bg-[#0F172A] dark:bg-[#334155]'
            }`}
          >
            <Video className="h-4 w-4" />
            <span>{isRecording ? 'Stop Rec' : 'Record Video'}</span>
          </button>
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          {cameraError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Live Preview Stage */}
        <div className="space-y-4 lg:col-span-8">
          <div className="relative overflow-hidden rounded-2xl border border-[#E5E8F0] bg-[#0B0E17] shadow-sm dark:border-[#232A3E]">
            <canvas ref={canvasRef} className="aspect-video w-full object-contain" />
            {flashBurst && <div className="pointer-events-none absolute inset-0 bg-white/80" />}
            {countdown !== null && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
                <span className="font-display text-6xl font-bold text-white">{countdown}</span>
              </div>
            )}
          </div>

          {/* Captured Photo & Video Outputs */}
          {(capturedPhotoUrl || recordedVideoUrl) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {capturedPhotoUrl && (
                <div className="space-y-2.5 rounded-2xl border border-[#E5E8F0] bg-white p-3.5 dark:border-[#232A3E] dark:bg-[#131724]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#111827] dark:text-white">
                      Captured Live Photo
                    </span>
                    {sentBadge && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3 w-3" /> {sentBadge}
                      </span>
                    )}
                  </div>
                  <img
                    src={capturedPhotoUrl}
                    alt="Captured Live Camera Photo"
                    className="aspect-video w-full rounded-xl object-cover"
                  />
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={capturedPhotoUrl}
                      download={`smart-zone-cam-${Date.now()}.png`}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download PNG</span>
                    </a>
                    {onSendToPhotoStudio && (
                      <button
                        type="button"
                        onClick={() => {
                          onSendToPhotoStudio(capturedPhotoUrl, `live-cam-${Date.now()}.png`);
                          setSentBadge('Photo Studio mein bheja!');
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        <Wand2 className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                        <span>AI Photo Edit</span>
                      </button>
                    )}
                    {onUseInFilm && (
                      <button
                        type="button"
                        onClick={() => {
                          onUseInFilm(capturedPhotoUrl);
                          setSentBadge('Film Scene mein add hua!');
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        <Clapperboard className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                        <span>Film mein Daalein</span>
                      </button>
                    )}
                    {onSendToVideoEditor && (
                      <button
                        type="button"
                        onClick={() => {
                          onSendToVideoEditor(capturedPhotoUrl, `live-cam-photo-${Date.now()}.png`, 'image');
                          setSentBadge('Video Editor mein bheja!');
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white whitespace-nowrap shrink-0"
                      >
                        <Film className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                        <span>Video Editor mein Edit</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {recordedVideoUrl && (
                <div className="space-y-2.5 rounded-2xl border border-[#E5E8F0] bg-white p-3.5 dark:border-[#232A3E] dark:bg-[#131724]">
                  <span className="block text-xs font-semibold text-[#111827] dark:text-white">
                    Recorded Live FX Video
                  </span>
                  <video src={recordedVideoUrl} controls className="aspect-video w-full rounded-xl bg-black" />
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={recordedVideoUrl}
                      download={`smart-zone-live-video-${Date.now()}.webm`}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3730A3] dark:bg-[#6366F1] whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Video (.webm)</span>
                    </a>
                    {onSendToVideoEditor && (
                      <button
                        type="button"
                        onClick={() => {
                          onSendToVideoEditor(recordedVideoUrl, `live-cam-video-${Date.now()}.webm`, 'video');
                          setSentBadge('Recorded video Video Editor mein bheja!');
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white whitespace-nowrap shrink-0"
                      >
                        <Film className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                        <span>Video Editor mein Edit</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Live Filter & AR Effects Controls */}
        <div className="space-y-4 rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724] lg:col-span-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
              <span>Live Studio Looks</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {LIVE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-left text-xs font-medium transition-colors ${
                    activePreset === p.id
                      ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                      : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#111827] dark:text-white">Animated AR Effects</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {AR_EFFECTS.map((fx) => (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() => setArEffect(fx.id)}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-left text-xs font-medium transition-colors ${
                    arEffect === fx.id
                      ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                      : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                  }`}
                >
                  {fx.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-white">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
              <span>Live Adjustments</span>
            </p>
            <div className="space-y-2.5">
              {[
                { label: 'Brightness', value: brightness, min: 50, max: 180, set: setBrightness },
                { label: 'Contrast', value: contrast, min: 50, max: 180, set: setContrast },
                { label: 'Color Pop', value: saturation, min: 0, max: 200, set: setSaturation },
                { label: 'Warmth', value: warmth, min: -40, max: 40, set: setWarmth },
                { label: 'Soft Portrait', value: blur, min: 0, max: 6, set: setBlur },
                { label: 'Vignette', value: vignette, min: 0, max: 80, set: setVignette },
              ].map((ctrl) => (
                <div key={ctrl.label}>
                  <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                    <span>{ctrl.label}</span>
                    <span className="font-mono tabular-nums">{ctrl.value}</span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.value}
                    onChange={(e) => ctrl.set(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[#4338CA] dark:accent-[#6366F1]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827] dark:text-white">
              Live Caption / Stamp
            </label>
            <input
              type="text"
              value={overlayText}
              onChange={(e) => setOverlayText(e.target.value)}
              placeholder="Jaise: Smart Zone Studio..."
              className="min-h-[38px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
