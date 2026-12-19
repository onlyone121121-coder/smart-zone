import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  Bookmark,
  Camera,
  Copy,
  Crop,
  Download,
  Eye,
  EyeOff,
  Film,
  Grid,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Magnet,
  Mic,
  MicOff,
  Music2,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  SplitSquareHorizontal,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppMode,
  TextOverlayAnimation,
  TextOverlayTemplate,
  VideoAspectRatio,
  VideoBlendMode,
  VideoColorPresetId,
  VideoEditorPrefillRequest,
  VideoEditorProject,
  VideoEffectType,
  VideoFitMode,
  VideoMediaAsset,
  VideoMotionPreset,
  VideoTextTrackItem,
  VideoTimelineClip,
  VideoTransitionType,
} from '../types';
import {
  applyOfflineVideoCommand,
  buildMotionPreset,
  computeCanvasHistogram,
  createColorCardAsset,
  createEmptyProject,
  createTextItem,
  createTimelineClip,
  FONT_FAMILY_OPTIONS,
  formatTimecode,
  generateBuiltinAudioAsset,
  generateDemoMotionVideoAsset,
  getCanvasSize,
  HistogramBins,
  parseSubtitlesToTextItems,
  probeMediaFile,
  probeMediaUrl,
  renderVideoEditorFrame,
  STICKER_PACK,
  TEXT_ANIMATION_OPTIONS,
  TEXT_TEMPLATE_OPTIONS,
  VIDEO_ASPECT_RATIOS,
  VIDEO_BLEND_OPTIONS,
  VIDEO_COLOR_PRESETS,
  VIDEO_EFFECT_OPTIONS,
  VIDEO_MOTION_OPTIONS,
  VIDEO_TRANSITION_OPTIONS,
} from '../utils/videoEditorEngine';

const SAVED_VIDEO_PROJECTS_KEY = 'smart-zone-video-editor-projects-v1';

interface VideoEditorProProps {
  programMode: AppMode;
  isOnline: boolean;
  prefillRequest?: VideoEditorPrefillRequest | null;
}

type LeftBinTab = 'media' | 'text' | 'audio' | 'ai';
type InspectorTab = 'basic' | 'transform' | 'color' | 'effects' | 'keyframe' | 'audio';

interface DragState {
  mode: 'move' | 'trim_left' | 'trim_right';
  targetType: 'clip' | 'text';
  id: string;
  startClientX: number;
  origStartSec: number;
  origDurationSec: number;
  origTrimStartSec: number;
}

