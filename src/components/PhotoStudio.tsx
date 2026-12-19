import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  RotateCw,
  Send,
  SlidersHorizontal,
  Type,
  Undo2,
} from 'lucide-react';
import { DEFAULT_PHOTO_STATE, PHOTO_PRESETS, PhotoEditState } from '../types';
import { renderPhotoToCanvas } from '../utils/canvasPhoto';

interface PhotoStudioProps {
  imageElement: HTMLImageElement | null;
  imageName: string;
  editState: PhotoEditState;
  canUndo: boolean;
  isAiEditing: boolean;
  lastReply: string;
  isListening: boolean;
  onSelectPhotoFile: (file: File) => void;
  onUpdateState: (next: PhotoEditState, recordUndo?: boolean) => void;
  onAiInstruction: (instruction: string) => Promise<void>;
  onUndo: () => void;
  onReset: () => void;
  onDownload: () => void;
  onToggleVoiceForPhoto: () => void;
  onOpenLiveCamera?: () => void;
}

const SLIDER_CONTROLS: Array<{
  key: keyof Pick<
    PhotoEditState,
    'brightness' | 'contrast' | 'saturation' | 'warmth' | 'sepia' | 'grayscale' | 'vignette' | 'blur'
  >;
  label: string;
  min: number;
  max: number;
  unit: string;
}> = [
  { key: 'brightness', label: 'Brightness', min: 30, max: 200, unit: '%' },
  { key: 'contrast', label: 'Contrast', min: 30, max: 200, unit: '%' },
  { key: 'saturation', label: 'Saturation', min: 0, max: 220, unit: '%' },
  { key: 'warmth', label: 'Warmth', min: -50, max: 50, unit: '' },
  { key: 'sepia', label: 'Sepia', min: 0, max: 100, unit: '%' },
  { key: 'grayscale', label: 'Black & White', min: 0, max: 100, unit: '%' },
  { key: 'vignette', label: 'Vignette', min: 0, max: 100, unit: '%' },
  { key: 'blur', label: 'Blur', min: 0, max: 12, unit: 'px' },
];