export function VideoEditorPro({ programMode, isOnline, prefillRequest }: VideoEditorProProps) {
  const [project, setProject] = useState<VideoEditorProject>(() => createEmptyProject('Smart Zone Cut 01'));
  const [assets, setAssets] = useState<VideoMediaAsset[]>([]);
  const [undoStack, setUndoStack] = useState<VideoEditorProject[]>([]);
  const [redoStack, setRedoStack] = useState<VideoEditorProject[]>([]);

  const [savedProjects, setSavedProjects] = useState<VideoEditorProject[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_VIDEO_PROJECTS_KEY);
      return raw ? (JSON.parse(raw) as VideoEditorProject[]) : [];
    } catch {
      return [];
    }
  });

  const [leftTab, setLeftTab] = useState<LeftBinTab>('media');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('basic');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);

  const [playheadSec, setPlayheadSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pxPerSec, setPxPerSec] = useState(64);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showGuides, setShowGuides] = useState(false);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showHistogram, setShowHistogram] = useState(true);

  const [statusMessage, setStatusMessage] = useState(
    'Video, Photo ya Audio import karein — ya 1-click Demo Clip add karke saare pro tools test karein.'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [isAiWorking, setIsAiWorking] = useState(false);
  const [isRecordingMic, setIsRecordingMic] = useState(false);

  const [aiCommand, setAiCommand] = useState('');
  const [ttsScript, setTtsScript] = useState('');
  const [ttsVoiceStyle, setTtsVoiceStyle] = useState<'male' | 'female' | 'dramatic' | 'calm'>('male');
  const [subtitleBulkInput, setSubtitleBulkInput] = useState('');

  const [histogram, setHistogram] = useState<HistogramBins>({ r: [], g: [], b: [] });
  const [vuLevel, setVuLevel] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaElsRef = useRef<Record<string, HTMLVideoElement | HTMLImageElement | HTMLAudioElement | null>>({});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioChainMapRef = useRef<
    Record<
      string,
      {
        gain: GainNode;
        panner: StereoPannerNode;
        bass: BiquadFilterNode;
        treble: BiquadFilterNode;
      }
    >
  >({});

  const dragRef = useRef<DragState | null>(null);
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);
  const cancelExportRef = useRef(false);
  const lastPrefillIdRef = useRef<number | null>(null);
  const isCanvasDraggingRef = useRef(false);

  const canUseAi = programMode === 'online' && isOnline;

  const assetsMap = useMemo(() => {
    const map: Record<string, VideoMediaAsset> = {};
    assets.forEach((a) => {
      map[a.id] = a;
    });
    return map;
  }, [assets]);

  const totalDurationSec = useMemo(() => {
    const clipMax = project.clips.reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
    const textMax = project.textItems.reduce((m, t) => Math.max(m, t.startSec + t.durationSec), 0);
    return Math.max(12, Number(Math.max(clipMax, textMax).toFixed(2)));
  }, [project.clips, project.textItems]);

  const selectedClip = useMemo(
    () => project.clips.find((c) => c.id === selectedClipId) || null,
    [project.clips, selectedClipId]
  );

  const selectedText = useMemo(
    () => project.textItems.find((t) => t.id === selectedTextId) || null,
    [project.textItems, selectedTextId]
  );

  const commitProject = useCallback((updater: (prev: VideoEditorProject) => VideoEditorProject, recordUndo = true) => {
    setProject((prev) => {
      const next = updater(prev);
      if (recordUndo) {
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
      }
      return { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, project]);
      setProject(last);
      return prev.slice(0, -1);
    });
  }, [project]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setUndoStack((u) => [...u, project]);
      setProject(last);
      return prev.slice(0, -1);
    });
  }, [project]);

  const ensureAudioGraph = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const dest = ctx.createMediaStreamDestination();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.connect(ctx.destination);
      analyser.connect(dest);
      audioCtxRef.current = ctx;
      streamDestRef.current = dest;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const addAssetAndPlace = useCallback(
    (asset: VideoMediaAsset, preferredTrack?: 'V1' | 'V2' | 'A1') => {
      setAssets((prev) => [asset, ...prev]);
      const targetTrack: 'V1' | 'V2' | 'A1' =
        preferredTrack || (asset.kind === 'audio' ? 'A1' : 'V1');
      commitProject((prev) => {
        const trackEnd = prev.clips
          .filter((c) => c.track === targetTrack)
          .reduce((m, c) => Math.max(m, c.startSec + c.durationSec), 0);
        const startAt = targetTrack === 'A1' ? playheadSec : trackEnd;
        const newClip = createTimelineClip(asset, targetTrack, startAt);
        setSelectedClipId(newClip.id);
        setSelectedTextId(null);
        return { ...prev, clips: [...prev.clips, newClip] };
      });
    },
    [commitProject, playheadSec]
  );

  // Handle incoming media from Live Camera / Chat command
  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastPrefillIdRef.current) return;
    lastPrefillIdRef.current = prefillRequest.id;

    if (prefillRequest.mediaUrl && prefillRequest.mediaKind) {
      void probeMediaUrl(
        prefillRequest.mediaUrl,
        prefillRequest.mediaName || 'Camera Capture',
        prefillRequest.mediaKind
      ).then((asset) => {
        addAssetAndPlace(asset);
        setStatusMessage(`"${asset.name}" timeline par add ho gaya — ab edit karein!`);
      });
    }
    if (prefillRequest.initialCommand) {
      setAiCommand(prefillRequest.initialCommand);
      setLeftTab('ai');
    }
  }, [prefillRequest, addAssetAndPlace]);

  // Keep DOM media elements synchronized with timeline clips
  useEffect(() => {
    const activeIds = new Set(project.clips.map((c) => c.id));
    Object.keys(mediaElsRef.current).forEach((id) => {
      if (!activeIds.has(id)) {
        const el = mediaElsRef.current[id];
        if (el instanceof HTMLMediaElement) {
          el.pause();
          el.src = '';
        }
        delete mediaElsRef.current[id];
        delete audioChainMapRef.current[id];
      }
    });

    project.clips.forEach((clip) => {
      if (mediaElsRef.current[clip.id]) return;
      const asset = assetsMap[clip.assetId];
      if (!asset || asset.kind === 'color_card') return;

      if (asset.kind === 'image') {
        const img = new Image();
        img.src = asset.url;
        mediaElsRef.current[clip.id] = img;
      } else if (asset.kind === 'video') {
        const v = document.createElement('video');
        v.src = asset.url;
        v.preload = 'auto';
        v.playsInline = true;
        v.crossOrigin = 'anonymous';
        mediaElsRef.current[clip.id] = v;
      } else if (asset.kind === 'audio') {
        const a = document.createElement('audio');
        a.src = asset.url;
        a.preload = 'auto';
        a.crossOrigin = 'anonymous';
        mediaElsRef.current[clip.id] = a;
      }
    });
  }, [project.clips, assetsMap]);

  const attachAudioNodeChain = useCallback(
    (clipId: string, mediaEl: HTMLMediaElement) => {
      if (audioChainMapRef.current[clipId]) return audioChainMapRef.current[clipId];
      const ctx = ensureAudioGraph();
      if (!ctx || !analyserRef.current) return null;
      try {
        const src = ctx.createMediaElementSource(mediaEl);
        const bass = ctx.createBiquadFilter();
        bass.type = 'lowshelf';
        bass.frequency.value = 180;
        const treble = ctx.createBiquadFilter();
        treble.type = 'highshelf';
        treble.frequency.value = 3400;
        const panner = ctx.createStereoPanner();
        const gain = ctx.createGain();
        src.connect(bass);
        bass.connect(treble);
        treble.connect(panner);
        panner.connect(gain);
        gain.connect(analyserRef.current);
        const chain = { gain, panner, bass, treble };
        audioChainMapRef.current[clipId] = chain;
        return chain;
      } catch {
        return null;
      }
    },
    [ensureAudioGraph]
  );

  // Sync media elements + Web Audio parameters to current playhead
  const syncMediaToPlayhead = useCallback(
    (tSec: number, playing: boolean) => {
      project.clips.forEach((clip) => {
        const el = mediaElsRef.current[clip.id];
        if (!(el instanceof HTMLMediaElement)) return;
        const asset = assetsMap[clip.assetId];
        const inRange = tSec >= clip.startSec && tSec <= clip.startSec + clip.durationSec;

        if (!inRange) {
          if (!el.paused) el.pause();
          return;
        }

        const localElapsed = Math.max(0, tSec - clip.startSec);
        const rawTarget = clip.freezeFrame
          ? clip.trimStartSec
          : clip.reverse
            ? Math.max(0, clip.trimStartSec + Math.max(0, clip.durationSec - localElapsed) * clip.speed)
            : clip.trimStartSec + localElapsed * clip.speed;
        const clampedTarget = Math.max(
          0,
          Math.min(Math.max(0.05, (asset?.durationSec || clip.sourceDurationSec) - 0.04), rawTarget)
        );

        const drift = Math.abs((el.currentTime || 0) - clampedTarget);
        if (!playing || clip.reverse || clip.freezeFrame || drift > 0.24) {
          try {
            el.currentTime = clampedTarget;
          } catch {
            // ignore seek before metadata
          }
        }

        // Compute audio envelope (volume + fade in/out + track mute)
        const trackMuted =
          clip.track === 'A1'
            ? project.tracksMuted.A1
            : clip.track === 'V2'
              ? project.tracksMuted.V2
              : project.tracksMuted.V1;

        let env = 1;
        if (clip.audio.fadeInSec > 0 && localElapsed < clip.audio.fadeInSec) {
          env *= localElapsed / clip.audio.fadeInSec;
        }
        const rem = clip.durationSec - localElapsed;
        if (clip.audio.fadeOutSec > 0 && rem < clip.audio.fadeOutSec) {
          env *= Math.max(0, rem / clip.audio.fadeOutSec);
        }

        const effectiveVol =
          trackMuted || clip.audio.muted || clip.reverse || clip.freezeFrame
            ? 0
            : Math.max(0, Math.min(2, (clip.audio.volume / 100) * env));

        const chain = playing ? attachAudioNodeChain(clip.id, el) : audioChainMapRef.current[clip.id];
        if (chain && audioCtxRef.current) {
          chain.gain.gain.setTargetAtTime(effectiveVol, audioCtxRef.current.currentTime, 0.03);
          chain.panner.pan.setTargetAtTime(clip.audio.pan / 100, audioCtxRef.current.currentTime, 0.03);
          chain.bass.gain.setTargetAtTime(clip.audio.bassDb, audioCtxRef.current.currentTime, 0.04);
          chain.treble.gain.setTargetAtTime(clip.audio.trebleDb, audioCtxRef.current.currentTime, 0.04);
          el.volume = 1;
          el.muted = false;
        } else {
          el.muted = effectiveVol === 0;
          el.volume = Math.min(1, effectiveVol);
        }

        el.playbackRate = Math.max(0.25, Math.min(4, clip.speed));

        if (playing && !clip.reverse && !clip.freezeFrame) {
          if (el.paused) {
            void el.play().catch(() => {
              // ignore autoplay restriction
            });
          }
        } else if (!el.paused) {
          el.pause();
        }
      });
    },
    [project.clips, project.tracksMuted, assetsMap, attachAudioNodeChain]
  );

  // Main 60fps Canvas Render & Playback Loop
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let histCounter = 0;

    const frameLoop = (now: number) => {
      const dt = Math.min(0.06, (now - lastNow) / 1000);
      lastNow = now;

      let activeTime = playheadSec;
      if (isPlaying && !isExporting) {
        activeTime = playheadSec + dt;
        const loopEnd = project.loopOutSec !== null ? project.loopOutSec : totalDurationSec;
        const loopStart = project.loopInSec !== null ? project.loopInSec : 0;

        if (activeTime >= loopEnd) {
          if (project.loopInSec !== null || project.loopOutSec !== null) {
            activeTime = loopStart;
          } else {
            activeTime = loopEnd;
            setIsPlaying(false);
          }
        }
        setPlayheadSec(activeTime);
      }

      syncMediaToPlayhead(activeTime, isPlaying || isExporting);

      const canvas = canvasRef.current;
      if (canvas) {
        const size = getCanvasSize(project.aspectRatio);
        if (canvas.width !== size.width || canvas.height !== size.height) {
          canvas.width = size.width;
          canvas.height = size.height;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const visualEls: Record<string, HTMLVideoElement | HTMLImageElement | null> = {};
          Object.entries(mediaElsRef.current).forEach(([k, v]) => {
            if (v instanceof HTMLVideoElement || v instanceof HTMLImageElement) {
              visualEls[k] = v;
            }
          });
          renderVideoEditorFrame(ctx, size.width, size.height, project, assetsMap, visualEls, activeTime, {
            showGuides: showGuides && !isExporting,
            compareOriginal,
            selectedTextId: isExporting ? null : selectedTextId,
          });

          histCounter += 1;
          if (showHistogram && histCounter % 6 === 0 && !isExporting) {
            setHistogram(computeCanvasHistogram(ctx, size.width, size.height));
          }
        }
      }

      if (analyserRef.current && (isPlaying || isExporting)) {
        const bins = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(bins);
        const avg = bins.reduce((a, b) => a + b, 0) / Math.max(1, bins.length);
        setVuLevel(Math.min(100, Math.round((avg / 190) * 100)));
      } else if (!isPlaying) {
        setVuLevel(0);
      }

      rafId = requestAnimationFrame(frameLoop);
    };

    rafId = requestAnimationFrame(frameLoop);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    isExporting,
    playheadSec,
    totalDurationSec,
    project,
    assetsMap,
    showGuides,
    compareOriginal,
    showHistogram,
    selectedTextId,
    syncMediaToPlayhead,
  ]);

  // Stop all HTMLMediaElements on unmount
  useEffect(() => {
    return () => {
      Object.values(mediaElsRef.current).forEach((el) => {
        if (el instanceof HTMLMediaElement) el.pause();
      });
    };
  }, []);

  // File Import Handler
  const handleFilesImport = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setStatusMessage('Media files load aur waveform analyze ho rahi hain...');
    for (const file of Array.from(files)) {
      const asset = await probeMediaFile(file);
      addAssetAndPlace(asset);
    }
    setStatusMessage('Files Timeline par add ho gayin! Split, Trim, Color, Effects sab ready hain.');
  };

  // Timeline Clip Operations: Split, Duplicate, Detach Audio, Freeze Frame, Delete
  const handleSplitAtPlayhead = useCallback(() => {
    if (selectedTextId) {
      const tItem = project.textItems.find((t) => t.id === selectedTextId);
      if (tItem && playheadSec > tItem.startSec + 0.25 && playheadSec < tItem.startSec + tItem.durationSec - 0.25) {
        const leftDur = Number((playheadSec - tItem.startSec).toFixed(2));
        const rightDur = Number((tItem.durationSec - leftDur).toFixed(2));
        const rightItem: VideoTextTrackItem = {
          ...tItem,
          id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          startSec: Number(playheadSec.toFixed(2)),
          durationSec: rightDur,
        };
        commitProject((prev) => ({
          ...prev,
          textItems: prev.textItems.flatMap((x) =>
            x.id === tItem.id ? [{ ...x, durationSec: leftDur }, rightItem] : [x]
          ),
        }));
        setSelectedTextId(rightItem.id);
        setStatusMessage('Text layer playhead par split ho gayi!');
        return;
      }
    }

    const target =
      (selectedClipId &&
        project.clips.find(
          (c) =>
            c.id === selectedClipId &&
            playheadSec > c.startSec + 0.2 &&
            playheadSec < c.startSec + c.durationSec - 0.2
        )) ||
      project.clips.find(
        (c) =>
          playheadSec > c.startSec + 0.2 &&
          playheadSec < c.startSec + c.durationSec - 0.2
      );

    if (!target) {
      setStatusMessage('Split karne ke liye playhead ko kisi clip ke beech mein rakhein.');
      return;
    }

    const leftDur = Number((playheadSec - target.startSec).toFixed(2));
    const rightDur = Number((target.durationSec - leftDur).toFixed(2));
    const rightClip: VideoTimelineClip = {
      ...target,
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      startSec: Number(playheadSec.toFixed(2)),
      durationSec: rightDur,
      trimStartSec: Number((target.trimStartSec + leftDur * target.speed).toFixed(2)),
      transitionIn: 'none',
      transform: { ...target.transform },
      color: { ...target.color },
      chromaKey: { ...target.chromaKey },
      keyframe: { ...target.keyframe },
      audio: { ...target.audio },
    };

    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.flatMap((c) =>
        c.id === target.id ? [{ ...c, durationSec: leftDur }, rightClip] : [c]
      ),
    }));
    setSelectedClipId(rightClip.id);
    setStatusMessage(`Clip "${target.name}" split ho gaya!`);
  }, [project.clips, project.textItems, selectedClipId, selectedTextId, playheadSec, commitProject]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedClip) {
      const copy: VideoTimelineClip = {
        ...selectedClip,
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        startSec: Number((selectedClip.startSec + selectedClip.durationSec).toFixed(2)),
        transform: { ...selectedClip.transform },
        color: { ...selectedClip.color },
        chromaKey: { ...selectedClip.chromaKey },
        keyframe: { ...selectedClip.keyframe },
        audio: { ...selectedClip.audio },
      };
      commitProject((prev) => ({ ...prev, clips: [...prev.clips, copy] }));
      setSelectedClipId(copy.id);
      setStatusMessage('Clip duplicate ho gaya.');
    } else if (selectedText) {
      const copy: VideoTextTrackItem = {
        ...selectedText,
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        startSec: Number((selectedText.startSec + selectedText.durationSec).toFixed(2)),
      };
      commitProject((prev) => ({ ...prev, textItems: [...prev.textItems, copy] }));
      setSelectedTextId(copy.id);
      setStatusMessage('Text layer duplicate ho gayi.');
    }
  }, [selectedClip, selectedText, commitProject]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedClipId) {
      commitProject((prev) => ({
        ...prev,
        clips: prev.clips.filter((c) => c.id !== selectedClipId),
      }));
      setSelectedClipId(null);
      setStatusMessage('Clip timeline se hata diya gaya.');
    } else if (selectedTextId) {
      commitProject((prev) => ({
        ...prev,
        textItems: prev.textItems.filter((t) => t.id !== selectedTextId),
      }));
      setSelectedTextId(null);
      setStatusMessage('Text item delete ho gaya.');
    }
  }, [selectedClipId, selectedTextId, commitProject]);

  const handleDetachAudio = () => {
    if (!selectedClip || selectedClip.track === 'A1') return;
    const asset = assetsMap[selectedClip.assetId];
    if (!asset || asset.kind !== 'video') {
      setStatusMessage('Sirf Video clips se audio alag (detach) ho sakti hai.');
      return;
    }
    const audioAsset: VideoMediaAsset = {
      ...asset,
      id: `asset-aud-${Date.now()}`,
      name: `${asset.name} (Audio)`,
      kind: 'audio',
    };
    setAssets((prev) => [audioAsset, ...prev]);
    const audioClip: VideoTimelineClip = {
      ...createTimelineClip(audioAsset, 'A1', selectedClip.startSec),
      durationSec: selectedClip.durationSec,
      trimStartSec: selectedClip.trimStartSec,
      speed: selectedClip.speed,
      audio: { ...selectedClip.audio, muted: false },
    };
    commitProject((prev) => ({
      ...prev,
      clips: [
        ...prev.clips.map((c) =>
          c.id === selectedClip.id ? { ...c, audio: { ...c.audio, muted: true } } : c
        ),
        audioClip,
      ],
    }));
    setSelectedClipId(audioClip.id);
    setStatusMessage('Audio Track A1 par detach ho gayi aur video clip mute ho gaya!');
  };

  const handleFreezeFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const freezeAsset: VideoMediaAsset = {
      id: `asset-freeze-${Date.now()}`,
      name: `Freeze @ ${formatTimecode(playheadSec, project.fps)}`,
      kind: 'image',
      url: dataUrl,
      durationSec: 3,
      width: canvas.width,
      height: canvas.height,
      thumbnailUrl: dataUrl,
    };
    addAssetAndPlace(freezeAsset, 'V1');
    setStatusMessage('Current frame ka 3s Freeze Frame clip add ho gaya!');
  };

  // Keyboard shortcuts (Space, S, Delete, ArrowLeft/Right, Ctrl+Z, Ctrl+D)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadSec((t) => Math.max(0, Number((t - 1 / project.fps).toFixed(3))));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadSec((t) => Math.min(totalDurationSec, Number((t + 1 / project.fps).toFixed(3))));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    project.fps,
    totalDurationSec,
    handleSplitAtPlayhead,
    handleDeleteSelected,
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
  ]);

  // Timeline Clip / Text Mouse Dragging (Move + Trim Handles)
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dxSec = (e.clientX - drag.startClientX) / pxPerSec;

      if (drag.targetType === 'clip') {
        setProject((prev) => ({
          ...prev,
          clips: prev.clips.map((c) => {
            if (c.id !== drag.id) return c;
            if (drag.mode === 'move') {
              let nextStart = Math.max(0, drag.origStartSec + dxSec);
              if (snapEnabled && Math.abs(nextStart - playheadSec) < 0.22) {
                nextStart = playheadSec;
              }
              return { ...c, startSec: Number(nextStart.toFixed(2)) };
            }
            if (drag.mode === 'trim_left') {
              const delta = Math.max(-drag.origTrimStartSec, Math.min(drag.origDurationSec - 0.3, dxSec));
              return {
                ...c,
                startSec: Number(Math.max(0, drag.origStartSec + delta).toFixed(2)),
                trimStartSec: Number(Math.max(0, drag.origTrimStartSec + delta * c.speed).toFixed(2)),
                durationSec: Number(Math.max(0.3, drag.origDurationSec - delta).toFixed(2)),
              };
            }
            const nextDur = Math.max(0.3, drag.origDurationSec + dxSec);
            return { ...c, durationSec: Number(nextDur.toFixed(2)) };
          }),
        }));
      } else {
        setProject((prev) => ({
          ...prev,
          textItems: prev.textItems.map((t) => {
            if (t.id !== drag.id) return t;
            if (drag.mode === 'move') {
              return { ...t, startSec: Number(Math.max(0, drag.origStartSec + dxSec).toFixed(2)) };
            }
            if (drag.mode === 'trim_left') {
              const delta = Math.min(drag.origDurationSec - 0.3, dxSec);
              return {
                ...t,
                startSec: Number(Math.max(0, drag.origStartSec + delta).toFixed(2)),
                durationSec: Number(Math.max(0.3, drag.origDurationSec - delta).toFixed(2)),
              };
            }
            return { ...t, durationSec: Number(Math.max(0.3, drag.origDurationSec + dxSec).toFixed(2)) };
          }),
        }));
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pxPerSec, snapEnabled, playheadSec]);

  // Update Selected Clip Helpers
  const updateSelectedClip = (patch: Partial<VideoTimelineClip>, recordUndo = false) => {
    if (!selectedClipId) return;
    commitProject(
      (prev) => ({
        ...prev,
        clips: prev.clips.map((c) => (c.id === selectedClipId ? { ...c, ...patch } : c)),
      }),
      recordUndo
    );
  };

  const updateSelectedText = (patch: Partial<VideoTextTrackItem>, recordUndo = false) => {
    if (!selectedTextId) return;
    commitProject(
      (prev) => ({
        ...prev,
        textItems: prev.textItems.map((t) => (t.id === selectedTextId ? { ...t, ...patch } : t)),
      }),
      recordUndo
    );
  };

  // Mic Live Voiceover Recorder onto Track A1
  const toggleMicVoiceover = async () => {
    if (isRecordingMic) {
      micRecorderRef.current?.stop();
      setIsRecordingMic(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micChunksRef.current = [];
      const recStartAt = playheadSec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) micChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(micChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const asset = await probeMediaUrl(url, `Mic Voice ${formatTimecode(recStartAt)}`, 'audio');
        setAssets((prev) => [asset, ...prev]);
        const clip = createTimelineClip(asset, 'A1', recStartAt);
        commitProject((prev) => ({ ...prev, clips: [...prev.clips, clip] }));
        setSelectedClipId(clip.id);
        setStatusMessage('Mic voiceover Audio Track A1 par add ho gaya!');
      };
      micRecorderRef.current = rec;
      rec.start();
      setIsRecordingMic(true);
      setStatusMessage('Mic Voiceover record ho raha hai... stop dabakar timeline par daalein.');
    } catch {
      setStatusMessage('Microphone permission nahi mili — browser permission check karein.');
    }
  };

  // AI Voiceover Generator (Online Gemini TTS)
  const handleGenerateAiVoiceover = async () => {
    const script = ttsScript.trim();
    if (!script || !canUseAi || isAiWorking) return;
    setIsAiWorking(true);
    setStatusMessage('AI Voiceover (Gemini TTS) record ho raha hai...');
    try {
      const res = await fetch('/api/video-editor/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script, voiceStyle: ttsVoiceStyle }),
      });
      if (res.ok) {
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (data.audioBase64) {
          const bin = atob(data.audioBase64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
          const url = URL.createObjectURL(blob);
          const asset = await probeMediaUrl(url, `AI Voiceover (${ttsVoiceStyle}).wav`, 'audio');
          addAssetAndPlace(asset, 'A1');
          setTtsScript('');
          setStatusMessage('AI Voiceover Track A1 par add ho gaya!');
          return;
        }
      }
      setStatusMessage('AI Voiceover abhi generate nahi ho paya.');
    } catch {
      setStatusMessage('AI Voiceover mein network issue aaya.');
    } finally {
      setIsAiWorking(false);
    }
  };

  // AI Edit Copilot (Online Gemini + Offline Smart Parser)
  const handleRunAiCopilot = async () => {
    const instr = aiCommand.trim();
    if (!instr || isAiWorking) return;
    setIsAiWorking(true);
    setStatusMessage('Edit Copilot aapke instruction par kaam kar raha hai...');

    try {
      if (canUseAi) {
        const res = await fetch('/api/video-editor/ai-assist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction: instr,
            playheadSec,
            projectSummary: {
              title: project.title,
              aspectRatio: project.aspectRatio,
              clipsCount: project.clips.length,
              totalDurationSec,
              selectedClipName: selectedClip?.name,
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            patch?: {
              summary?: string;
              aspectRatio?: VideoAspectRatio;
              colorPresetId?: VideoColorPresetId;
              effect?: VideoEffectType;
              transitionIn?: VideoTransitionType;
              motionPreset?: VideoMotionPreset;
              speed?: number;
              reverse?: boolean;
              chromaKeyEnabled?: boolean;
              brightness?: number;
              contrast?: number;
              saturation?: number;
              splitAtPlayhead?: boolean;
              textOverlays?: Array<{
                text: string;
                template: TextOverlayTemplate;
                startSec: number;
                durationSec: number;
                animation: TextOverlayAnimation;
              }>;
            };
          };
          const p = data.patch;
          if (p) {
            if (p.splitAtPlayhead) handleSplitAtPlayhead();
            commitProject((prev) => {
              const targetId = selectedClipId || prev.clips.find((c) => c.track === 'V1')?.id || prev.clips[0]?.id;
              const nextClips = prev.clips.map((c) => {
                if (c.id !== targetId) return c;
                const preset = p.colorPresetId
                  ? VIDEO_COLOR_PRESETS.find((x) => x.id === p.colorPresetId)
                  : undefined;
                return {
                  ...c,
                  speed: typeof p.speed === 'number' ? Math.max(0.25, Math.min(4, p.speed)) : c.speed,
                  reverse: typeof p.reverse === 'boolean' ? p.reverse : c.reverse,
                  effect: p.effect || c.effect,
                  transitionIn: p.transitionIn || c.transitionIn,
                  keyframe: p.motionPreset ? buildMotionPreset(p.motionPreset) : c.keyframe,
                  chromaKey:
                    typeof p.chromaKeyEnabled === 'boolean'
                      ? { ...c.chromaKey, enabled: p.chromaKeyEnabled }
                      : c.chromaKey,
                  color: {
                    ...c.color,
                    ...(preset ? { presetId: preset.id, ...preset.patch } : {}),
                    ...(typeof p.brightness === 'number' ? { brightness: p.brightness } : {}),
                    ...(typeof p.contrast === 'number' ? { contrast: p.contrast } : {}),
                    ...(typeof p.saturation === 'number' ? { saturation: p.saturation } : {}),
                  },
                };
              });
              const nextTexts = [...prev.textItems];
              if (Array.isArray(p.textOverlays)) {
                p.textOverlays.forEach((to) => {
                  const item = createTextItem(to.text, to.startSec ?? playheadSec, to.template || 'custom');
                  item.durationSec = Math.max(1, to.durationSec || 3.5);
                  item.animation = to.animation || 'pop_in';
                  nextTexts.push(item);
                });
              }
              return {
                ...prev,
                aspectRatio: p.aspectRatio || prev.aspectRatio,
                clips: nextClips,
                textItems: nextTexts,
              };
            });
            setStatusMessage(p.summary || 'AI edits timeline par apply ho gaye!');
            setAiCommand('');
            return;
          }
        }
      }

      const offlineRes = applyOfflineVideoCommand(project, instr, selectedClipId, playheadSec);
      commitProject(() => offlineRes.project);
      setStatusMessage(offlineRes.summary);
      setAiCommand('');
    } catch {
      const offlineRes = applyOfflineVideoCommand(project, instr, selectedClipId, playheadSec);
      commitProject(() => offlineRes.project);
      setStatusMessage(offlineRes.summary);
    } finally {
      setIsAiWorking(false);
    }
  };

  // Full Multi-Track Video + Audio WebM Export
  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || isExporting) return;
    if (project.clips.length === 0 && project.textItems.length === 0) {
      setStatusMessage('Export karne se pehle kam se kam 1 video, photo ya text clip add karein.');
      return;
    }

    setIsPlaying(false);
    cancelExportRef.current = false;
    setIsExporting(true);
    setExportProgress(0);
    setPlayheadSec(0);
    ensureAudioGraph();
    setStatusMessage('Full HD Video (.webm) render ho rahi hai — saare effects & audio mix ho rahe hain...');

    try {
      const videoStream = canvas.captureStream(project.fps);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (streamDestRef.current) {
        tracks.push(...streamDestRef.current.stream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_500_000 });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start(250);
      const exportStartPerf = performance.now();
      const targetDur = totalDurationSec;

      await new Promise<void>((resolve) => {
        const tickExport = (now: number) => {
          if (cancelExportRef.current) {
            resolve();
            return;
          }
          const t = (now - exportStartPerf) / 1000;
          if (t >= targetDur) {
            setPlayheadSec(targetDur);
            resolve();
            return;
          }
          setPlayheadSec(t);
          setExportProgress(Math.min(99, Math.round((t / targetDur) * 100)));
          requestAnimationFrame(tickExport);
        };
        requestAnimationFrame(tickExport);
      });

      recorder.stop();
      syncMediaToPlayhead(0, false);
      const blob = await donePromise;

      if (!cancelExportRef.current) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'smart-zone-edit'}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setExportProgress(100);
        setStatusMessage('Poori Edited Video (.webm) download ho gayi!');
      } else {
        setStatusMessage('Video export cancel kar diya gaya.');
      }
    } catch {
      setStatusMessage('Video export mein browser permission ya codec issue aaya.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-frame.png`;
    a.click();
    setStatusMessage('Current video frame PNG ke roop mein download ho gaya!');
  };

  const handleSaveProject = () => {
    const updated = [project, ...savedProjects.filter((p) => p.id !== project.id)].slice(0, 10);
    setSavedProjects(updated);
    try {
      localStorage.setItem(SAVED_VIDEO_PROJECTS_KEY, JSON.stringify(updated));
      setStatusMessage('Project layout & timeline edits locally save ho gaye!');
    } catch {
      setStatusMessage('Project save mein storage limit aayi.');
    }
  };

  // Interactive Canvas Monitor Drag to move selected Text/Sticker or V2 PiP Overlay
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!selectedText && !(selectedClip && selectedClip.track === 'V2')) return;
    isCanvasDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isCanvasDraggingRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const xPct = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    if (selectedText) {
      updateSelectedText({ xPct, yPct }, false);
    } else if (selectedClip && selectedClip.track === 'V2') {
      updateSelectedClip({ transform: { ...selectedClip.transform, xPct, yPct } }, false);
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isCanvasDraggingRef.current) {
      isCanvasDraggingRef.current = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const timelineWidthPx = Math.max(760, Math.ceil((totalDurationSec + 6) * pxPerSec));

  const renderTrackLane = (
    trackId: 'V2' | 'V1' | 'T1' | 'A1',
    label: string,
    hint: string
  ) => {
    const isMuted = project.tracksMuted[trackId];
    const isLocked = project.tracksLocked[trackId];
    const laneClips = trackId !== 'T1' ? project.clips.filter((c) => c.track === trackId) : [];
    const laneTexts = trackId === 'T1' ? project.textItems : [];

    return (
      <div key={trackId} className="flex border-b border-[#E5E8F0] dark:border-[#232A3E]">
        {/* Track Header */}
        <div className="flex w-36 shrink-0 items-center justify-between border-r border-[#E5E8F0] bg-[#F8FAFC] px-2.5 py-2 dark:border-[#232A3E] dark:bg-[#0F1320]">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-[#111827] dark:text-white">{label}</p>
            <p className="truncate text-[10px] text-[#64748B] dark:text-[#94A3B8]">{hint}</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              title={isMuted ? 'Unmute / Show Track' : 'Mute / Hide Track'}
              onClick={() =>
                commitProject((p) => ({
                  ...p,
                  tracksMuted: { ...p.tracksMuted, [trackId]: !isMuted },
                }))
              }
              className={`rounded p-1 transition-colors ${
                isMuted
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              {trackId === 'A1' ? (
                isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />
              ) : isMuted ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              title={isLocked ? 'Unlock Track' : 'Lock Track'}
              onClick={() =>
                commitProject((p) => ({
                  ...p,
                  tracksLocked: { ...p.tracksLocked, [trackId]: !isLocked },
                }))
              }
              className={`rounded p-1 transition-colors ${
                isLocked
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
              }`}
            >
              {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Track Timeline Canvas */}
        <div
          className={`relative h-14 flex-1 ${isMuted ? 'opacity-45' : ''}`}
          style={{ width: timelineWidthPx }}
        >
          {laneClips.map((clip) => {
            const selected = clip.id === selectedClipId;
            const asset = assetsMap[clip.assetId];
            const leftPx = clip.startSec * pxPerSec;
            const widthPx = Math.max(28, clip.durationSec * pxPerSec);
            const peaks = asset?.waveformPeaks || [];

            return (
              <div
                key={clip.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSelectedClipId(clip.id);
                  setSelectedTextId(null);
                  if (isLocked) return;
                  dragRef.current = {
                    mode: 'move',
                    targetType: 'clip',
                    id: clip.id,
                    startClientX: e.clientX,
                    origStartSec: clip.startSec,
                    origDurationSec: clip.durationSec,
                    origTrimStartSec: clip.trimStartSec,
                  };
                }}
                style={{ left: leftPx, width: widthPx }}
                className={`group absolute top-1.5 bottom-1.5 flex cursor-grab select-none items-center overflow-hidden rounded-lg border transition-colors ${
                  selected
                    ? 'border-amber-400 ring-2 ring-amber-400/50'
                    : 'border-[#CBD5E1] dark:border-[#334155]'
                } ${
                  trackId === 'A1'
                    ? 'bg-emerald-700/90 text-white dark:bg-emerald-900/90'
                    : trackId === 'V2'
                      ? 'bg-indigo-600/90 text-white dark:bg-indigo-800/90'
                      : 'bg-slate-800 text-white dark:bg-[#1E293B]'
                }`}
              >
                {/* Left Trim Handle */}
                {!isLocked && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedClipId(clip.id);
                      dragRef.current = {
                        mode: 'trim_left',
                        targetType: 'clip',
                        id: clip.id,
                        startClientX: e.clientX,
                        origStartSec: clip.startSec,
                        origDurationSec: clip.durationSec,
                        origTrimStartSec: clip.trimStartSec,
                      };
                    }}
                    title="Left Trim"
                    className="z-10 h-full w-2 shrink-0 cursor-ew-resize bg-white/25 hover:bg-amber-400"
                  />
                )}

                {/* Thumbnail or Waveform Preview */}
                {asset?.thumbnailUrl && trackId !== 'A1' && widthPx > 54 && (
                  <img
                    src={asset.thumbnailUrl}
                    alt={clip.name}
                    className="h-full w-11 shrink-0 object-cover opacity-85"
                    draggable={false}
                  />
                )}

                {trackId === 'A1' && peaks.length > 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-2 opacity-40">
                    {peaks.map((pk, idx) => (
                      <div
                        key={idx}
                        className="flex-1 rounded-full bg-emerald-200"
                        style={{ height: `${Math.max(14, Math.round(pk * 86))}%` }}
                      />
                    ))}
                  </div>
                )}

                <div className="relative z-[1] min-w-0 flex-1 px-2">
                  <p className="truncate text-[11px] font-medium leading-tight">
                    {clip.name}
                    {clip.speed !== 1 ? ` · ${clip.speed}x` : ''}
                    {clip.reverse ? ' · REV' : ''}
                    {clip.chromaKey.enabled ? ' · KEY' : ''}
                  </p>
                  <p className="font-mono text-[9px] text-white/75 tabular-nums">
                    {clip.durationSec.toFixed(1)}s{clip.transitionIn !== 'none' ? ` · ${clip.transitionIn}` : ''}
                  </p>
                </div>

                {/* Right Trim Handle */}
                {!isLocked && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedClipId(clip.id);
                      dragRef.current = {
                        mode: 'trim_right',
                        targetType: 'clip',
                        id: clip.id,
                        startClientX: e.clientX,
                        origStartSec: clip.startSec,
                        origDurationSec: clip.durationSec,
                        origTrimStartSec: clip.trimStartSec,
                      };
                    }}
                    title="Right Trim"
                    className="z-10 h-full w-2 shrink-0 cursor-ew-resize bg-white/25 hover:bg-amber-400"
                  />
                )}
              </div>
            );
          })}

          {laneTexts.map((txt) => {
            const selected = txt.id === selectedTextId;
            const leftPx = txt.startSec * pxPerSec;
            const widthPx = Math.max(26, txt.durationSec * pxPerSec);
            return (
              <div
                key={txt.id}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSelectedTextId(txt.id);
                  setSelectedClipId(null);
                  if (isLocked) return;
                  dragRef.current = {
                    mode: 'move',
                    targetType: 'text',
                    id: txt.id,
                    startClientX: e.clientX,
                    origStartSec: txt.startSec,
                    origDurationSec: txt.durationSec,
                    origTrimStartSec: 0,
                  };
                }}
                style={{ left: leftPx, width: widthPx }}
                className={`absolute top-2 bottom-2 flex cursor-grab select-none items-center overflow-hidden rounded-lg border bg-amber-600/90 text-white ${
                  selected ? 'border-white ring-2 ring-amber-300' : 'border-amber-400/50'
                }`}
              >
                {!isLocked && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedTextId(txt.id);
                      dragRef.current = {
                        mode: 'trim_left',
                        targetType: 'text',
                        id: txt.id,
                        startClientX: e.clientX,
                        origStartSec: txt.startSec,
                        origDurationSec: txt.durationSec,
                        origTrimStartSec: 0,
                      };
                    }}
                    className="h-full w-2 shrink-0 cursor-ew-resize bg-white/30 hover:bg-white"
                  />
                )}
                <span className="min-w-0 flex-1 truncate px-2 text-[11px] font-medium">
                  {txt.stickerEmoji ? `${txt.stickerEmoji} ` : ''}
                  {txt.text}
                </span>
                {!isLocked && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setSelectedTextId(txt.id);
                      dragRef.current = {
                        mode: 'trim_right',
                        targetType: 'text',
                        id: txt.id,
                        startClientX: e.clientX,
                        origStartSec: txt.startSec,
                        origDurationSec: txt.durationSec,
                        origTrimStartSec: 0,
                      };
                    }}
                    className="h-full w-2 shrink-0 cursor-ew-resize bg-white/30 hover:bg-white"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void handleFilesImport(e.dataTransfer.files);
      }}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-3 py-3 sm:px-5"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,image/*,audio/*"
        className="hidden"
        onChange={(e) => {
          void handleFilesImport(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Pro Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E8F0] bg-white px-4 py-2.5 dark:border-[#232A3E] dark:bg-[#131724]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-[#4338CA] dark:text-[#818CF8]" />
            <input
              type="text"
              value={project.title}
              onChange={(e) => commitProject((p) => ({ ...p, title: e.target.value }), false)}
              aria-label="Project title"
              className="w-44 rounded-lg border border-transparent bg-transparent px-1.5 py-1 font-display text-base font-semibold text-[#111827] focus:border-[#4338CA] focus:bg-[#F6F7FB] focus:outline-none dark:text-white dark:focus:bg-[#0B0E17]"
            />
          </div>

          <div className="hidden items-center gap-2 text-xs text-[#64748B] sm:flex dark:text-[#94A3B8]">
            <span>{project.clips.length} Clips</span>
            <span aria-hidden="true">·</span>
            <span>{project.textItems.length} Titles</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{totalDurationSec.toFixed(1)}s</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={project.aspectRatio}
            onChange={(e) =>
              commitProject((p) => ({ ...p, aspectRatio: e.target.value as VideoAspectRatio }))
            }
            aria-label="Aspect ratio"
            className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            {VIDEO_ASPECT_RATIOS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          <select
            value={project.fps}
            onChange={(e) =>
              commitProject((p) => ({ ...p, fps: Number(e.target.value) as 24 | 30 | 60 }))
            }
            aria-label="Frame rate"
            className="min-h-[36px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs font-mono font-medium text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <option value={24}>24 fps</option>
            <option value={30}>30 fps</option>
            <option value={60}>60 fps</option>
          </select>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] disabled:opacity-40 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] disabled:opacity-40 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Bookmark className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSnapshot}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Frame PNG</span>
          </button>

          {isExporting ? (
            <button
              type="button"
              onClick={() => {
                cancelExportRef.current = true;
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Rendering {exportProgress}% (Cancel)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleExportVideo()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#3730A3] whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Video</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 3-Column Studio Workstation */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* LEFT PANE: Media Bin, Text/SRT, Audio/Mic, AI Copilot */}
        <div className="flex flex-col rounded-xl border border-[#E5E8F0] bg-white dark:border-[#232A3E] dark:bg-[#131724] lg:col-span-3">
          <div className="grid grid-cols-4 gap-1 border-b border-[#E5E8F0] p-1.5 dark:border-[#232A3E]">
            {(
              [
                { id: 'media', label: 'Media', icon: Layers },
                { id: 'text', label: 'Text', icon: Type },
                { id: 'audio', label: 'Audio', icon: Music2 },
                { id: 'ai', label: 'AI Cut', icon: Wand2 },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    leftTab === t.id
                      ? 'bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                      : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="max-h-[430px] flex-1 space-y-3 overflow-y-auto p-3">
            {leftTab === 'media' && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
                >
                  <Upload className="h-4 w-4" />
                  <span>Import Video / Photo / Audio</span>
                </button>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Quick Built-In Generators (Offline Ready)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void generateDemoMotionVideoAsset('sunset_city').then((a) => {
                          addAssetAndPlace(a, 'V1');
                          setStatusMessage('Demo Motion Video V1 par add ho gaya!');
                        })
                      }
                      className="min-h-[34px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      + Sunset Video
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void generateDemoMotionVideoAsset('neon_cyber').then((a) => {
                          addAssetAndPlace(a, 'V1');
                          setStatusMessage('Cyber Motion Video V1 par add ho gaya!');
                        })
                      }
                      className="min-h-[34px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      + Cyber Video
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const card = createColorCardAsset('Intro Slate', '#1E1B4B', '#4338CA', 4);
                        addAssetAndPlace(card, 'V1');
                      }}
                      className="min-h-[34px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      + Title Card
                    </button>
                    <button
                      type="button"
                      onClick={handleFreezeFrame}
                      className="min-h-[34px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      + Freeze Frame
                    </button>
                  </div>
                </div>

                {/* Imported Project Media Bin */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Media Bin ({assets.length})
                  </p>
                  {assets.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#CBD2E1] p-3 text-center text-[11px] text-[#64748B] dark:border-[#2B344D] dark:text-[#94A3B8]">
                      File drag-drop karein ya upar se chunein.
                    </p>
                  ) : (
                    assets.map((asset) => (
                      <div
                        key={asset.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E8F0] bg-[#F8FAFC] p-2 dark:border-[#232A3E] dark:bg-[#0B0E17]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {asset.thumbnailUrl ? (
                            <img
                              src={asset.thumbnailUrl}
                              alt={asset.name}
                              className="h-9 w-12 shrink-0 rounded object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded bg-[#EEF2FF] text-[#4338CA] dark:bg-[#1E2440] dark:text-[#A5B4FC]">
                              {asset.kind === 'audio' ? <AudioLines className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#111827] dark:text-white">
                              {asset.name}
                            </p>
                            <p className="font-mono text-[10px] text-[#64748B] tabular-nums">
                              {asset.kind.toUpperCase()} · {asset.durationSec.toFixed(1)}s
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          {asset.kind !== 'audio' && (
                            <>
                              <button
                                type="button"
                                title="Add to Main Track V1"
                                onClick={() => addAssetAndPlace(asset, 'V1')}
                                className="rounded bg-[#4338CA] px-1.5 py-1 text-[10px] font-semibold text-white dark:bg-[#6366F1]"
                              >
                                +V1
                              </button>
                              <button
                                type="button"
                                title="Add as Overlay / PiP on V2"
                                onClick={() => addAssetAndPlace(asset, 'V2')}
                                className="rounded border border-[#4338CA]/40 px-1.5 py-1 text-[10px] font-semibold text-[#4338CA] dark:text-[#A5B4FC]"
                              >
                                +PiP
                              </button>
                            </>
                          )}
                          {asset.kind === 'audio' && (
                            <button
                              type="button"
                              onClick={() => addAssetAndPlace(asset, 'A1')}
                              className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white"
                            >
                              +A1
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {savedProjects.length > 0 && (
                  <div className="space-y-1 border-t border-[#E5E8F0] pt-2 dark:border-[#232A3E]">
                    <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                      Saved Drafts ({savedProjects.length})
                    </p>
                    {savedProjects.map((sp) => (
                      <div key={sp.id} className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => setProject(sp)}
                          className="truncate text-left font-medium text-[#4338CA] hover:underline dark:text-[#A5B4FC]"
                        >
                          {sp.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = savedProjects.filter((x) => x.id !== sp.id);
                            setSavedProjects(next);
                            localStorage.setItem(SAVED_VIDEO_PROJECTS_KEY, JSON.stringify(next));
                          }}
                          className="text-rose-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {leftTab === 'text' && (
              <>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Text &amp; Title Templates (T1 Track)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TEXT_TEMPLATE_OPTIONS.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          const label =
                            tpl.id === 'news_ticker'
                              ? 'BREAKING: Smart Zone Live Update'
                              : tpl.id === 'subscribe_badge'
                                ? 'SUBSCRIBE & LIKE'
                                : tpl.id === 'lower_third'
                                  ? 'Hassaan Studio · Director'
                                  : tpl.id === 'subtitle'
                                    ? 'Yahan subtitle likhein'
                                    : 'Naya Title';
                          const item = createTextItem(label, playheadSec, tpl.id);
                          commitProject((p) => ({ ...p, textItems: [...p.textItems, item] }));
                          setSelectedTextId(item.id);
                          setSelectedClipId(null);
                        }}
                        className="min-h-[34px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Stickers &amp; Badges
                  </p>
                  <div className="grid grid-cols-6 gap-1">
                    {STICKER_PACK.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          const item = createTextItem(emoji, playheadSec, 'sticker', emoji);
                          commitProject((p) => ({ ...p, textItems: [...p.textItems, item] }));
                          setSelectedTextId(item.id);
                          setSelectedClipId(null);
                        }}
                        className="flex h-9 items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-lg hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17]"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-[#E5E8F0] pt-2 dark:border-[#232A3E]">
                  <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Auto Captions / .SRT Subtitle Importer
                  </p>
                  <textarea
                    rows={3}
                    value={subtitleBulkInput}
                    onChange={(e) => setSubtitleBulkInput(e.target.value)}
                    placeholder="Lines ya .SRT paste karein — har sentence automatic timed subtitle ban jayega..."
                    className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] p-2 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const items = parseSubtitlesToTextItems(subtitleBulkInput, playheadSec);
                      if (items.length > 0) {
                        commitProject((p) => ({ ...p, textItems: [...p.textItems, ...items] }));
                        setSubtitleBulkInput('');
                        setStatusMessage(`${items.length} timed subtitles T1 track par add ho gayin!`);
                      }
                    }}
                    className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#4338CA] text-xs font-medium text-white dark:bg-[#6366F1]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Timed Subtitles</span>
                  </button>
                </div>
              </>
            )}

            {leftTab === 'audio' && (
              <>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Live Mic Voiceover Recorder (Track A1)
                  </p>
                  <button
                    type="button"
                    onClick={() => void toggleMicVoiceover()}
                    className={`flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-white transition-colors ${
                      isRecordingMic ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {isRecordingMic ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    <span>{isRecordingMic ? 'Stop & Add to Track A1' : 'Record Live Voiceover'}</span>
                  </button>
                </div>

                <div className="space-y-1.5 border-t border-[#E5E8F0] pt-2 dark:border-[#232A3E]">
                  <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    Built-In Offline Music &amp; SFX
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'cinema_bgm', label: 'Cinema BGM' },
                        { id: 'lofi_chill', label: 'Lo-Fi Beat' },
                        { id: 'whoosh', label: 'Whoosh SFX' },
                        { id: 'boom', label: 'Impact Boom' },
                        { id: 'pop', label: 'Pop Ding' },
                      ] as const
                    ).map((sfx) => (
                      <button
                        key={sfx.id}
                        type="button"
                        onClick={() => {
                          const a = generateBuiltinAudioAsset(sfx.id);
                          addAssetAndPlace(a, 'A1');
                          setStatusMessage(`${sfx.label} Track A1 par add ho gaya!`);
                        }}
                        className="min-h-[34px] rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-left text-[11px] font-medium text-[#111827] hover:border-emerald-500 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        + {sfx.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#E5E8F0] pt-2 dark:border-[#232A3E]">
                  <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    AI Script → Voiceover (Online TTS)
                  </p>
                  <textarea
                    rows={3}
                    value={ttsScript}
                    onChange={(e) => setTtsScript(e.target.value)}
                    placeholder="Video ke liye voiceover script likhein..."
                    className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] p-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  />
                  <div className="flex gap-1.5">
                    <select
                      value={ttsVoiceStyle}
                      onChange={(e) => setTtsVoiceStyle(e.target.value as 'male' | 'female' | 'dramatic' | 'calm')}
                      className="min-h-[34px] flex-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    >
                      <option value="male">Male Narrator</option>
                      <option value="female">Female Voice</option>
                      <option value="dramatic">Dramatic Trailer</option>
                      <option value="calm">Calm Story</option>
                    </select>
                    <button
                      type="button"
                      disabled={!canUseAi || isAiWorking || !ttsScript.trim()}
                      onClick={() => void handleGenerateAiVoiceover()}
                      className="min-h-[34px] rounded-lg bg-[#4338CA] px-3 text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#6366F1]"
                    >
                      Generate
                    </button>
                  </div>
                </div>
              </>
            )}

            {leftTab === 'ai' && (
              <div className="space-y-3">
                <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  Bolo ya likho video kaise edit karni hai (Color, Slow-Mo, Reverse, Effects, Green Screen, Titles, Reels 9:16):
                </p>
                <textarea
                  rows={4}
                  value={aiCommand}
                  onChange={(e) => setAiCommand(e.target.value)}
                  placeholder='Jaise: "Is clip ko Teal & Orange cinematic slow motion banao aur upar Safar 2026 title lagao"'
                  className="w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] p-2.5 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
                <button
                  type="button"
                  disabled={isAiWorking || !aiCommand.trim()}
                  onClick={() => void handleRunAiCopilot()}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] text-xs font-semibold text-white disabled:opacity-50 dark:bg-[#6366F1]"
                >
                  {isAiWorking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                  <span>{canUseAi ? 'Apply AI Smart Edit' : 'Apply Offline Smart Edit'}</span>
                </button>
                <div className="space-y-1 pt-1">
                  <p className="text-[11px] font-semibold text-[#525B6D] dark:text-[#94A3B8]">
                    1-Click Quick Styles
                  </p>
                  {[
                    'Teal & Orange cinematic bars + slow motion 0.5x',
                    'Reels 9:16 + Glitch RGB + Beat Zoom',
                    'Vintage 90s VHS + Smooth Zoom In',
                  ].map((presetCmd) => (
                    <button
                      key={presetCmd}
                      type="button"
                      onClick={() => setAiCommand(presetCmd)}
                      className="block w-full truncate rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-left text-[11px] text-[#334155] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                    >
                      {presetCmd}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CENTER STAGE: Interactive Video Monitor + Scopes + Transport */}
        <div className="flex flex-col rounded-xl border border-[#E5E8F0] bg-[#0B0E17] dark:border-[#232A3E] lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-xs text-slate-300">
            <span className="font-mono tabular-nums text-white">
              {formatTimecode(playheadSec, project.fps)} / {formatTimecode(totalDurationSec, project.fps)}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowGuides((g) => !g)}
                className={`inline-flex min-h-[28px] items-center gap-1 rounded px-2 text-[11px] ${
                  showGuides ? 'bg-amber-500/25 text-amber-300' : 'bg-white/10 text-slate-300'
                }`}
              >
                <Grid className="h-3 w-3" />
                <span>Guides</span>
              </button>
              <button
                type="button"
                onClick={() => setCompareOriginal((c) => !c)}
                className={`inline-flex min-h-[28px] items-center gap-1 rounded px-2 text-[11px] ${
                  compareOriginal ? 'bg-indigo-500/35 text-indigo-200' : 'bg-white/10 text-slate-300'
                }`}
              >
                <SplitSquareHorizontal className="h-3 w-3" />
                <span>{compareOriginal ? 'Original' : 'Compare'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHistogram((h) => !h)}
                className={`inline-flex min-h-[28px] items-center gap-1 rounded px-2 text-[11px] ${
                  showHistogram ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10 text-slate-300'
                }`}
              >
                <span>RGB Scope</span>
              </button>
            </div>
          </div>

          {/* Monitor Canvas */}
          <div className="relative flex min-h-[290px] flex-1 items-center justify-center bg-black p-2">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              className={`max-h-[42vh] max-w-full rounded object-contain ${
                selectedText || selectedClip?.track === 'V2' ? 'cursor-move' : 'cursor-default'
              }`}
            />

            {/* Real-Time RGB Histogram & VU Meter Overlay */}
            {showHistogram && histogram.r.length > 0 && (
              <div className="pointer-events-none absolute right-3 bottom-3 flex items-end gap-2 rounded-lg border border-white/10 bg-black/75 p-2 backdrop-blur-xs">
                <div className="flex h-8 w-24 items-end gap-[1px]">
                  {histogram.r.map((_, idx) => (
                    <div key={idx} className="relative h-full flex-1">
                      <div
                        className="absolute right-0 bottom-0 left-0 bg-rose-500/70"
                        style={{ height: `${Math.round((histogram.r[idx] || 0) * 100)}%` }}
                      />
                      <div
                        className="absolute right-0 bottom-0 left-0 bg-emerald-400/60"
                        style={{ height: `${Math.round((histogram.g[idx] || 0) * 100)}%` }}
                      />
                      <div
                        className="absolute right-0 bottom-0 left-0 bg-sky-400/60"
                        style={{ height: `${Math.round((histogram.b[idx] || 0) * 100)}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex h-8 w-2 flex-col justify-end overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`w-full transition-all ${vuLevel > 85 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                    style={{ height: `${vuLevel}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#111827] px-3 py-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Jump to Start"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadSec(0);
                }}
                className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="-1 Frame (Left Arrow)"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadSec((t) => Math.max(0, Number((t - 1 / project.fps).toFixed(3))));
                }}
                className="rounded-lg bg-white/10 px-2 py-1.5 font-mono text-[11px] text-white hover:bg-white/20"
              >
                -1F
              </button>
              <button
                type="button"
                onClick={() => {
                  ensureAudioGraph();
                  if (!isPlaying && playheadSec >= totalDurationSec - 0.05) {
                    setPlayheadSec(0);
                  }
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3.5 text-xs font-semibold text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                title="+1 Frame (Right Arrow)"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadSec((t) => Math.min(totalDurationSec, Number((t + 1 / project.fps).toFixed(3))));
                }}
                className="rounded-lg bg-white/10 px-2 py-1.5 font-mono text-[11px] text-white hover:bg-white/20"
              >
                +1F
              </button>
              <button
                type="button"
                title="Jump to End"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadSec(totalDurationSec);
                }}
                className="rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Set Loop In Point"
                onClick={() =>
                  commitProject((p) => ({ ...p, loopInSec: Number(playheadSec.toFixed(2)) }), false)
                }
                className={`rounded px-2 py-1 font-mono text-[11px] ${
                  project.loopInSec !== null ? 'bg-amber-500/25 text-amber-300' : 'bg-white/10 text-slate-300'
                }`}
              >
                IN
              </button>
              <button
                type="button"
                title="Set Loop Out Point"
                onClick={() =>
                  commitProject((p) => ({ ...p, loopOutSec: Number(playheadSec.toFixed(2)) }), false)
                }
                className={`rounded px-2 py-1 font-mono text-[11px] ${
                  project.loopOutSec !== null ? 'bg-amber-500/25 text-amber-300' : 'bg-white/10 text-slate-300'
                }`}
              >
                OUT
              </button>
              {(project.loopInSec !== null || project.loopOutSec !== null) && (
                <button
                  type="button"
                  title="Clear Loop"
                  onClick={() =>
                    commitProject((p) => ({ ...p, loopInSec: null, loopOutSec: null }), false)
                  }
                  className="rounded bg-white/10 px-1.5 py-1 text-[10px] text-rose-300"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Contextual Clip / Text / Color / Audio Inspector */}
        <div className="flex flex-col rounded-xl border border-[#E5E8F0] bg-white dark:border-[#232A3E] dark:bg-[#131724] lg:col-span-4">
          {selectedText ? (
            <div className="max-h-[470px] space-y-3 overflow-y-auto p-3.5">
              <div className="flex items-center justify-between border-b border-[#E5E8F0] pb-2 dark:border-[#232A3E]">
                <span className="text-xs font-semibold text-[#111827] dark:text-white">
                  Text &amp; Title Inspector
                </span>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Delete
                </button>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                  Text Content
                </label>
                <input
                  type="text"
                  value={selectedText.text}
                  onChange={(e) => updateSelectedText({ text: e.target.value })}
                  className="min-h-[36px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Font</label>
                  <select
                    value={selectedText.fontFamily}
                    onChange={(e) => updateSelectedText({ fontFamily: e.target.value })}
                    className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    {FONT_FAMILY_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Animation</label>
                  <select
                    value={selectedText.animation}
                    onChange={(e) => updateSelectedText({ animation: e.target.value as TextOverlayAnimation })}
                    className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    {TEXT_ANIMATION_OPTIONS.map((a) => (
                      <option key={a.id} value={a.id}>{a.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Color</label>
                  <input
                    type="color"
                    value={selectedText.color}
                    onChange={(e) => updateSelectedText({ color: e.target.value })}
                    className="h-8 w-full cursor-pointer rounded border border-[#E5E8F0] dark:border-[#232A3E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Box BG</label>
                  <input
                    type="color"
                    value={selectedText.bgColor}
                    onChange={(e) => updateSelectedText({ bgColor: e.target.value })}
                    className="h-8 w-full cursor-pointer rounded border border-[#E5E8F0] dark:border-[#232A3E]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Stroke</label>
                  <input
                    type="color"
                    value={selectedText.strokeColor}
                    onChange={(e) => updateSelectedText({ strokeColor: e.target.value })}
                    className="h-8 w-full cursor-pointer rounded border border-[#E5E8F0] dark:border-[#232A3E]"
                  />
                </div>
              </div>

              {[
                { label: 'Font Size', val: selectedText.fontSize, min: 16, max: 140, key: 'fontSize' as const },
                { label: 'Box Opacity %', val: selectedText.bgOpacity, min: 0, max: 100, key: 'bgOpacity' as const },
                { label: 'Stroke Width', val: selectedText.strokeWidth, min: 0, max: 12, key: 'strokeWidth' as const },
                { label: 'X Position %', val: selectedText.xPct, min: 5, max: 95, key: 'xPct' as const },
                { label: 'Y Position %', val: selectedText.yPct, min: 5, max: 95, key: 'yPct' as const },
                { label: 'Rotation °', val: selectedText.rotationDeg, min: -180, max: 180, key: 'rotationDeg' as const },
              ].map((s) => (
                <div key={s.key}>
                  <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                    <span>{s.label}</span>
                    <span className="font-mono tabular-nums">{s.val}</span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={s.val}
                    onChange={(e) => updateSelectedText({ [s.key]: Number(e.target.value) })}
                    className="h-1.5 w-full accent-[#4338CA] dark:accent-[#6366F1]"
                  />
                </div>
              ))}
            </div>
          ) : selectedClip ? (
            <>
              {/* Clip Inspector Tabs */}
              <div className="grid grid-cols-6 gap-1 border-b border-[#E5E8F0] p-1.5 dark:border-[#232A3E]">
                {(
                  [
                    { id: 'basic', label: 'Speed', icon: SlidersHorizontal },
                    { id: 'transform', label: 'Crop', icon: Crop },
                    { id: 'color', label: 'Color', icon: Palette },
                    { id: 'effects', label: 'FX', icon: Sparkles },
                    { id: 'keyframe', label: 'Motion', icon: Layers },
                    { id: 'audio', label: 'Audio', icon: Volume2 },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorTab(tab.id)}
                      className={`flex min-h-[32px] flex-col items-center justify-center rounded-lg px-1 py-1 text-[10px] font-medium transition-colors ${
                        inspectorTab === tab.id
                          ? 'bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                          : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="max-h-[420px] space-y-3 overflow-y-auto p-3.5">
                {inspectorTab === 'basic' && (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-[#111827] dark:text-white">
                        {selectedClip.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        Track {selectedClip.track}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        <span>Playback Speed</span>
                        <span className="font-mono tabular-nums">{selectedClip.speed}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.25}
                        max={4}
                        step={0.05}
                        value={selectedClip.speed}
                        onChange={(e) => updateSelectedClip({ speed: Number(e.target.value) })}
                        className="h-1.5 w-full accent-[#4338CA]"
                      />
                      <div className="mt-1.5 flex gap-1">
                        {[0.25, 0.5, 1, 1.5, 2, 3].map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => updateSelectedClip({ speed: spd })}
                            className={`flex-1 rounded border py-1 font-mono text-[10px] ${
                              selectedClip.speed === spd
                                ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                                : 'border-[#E5E8F0] dark:border-[#232A3E] dark:text-[#CBD5E1]'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateSelectedClip({ reverse: !selectedClip.reverse })}
                        className={`flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border text-xs font-medium ${
                          selectedClip.reverse
                            ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                            : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white'
                        }`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reverse</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSelectedClip({ freezeFrame: !selectedClip.freezeFrame })}
                        className={`flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border text-xs font-medium ${
                          selectedClip.freezeFrame
                            ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                            : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white'
                        }`}
                      >
                        <Snowflake className="h-3.5 w-3.5" />
                        <span>Freeze Hold</span>
                      </button>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                        Transition In
                      </label>
                      <select
                        value={selectedClip.transitionIn}
                        onChange={(e) =>
                          updateSelectedClip({ transitionIn: e.target.value as VideoTransitionType })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {VIDEO_TRANSITION_OPTIONS.map((tr) => (
                          <option key={tr.id} value={tr.id}>{tr.label}</option>
                        ))}
                      </select>
                      {selectedClip.transitionIn !== 'none' && (
                        <div className="mt-2">
                          <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                            <span>Transition Duration</span>
                            <span className="font-mono tabular-nums">{selectedClip.transitionDurationSec}s</span>
                          </div>
                          <input
                            type="range"
                            min={0.2}
                            max={2.5}
                            step={0.1}
                            value={selectedClip.transitionDurationSec}
                            onChange={(e) =>
                              updateSelectedClip({ transitionDurationSec: Number(e.target.value) })
                            }
                            className="h-1.5 w-full accent-[#4338CA]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          Duration (sec)
                        </label>
                        <input
                          type="number"
                          min={0.3}
                          max={300}
                          step={0.1}
                          value={selectedClip.durationSec}
                          onChange={(e) =>
                            updateSelectedClip({ durationSec: Math.max(0.3, Number(e.target.value) || 1) })
                          }
                          className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 font-mono text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          Trim Start (sec)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedClip.sourceDurationSec}
                          step={0.1}
                          value={selectedClip.trimStartSec}
                          onChange={(e) =>
                            updateSelectedClip({ trimStartSec: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 font-mono text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                      </div>
                    </div>
                  </>
                )}

                {inspectorTab === 'transform' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Fit Mode</label>
                        <select
                          value={selectedClip.transform.fitMode}
                          onChange={(e) =>
                            updateSelectedClip({
                              transform: { ...selectedClip.transform, fitMode: e.target.value as VideoFitMode },
                            })
                          }
                          className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        >
                          <option value="contain">Contain</option>
                          <option value="cover">Cover Fill</option>
                          <option value="blur_fill">Reels Blur Fill</option>
                          <option value="fill">Stretch Fill</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Blend Mode</label>
                        <select
                          value={selectedClip.transform.blendMode}
                          onChange={(e) =>
                            updateSelectedClip({
                              transform: { ...selectedClip.transform, blendMode: e.target.value as VideoBlendMode },
                            })
                          }
                          className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        >
                          {VIDEO_BLEND_OPTIONS.map((b) => (
                            <option key={b.id} value={b.id}>{b.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedClip({
                            transform: { ...selectedClip.transform, flipH: !selectedClip.transform.flipH },
                          })
                        }
                        className="flex-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] py-1.5 text-xs font-medium dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        Flip H {selectedClip.transform.flipH ? 'ON' : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedClip({
                            transform: { ...selectedClip.transform, flipV: !selectedClip.transform.flipV },
                          })
                        }
                        className="flex-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] py-1.5 text-xs font-medium dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        Flip V {selectedClip.transform.flipV ? 'ON' : ''}
                      </button>
                    </div>

                    {(
                      [
                        { label: 'Scale %', key: 'scale', min: 10, max: 300 },
                        { label: 'Pos X %', key: 'xPct', min: 0, max: 100 },
                        { label: 'Pos Y %', key: 'yPct', min: 0, max: 100 },
                        { label: 'Rotation °', key: 'rotationDeg', min: -180, max: 180 },
                        { label: 'Opacity %', key: 'opacity', min: 0, max: 100 },
                        { label: 'Corner Radius', key: 'cornerRadius', min: 0, max: 60 },
                        { label: 'Crop Top %', key: 'cropTop', min: 0, max: 45 },
                        { label: 'Crop Bottom %', key: 'cropBottom', min: 0, max: 45 },
                        { label: 'Crop Left %', key: 'cropLeft', min: 0, max: 45 },
                        { label: 'Crop Right %', key: 'cropRight', min: 0, max: 45 },
                      ] as const
                    ).map((ctrl) => (
                      <div key={ctrl.key}>
                        <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          <span>{ctrl.label}</span>
                          <span className="font-mono tabular-nums">{selectedClip.transform[ctrl.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={selectedClip.transform[ctrl.key]}
                          onChange={(e) =>
                            updateSelectedClip({
                              transform: { ...selectedClip.transform, [ctrl.key]: Number(e.target.value) },
                            })
                          }
                          className="h-1.5 w-full accent-[#4338CA]"
                        />
                      </div>
                    ))}
                  </>
                )}

                {inspectorTab === 'color' && (
                  <>
                    <div className="grid grid-cols-3 gap-1.5">
                      {VIDEO_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateSelectedClip({
                              color: { ...selectedClip.color, presetId: preset.id, ...preset.patch },
                            })
                          }
                          className={`rounded-lg border px-2 py-1.5 text-[10px] font-medium transition-colors ${
                            selectedClip.color.presetId === preset.id
                              ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                              : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {(
                      [
                        { label: 'Brightness', key: 'brightness', min: 40, max: 180 },
                        { label: 'Contrast', key: 'contrast', min: 40, max: 180 },
                        { label: 'Saturation', key: 'saturation', min: 0, max: 200 },
                        { label: 'Warmth (Temp)', key: 'warmth', min: -50, max: 50 },
                        { label: 'Tint (Hue)', key: 'tint', min: -90, max: 90 },
                        { label: 'Sharpen', key: 'sharpen', min: 0, max: 60 },
                        { label: 'Vignette', key: 'vignette', min: 0, max: 85 },
                        { label: 'Blur', key: 'blur', min: 0, max: 12 },
                      ] as const
                    ).map((ctrl) => (
                      <div key={ctrl.key}>
                        <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          <span>{ctrl.label}</span>
                          <span className="font-mono tabular-nums">{selectedClip.color[ctrl.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          value={selectedClip.color[ctrl.key]}
                          onChange={(e) =>
                            updateSelectedClip({
                              color: { ...selectedClip.color, presetId: 'original', [ctrl.key]: Number(e.target.value) },
                            })
                          }
                          className="h-1.5 w-full accent-[#4338CA]"
                        />
                      </div>
                    ))}
                  </>
                )}

                {inspectorTab === 'effects' && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                        Video Effect / Particle FX
                      </label>
                      <select
                        value={selectedClip.effect}
                        onChange={(e) => updateSelectedClip({ effect: e.target.value as VideoEffectType })}
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {VIDEO_EFFECT_OPTIONS.map((fx) => (
                          <option key={fx.id} value={fx.id}>{fx.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        <span>Effect Intensity</span>
                        <span className="font-mono tabular-nums">{selectedClip.effectIntensity}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={selectedClip.effectIntensity}
                        onChange={(e) => updateSelectedClip({ effectIntensity: Number(e.target.value) })}
                        className="h-1.5 w-full accent-[#4338CA]"
                      />
                    </div>

                    {/* Chroma Key Green Screen Removal */}
                    <div className="space-y-2 border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#111827] dark:text-white">
                          Chroma Key (Green Screen)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedClip({
                              chromaKey: {
                                ...selectedClip.chromaKey,
                                enabled: !selectedClip.chromaKey.enabled,
                              },
                            })
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            selectedClip.chromaKey.enabled
                              ? 'bg-emerald-600 text-white'
                              : 'border border-[#E5E8F0] bg-[#F6F7FB] text-[#334155] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white'
                          }`}
                        >
                          {selectedClip.chromaKey.enabled ? 'Active' : 'Enable'}
                        </button>
                      </div>

                      {selectedClip.chromaKey.enabled && (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Key Color</span>
                            <input
                              type="color"
                              value={selectedClip.chromaKey.keyColor}
                              onChange={(e) =>
                                updateSelectedClip({
                                  chromaKey: { ...selectedClip.chromaKey, keyColor: e.target.value },
                                })
                              }
                              className="h-7 w-12 rounded border"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedClip({
                                  chromaKey: { ...selectedClip.chromaKey, keyColor: '#00FF00' },
                                })
                              }
                              className="rounded border px-2 py-0.5 text-[10px] dark:border-[#232A3E] dark:text-white"
                            >
                              Green
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateSelectedClip({
                                  chromaKey: { ...selectedClip.chromaKey, keyColor: '#0047FF' },
                                })
                              }
                              className="rounded border px-2 py-0.5 text-[10px] dark:border-[#232A3E] dark:text-white"
                            >
                              Blue
                            </button>
                          </div>

                          <div>
                            <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                              <span>Tolerance</span>
                              <span className="font-mono tabular-nums">{selectedClip.chromaKey.similarity}%</span>
                            </div>
                            <input
                              type="range"
                              min={5}
                              max={95}
                              value={selectedClip.chromaKey.similarity}
                              onChange={(e) =>
                                updateSelectedClip({
                                  chromaKey: { ...selectedClip.chromaKey, similarity: Number(e.target.value) },
                                })
                              }
                              className="h-1.5 w-full accent-emerald-600"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}

                {inspectorTab === 'keyframe' && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                        Keyframe Motion Preset
                      </label>
                      <select
                        value={selectedClip.keyframe.preset}
                        onChange={(e) =>
                          updateSelectedClip({
                            keyframe: buildMotionPreset(e.target.value as VideoMotionPreset),
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {VIDEO_MOTION_OPTIONS.map((m) => (
                          <option key={m.id} value={m.id}>{m.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Start Scale</label>
                        <input
                          type="number"
                          step={0.05}
                          min={0.2}
                          max={3}
                          value={selectedClip.keyframe.startScale}
                          onChange={(e) =>
                            updateSelectedClip({
                              keyframe: { ...selectedClip.keyframe, preset: 'custom', startScale: Number(e.target.value) || 1 },
                            })
                          }
                          className="min-h-[32px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 font-mono text-xs dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">End Scale</label>
                        <input
                          type="number"
                          step={0.05}
                          min={0.2}
                          max={3}
                          value={selectedClip.keyframe.endScale}
                          onChange={(e) =>
                            updateSelectedClip({
                              keyframe: { ...selectedClip.keyframe, preset: 'custom', endScale: Number(e.target.value) || 1 },
                            })
                          }
                          className="min-h-[32px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 font-mono text-xs dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">Easing Curve</label>
                      <select
                        value={selectedClip.keyframe.easing}
                        onChange={(e) =>
                          updateSelectedClip({
                            keyframe: {
                              ...selectedClip.keyframe,
                              easing: e.target.value as 'linear' | 'ease_in_out' | 'bounce',
                            },
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        <option value="linear">Linear</option>
                        <option value="ease_in_out">Smooth Ease In-Out</option>
                        <option value="bounce">Dynamic Bounce</option>
                      </select>
                    </div>
                  </>
                )}

                {inspectorTab === 'audio' && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#111827] dark:text-white">
                        Audio Mixer &amp; EQ
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedClip({
                            audio: { ...selectedClip.audio, muted: !selectedClip.audio.muted },
                          })
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          selectedClip.audio.muted
                            ? 'bg-rose-600 text-white'
                            : 'border border-[#E5E8F0] bg-[#F6F7FB] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white'
                        }`}
                      >
                        {selectedClip.audio.muted ? 'Muted' : 'Mute Clip'}
                      </button>
                    </div>

                    {(
                      [
                        { label: 'Volume Boost %', key: 'volume', min: 0, max: 200, step: 5 },
                        { label: 'Fade In (sec)', key: 'fadeInSec', min: 0, max: 3, step: 0.1 },
                        { label: 'Fade Out (sec)', key: 'fadeOutSec', min: 0, max: 3, step: 0.1 },
                        { label: 'Stereo Pan (L/R)', key: 'pan', min: -100, max: 100, step: 5 },
                        { label: 'Bass EQ (dB)', key: 'bassDb', min: -12, max: 12, step: 1 },
                        { label: 'Treble EQ (dB)', key: 'trebleDb', min: -12, max: 12, step: 1 },
                      ] as const
                    ).map((ctrl) => (
                      <div key={ctrl.key}>
                        <div className="flex justify-between text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          <span>{ctrl.label}</span>
                          <span className="font-mono tabular-nums">{selectedClip.audio[ctrl.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={ctrl.min}
                          max={ctrl.max}
                          step={ctrl.step}
                          value={selectedClip.audio[ctrl.key]}
                          onChange={(e) =>
                            updateSelectedClip({
                              audio: { ...selectedClip.audio, [ctrl.key]: Number(e.target.value) },
                            })
                          }
                          className="h-1.5 w-full accent-emerald-600"
                        />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <SlidersHorizontal className="h-8 w-8 text-[#94A3B8]" />
              <p className="mt-2 text-sm font-medium text-[#111827] dark:text-white">
                Clip ya Text Chunein
              </p>
              <p className="mt-1 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                Timeline par kisi bhi video, overlay, audio ya text item par click karke Speed, Crop, Color Grading, Chroma Key, Keyframes aur Audio EQ edit karein.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Status Notice */}
      {statusMessage && (
        <div className="rounded-xl border border-[#4338CA]/20 bg-[#EEF2FF] px-3.5 py-2 text-xs font-medium text-[#3730A3] dark:border-[#6366F1]/30 dark:bg-[#191F38] dark:text-[#C7D2FE]">
          {statusMessage}
        </div>
      )}

      {/* BOTTOM DOCK: Pro Multi-Track Timeline */}
      <div className="rounded-xl border border-[#E5E8F0] bg-white dark:border-[#232A3E] dark:bg-[#131724]">
        {/* Timeline Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E8F0] px-3 py-2 dark:border-[#232A3E]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleSplitAtPlayhead}
              title="Split at Playhead (S)"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              <Scissors className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
              <span>Split (S)</span>
            </button>
            <button
              type="button"
              disabled={!selectedClipId && !selectedTextId}
              onClick={handleDuplicateSelected}
              title="Duplicate (Ctrl+D)"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] disabled:opacity-40 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              disabled={!selectedClip || selectedClip.track === 'A1'}
              onClick={handleDetachAudio}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] disabled:opacity-40 whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              <AudioLines className="h-3.5 w-3.5" />
              <span>Detach Audio</span>
            </button>
            <button
              type="button"
              onClick={handleFreezeFrame}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              <Snowflake className="h-3.5 w-3.5" />
              <span>Freeze Frame</span>
            </button>
            <button
              type="button"
              disabled={!selectedClipId && !selectedTextId}
              onClick={handleDeleteSelected}
              title="Delete (Del)"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-xs font-medium text-rose-600 disabled:opacity-40 whitespace-nowrap dark:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSnapEnabled((s) => !s)}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 text-[11px] font-medium ${
                snapEnabled
                  ? 'border-[#4338CA] bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]'
                  : 'border-[#E5E8F0] text-[#525B6D] dark:border-[#232A3E] dark:text-[#94A3B8]'
              }`}
            >
              <Magnet className="h-3 w-3" />
              <span>Snap</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPxPerSec((z) => Math.max(24, z - 16))}
                className="rounded p-1 text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <input
                type="range"
                min={24}
                max={180}
                value={pxPerSec}
                onChange={(e) => setPxPerSec(Number(e.target.value))}
                aria-label="Timeline zoom"
                className="h-1.5 w-20 accent-[#4338CA]"
              />
              <button
                type="button"
                onClick={() => setPxPerSec((z) => Math.min(180, z + 16))}
                className="rounded p-1 text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Multi-Track Grid + Playhead */}
        <div ref={timelineScrollRef} className="relative overflow-x-auto">
          {/* Time Ruler */}
          <div className="flex border-b border-[#E5E8F0] bg-[#F8FAFC] dark:border-[#232A3E] dark:bg-[#0B0E17]">
            <div className="flex h-7 w-36 shrink-0 items-center border-r border-[#E5E8F0] px-2.5 font-mono text-[10px] font-semibold text-[#525B6D] dark:border-[#232A3E] dark:text-[#94A3B8]">
              TIMELINE
            </div>
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const nextT = Math.max(0, (e.clientX - rect.left) / pxPerSec);
                setIsPlaying(false);
                setPlayheadSec(Number(nextT.toFixed(2)));
              }}
              style={{ width: timelineWidthPx }}
              className="relative h-7 flex-1 cursor-pointer select-none"
            >
              {Array.from({ length: Math.ceil(totalDurationSec + 6) }, (_, sec) => (
                <div
                  key={sec}
                  style={{ left: sec * pxPerSec }}
                  className="absolute top-0 bottom-0 border-l border-[#CBD5E1] pl-1 font-mono text-[9px] text-[#64748B] tabular-nums dark:border-[#2B344D] dark:text-[#94A3B8]"
                >
                  {sec % 2 === 0 ? `${sec}s` : ''}
                </div>
              ))}

              {/* Loop Region Highlight */}
              {project.loopInSec !== null && project.loopOutSec !== null && project.loopOutSec > project.loopInSec && (
                <div
                  style={{
                    left: project.loopInSec * pxPerSec,
                    width: (project.loopOutSec - project.loopInSec) * pxPerSec,
                  }}
                  className="absolute top-0 bottom-0 bg-amber-400/25"
                />
              )}
            </div>
          </div>

          {/* Tracks */}
          <div className="relative">
            {renderTrackLane('V2', 'V2 · Overlay', 'PiP & Chroma')}
            {renderTrackLane('V1', 'V1 · Video', 'Main Track')}
            {renderTrackLane('T1', 'T1 · Titles', 'Text & Stickers')}
            {renderTrackLane('A1', 'A1 · Audio', 'BGM / Voice / SFX')}

            {/* Playhead Needle across all 4 tracks */}
            <div
              style={{ left: 144 + playheadSec * pxPerSec }}
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] bg-rose-500"
            >
              <div className="-ml-[5px] -mt-1 h-2.5 w-3 rounded-b bg-rose-500" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