export function PhotoStudio({
  imageElement,
  imageName,
  editState,
  canUndo,
  isAiEditing,
  lastReply,
  isListening,
  onSelectPhotoFile,
  onUpdateState,
  onAiInstruction,
  onUndo,
  onReset,
  onDownload,
  onToggleVoiceForPhoto,
  onOpenLiveCamera,
}: PhotoStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [activeTab, setActiveTab] = useState<'adjust' | 'caption'>('adjust');

  useEffect(() => {
    if (!imageElement || !canvasRef.current) return;
    renderPhotoToCanvas(canvasRef.current, imageElement, editState, 1400);
  }, [imageElement, editState]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectPhotoFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onSelectPhotoFile(file);
    }
  };

  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || isAiEditing) return;
    setPromptInput('');
    await onAiInstruction(trimmed);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            Photo Studio
          </h1>
          <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Hinglish ya English mein bolo — Hassaan live photo edit kar dega, ya sliders se fine-tune karein.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenLiveCamera && (
            <button
              type="button"
              onClick={onOpenLiveCamera}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#4338CA]/30 bg-[#EEF2FF] px-4 py-2 text-sm font-medium text-[#3730A3] transition-colors hover:bg-[#E0E7FF] whitespace-nowrap shrink-0 dark:border-[#6366F1]/40 dark:bg-[#1E2440] dark:text-[#C7D2FE] dark:hover:bg-[#272F52]"
            >
              <Camera className="h-4 w-4" />
              <span>Live Camera</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E5E8F0] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#F1F5F9] dark:hover:bg-[#1C2235]"
          >
            <ImagePlus className="h-4 w-4" />
            <span>{imageElement ? 'Nayi Photo' : 'Photo Chuno'}</span>
          </button>
          {imageElement && (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#4338CA] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
            >
              <Download className="h-4 w-4" />
              <span>Download PNG</span>
            </button>
          )}
        </div>
      </div>

      {!imageElement ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD2E1] bg-white px-6 py-16 text-center transition-colors hover:border-[#4338CA] dark:border-[#2B344D] dark:bg-[#131724] dark:hover:border-[#6366F1]"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4338CA] dark:bg-[#6366F1]/15 dark:text-[#818CF8]">
            <ImagePlus className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-[#111827] dark:text-white">
            Edit karne ke liye photo chuno
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Apne computer ya phone se koi bhi photo upload karein ya yahan drag-and-drop karein. Phir bolo: &ldquo;thoda bright aur cinematic kar do&rdquo; ya &ldquo;vintage warm look do&rdquo;.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#4338CA] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Gallery se Photo Chuno</span>
            </button>
            {onOpenLiveCamera && (
              <button
                type="button"
                onClick={onOpenLiveCamera}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#4338CA]/35 bg-[#EEF2FF] px-6 py-2.5 text-sm font-medium text-[#3730A3] transition-colors hover:bg-[#E0E7FF] whitespace-nowrap shrink-0 dark:border-[#6366F1]/40 dark:bg-[#1E2440] dark:text-[#C7D2FE]"
              >
                <Camera className="h-4 w-4" />
                <span>Live Camera Kholo</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          {/* Left: Canvas Preview + Natural Language AI Bar */}
          <div className="flex flex-col gap-4">
            <div className="flex min-h-[340px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#E5E8F0] bg-[#ECEFF6] p-4 dark:border-[#232A3E] dark:bg-[#0F1320]">
              <canvas
                ref={canvasRef}
                className="max-h-[54vh] max-w-full rounded-xl object-contain shadow-sm"
              />
            </div>

            {/* Metadata + Quick Transform Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#525B6D] dark:text-[#94A3B8]">
              <div className="flex items-center gap-2 truncate">
                <span className="truncate font-medium text-[#111827] dark:text-[#F1F5F9]">{imageName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{editState.rotate}°</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState({ ...editState, rotate: (editState.rotate + 270) % 360 }, true)
                  }
                  title="Rotate Left"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Left</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState({ ...editState, rotate: (editState.rotate + 90) % 360 }, true)
                  }
                  title="Rotate Right"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Right</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateState({ ...editState, flipH: !editState.flipH }, true)}
                  title="Flip Horizontal"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateState({ ...editState, flipV: !editState.flipV }, true)}
                  title="Flip Vertical"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
                >
                  <FlipVertical2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={onUndo}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F3F9] disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#525B6D] transition-colors hover:text-[#111827] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Natural Language AI Photo Command Box */}
            <form
              onSubmit={handlePromptSubmit}
              className="rounded-2xl border border-[#E5E8F0] bg-white p-3.5 dark:border-[#232A3E] dark:bg-[#131724]"
            >
              {lastReply && (
                <p className="mb-2.5 text-sm text-[#4338CA] dark:text-[#A5B4FC]">{lastReply}</p>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder='Jaise: "thoda bright aur warm karo", "black & white bana do", "upar Eid Mubarak likho"...'
                  className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:placeholder:text-[#64748B] dark:focus:border-[#6366F1]"
                />
                <button
                  type="button"
                  onClick={onToggleVoiceForPhoto}
                  title="Bolkar edit karein"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors shrink-0 ${
                    isListening
                      ? 'bg-[#DC2626] text-white'
                      : 'border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] hover:bg-[#ECEFF6] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0] dark:hover:bg-[#1C2235]'
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <button
                  type="submit"
                  disabled={isAiEditing || !promptInput.trim()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#4338CA] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                >
                  {isAiEditing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>Apply</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right: Presets + Sliders / Caption Panel */}
          <div className="flex flex-col gap-5 rounded-2xl border border-[#E5E8F0] bg-white p-5 dark:border-[#232A3E] dark:bg-[#131724]">
            {/* Presets */}
            <div>
              <h2 className="text-xs font-semibold text-[#525B6D] dark:text-[#94A3B8]">Quick Looks</h2>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {PHOTO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateState({ ...DEFAULT_PHOTO_STATE, ...editState, ...preset.patch }, true)
                    }
                    className="min-h-[38px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-left text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] hover:bg-[#EEF2FF] whitespace-nowrap truncate dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0] dark:hover:border-[#6366F1] dark:hover:bg-[#1A2036]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-[#E5E8F0] dark:bg-[#232A3E]" />

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
              <button
                type="button"
                onClick={() => setActiveTab('adjust')}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'adjust'
                    ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Adjust</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('caption')}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'caption'
                    ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                    : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                <Type className="h-3.5 w-3.5" />
                <span>Text Caption</span>
              </button>
            </div>

            {activeTab === 'adjust' ? (
              <div className="space-y-3.5 overflow-y-auto pr-1">
                {SLIDER_CONTROLS.map((ctrl) => (
                  <div key={ctrl.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label htmlFor={`slider-${ctrl.key}`} className="font-medium text-[#111827] dark:text-[#E2E8F0]">
                        {ctrl.label}
                      </label>
                      <span className="font-mono tabular-nums text-[#525B6D] dark:text-[#94A3B8]">
                        {editState[ctrl.key]}
                        {ctrl.unit}
                      </span>
                    </div>
                    <input
                      id={`slider-${ctrl.key}`}
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={editState[ctrl.key]}
                      onChange={(e) =>
                        onUpdateState({ ...editState, [ctrl.key]: Number(e.target.value) }, false)
                      }
                      className="h-1.5 w-full cursor-pointer accent-[#4338CA] dark:accent-[#6366F1]"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#111827] dark:text-[#E2E8F0]">
                    Photo par Text Likhein
                  </label>
                  <input
                    type="text"
                    value={editState.overlayText}
                    onChange={(e) => onUpdateState({ ...editState, overlayText: e.target.value }, false)}
                    placeholder="Jaise: Yaadgaar Shaam"
                    className="min-h-[40px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-sm text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#111827] dark:text-[#E2E8F0]">
                    Position
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['top', 'center', 'bottom'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => onUpdateState({ ...editState, overlayPosition: pos }, true)}
                        className={`min-h-[36px] rounded-lg border text-xs font-medium capitalize transition-colors ${
                          editState.overlayPosition === pos
                            ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                            : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#525B6D] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#111827] dark:text-[#E2E8F0]">
                    Text Color
                  </span>
                  <div className="flex items-center gap-2.5">
                    {['#FFFFFF', '#FDE047', '#FCA5A5', '#93C5FD', '#86EFAC'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onUpdateState({ ...editState, overlayColor: hex }, true)}
                        style={{ backgroundColor: hex }}
                        aria-label={`Color ${hex}`}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          editState.overlayColor === hex
                            ? 'scale-110 border-[#4338CA] dark:border-white'
                            : 'border-[#CBD2E1] dark:border-[#334155]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
