import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  AnimatedFilmProject,
  AppMode,
  CameraMotion,
  CharacterAction,
  CharacterArchetype,
  CharacterEmotion,
  CharacterProp,
  FilmCharacter,
  FilmMusicMood,
  FilmPrefillRequest,
  FilmScene,
  FilmStyle,
  ParticleEffect,
  SceneEnvironment,
  SceneLighting,
} from '../types';
import {
  applyOfflineStoryEdit,
  CHARACTER_ARCHETYPE_LABELS,
  CHARACTER_PROP_LABELS,
  ENVIRONMENT_LABELS,
  FILM_STYLE_OPTIONS,
  FilmScoreEngine,
  generateOfflineFilmProject,
  SAMPLE_FILM_STORIES,
} from '../utils/filmDirector';
import { renderFilmFrame } from '../utils/filmRenderer';
import { speakText, stopSpeaking } from '../utils/speech';
import { LiveCameraPanel } from './LiveCameraPanel';

const SAVED_FILMS_STORAGE_KEY = 'smart-zone-animated-films-v1';

interface FilmCameraStudioProps {
  programMode: AppMode;
  isOnline: boolean;
  prefillRequest?: FilmPrefillRequest | null;
  onSendPhotoToStudio?: (dataUrl: string, fileName: string) => void;
  onSendToVideoEditor?: (url: string, name: string, kind: 'video' | 'image') => void;
  onOpenProVideoEditor?: () => void;
}

const LIGHTING_OPTIONS: Array<{ id: SceneLighting; label: string }> = [
  { id: 'golden_hour', label: 'Golden Hour' },
  { id: 'daylight', label: 'Bright Day' },
  { id: 'sunset', label: 'Sunset Glow' },
  { id: 'moonlight', label: 'Moonlight' },
  { id: 'aurora', label: 'Magic Aurora' },
  { id: 'storm', label: 'Dramatic Storm' },
];

const CAMERA_OPTIONS: Array<{ id: CameraMotion; label: string }> = [
  { id: 'wide_establishing', label: 'Wide Cinema' },
  { id: 'zoom_in', label: 'Smooth Zoom In' },
  { id: 'zoom_out', label: 'Zoom Out' },
  { id: 'pan_left', label: 'Pan Left' },
  { id: 'pan_right', label: 'Pan Right' },
  { id: 'dolly_hero', label: 'Hero Dolly' },
  { id: 'action_shake', label: 'Action Shake' },
];

const PARTICLE_OPTIONS: Array<{ id: ParticleEffect; label: string }> = [
  { id: 'fireflies', label: 'Fireflies' },
  { id: 'sparkles', label: 'Magic Sparkles' },
  { id: 'petals', label: 'Flower Petals' },
  { id: 'snow', label: 'Snowfall' },
  { id: 'rain', label: 'Rain' },
  { id: 'stars', label: 'Stars' },
  { id: 'dust', label: 'Sun Dust' },
  { id: 'none', label: 'Clear' },
];

const ACTION_OPTIONS: CharacterAction[] = [
  'idle',
  'walk',
  'run',
  'talk',
  'hero_pose',
  'jump',
  'fly',
  'fight',
  'dance',
  'sad',
];

const EMOTION_OPTIONS: CharacterEmotion[] = [
  'happy',
  'determined',
  'surprised',
  'angry',
  'sad',
  'wise',
];

function base64ToAudioBuffer(ctx: AudioContext, base64: string): Promise<AudioBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return ctx.decodeAudioData(bytes.buffer.slice(0));
}

export function FilmCameraStudio({
  programMode,
  isOnline,
  prefillRequest,
  onSendPhotoToStudio,
  onSendToVideoEditor,
  onOpenProVideoEditor,
}: FilmCameraStudioProps) {
  const [studioTab, setStudioTab] = useState<'film' | 'camera'>('film');
  const [storyText, setStoryText] = useState(SAMPLE_FILM_STORIES[0].story);
  const [filmStyle, setFilmStyle] = useState<FilmStyle>('pixar_3d');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [language, setLanguage] = useState<'hinglish' | 'hindi' | 'urdu' | 'english'>('hinglish');
  const [editInstruction, setEditInstruction] = useState('');

  const [project, setProject] = useState<AnimatedFilmProject>(() =>
    generateOfflineFilmProject(SAMPLE_FILM_STORIES[0].story, { style: 'pixar_3d' })
  );
  const [savedFilms, setSavedFilms] = useState<AnimatedFilmProject[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_FILMS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as AnimatedFilmProject[];
    } catch {
      // ignore
    }
    return [];
  });

  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [editorSubTab, setEditorSubTab] = useState<'scene' | 'characters'>('scene');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playPhase, setPlayPhase] = useState<'intro' | 'scene' | 'end'>('scene');
  const [phaseElapsedSec, setPhaseElapsedSec] = useState(0);

  const [isGeneratingFilm, setIsGeneratingFilm] = useState(false);
  const [isGeneratingVoices, setIsGeneratingVoices] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [isMuted, setIsMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameoImageMapRef = useRef<Record<string, HTMLImageElement>>({});
  const scoreEngineRef = useRef<FilmScoreEngine | null>(null);
  const activeAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const lastSpokenSceneKeyRef = useRef<string>('');

  const canUseAi = programMode === 'online' && isOnline;

  const persistSavedFilms = useCallback((items: AnimatedFilmProject[]) => {
    setSavedFilms(items);
    try {
      // Strip heavy base64 WAV audio when persisting shelf to stay cleanly inside localStorage quota
      const compact = items.slice(0, 8).map((f) => ({
        ...f,
        scenes: f.scenes.map((s) => ({ ...s, voiceAudioBase64: undefined, voiceMimeType: undefined })),
      }));
      localStorage.setItem(SAVED_FILMS_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore quota
    }
  }, []);

  // Preload cameo images when scenes change
  useEffect(() => {
    project.scenes.forEach((s) => {
      if (s.cameoImageUrl && !cameoImageMapRef.current[s.cameoImageUrl]) {
        const img = new Image();
        img.onload = () => {
          cameoImageMapRef.current[s.cameoImageUrl!] = img;
        };
        img.src = s.cameoImageUrl;
      }
    });
  }, [project.scenes]);

  const stopAllAudio = useCallback(() => {
    scoreEngineRef.current?.stop();
    stopSpeaking();
    if (activeAudioSourceRef.current) {
      try {
        activeAudioSourceRef.current.stop();
      } catch {
        // ignore
      }
      activeAudioSourceRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const handleGenerateFilm = useCallback(
    async (overrideStory?: string, overrideStyle?: FilmStyle) => {
      const targetStory = (overrideStory ?? storyText).trim();
      const targetStyle = overrideStyle ?? filmStyle;
      if (!targetStory) return;

      setIsPlaying(false);
      stopAllAudio();
      setIsGeneratingFilm(true);
      setStatusMessage(
        canUseAi
          ? 'AI Director aapki kahani se characters aur animated film scenes bana raha hai...'
          : 'Offline Director aapki kahani ko animated film mein badal raha hai...'
      );

      try {
        if (canUseAi) {
          const res = await fetch('/api/film/storyboard', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              story: targetStory,
              style: targetStyle,
              language,
              aspectRatio,
            }),
          });
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && ct.includes('application/json')) {
            const data = (await res.json()) as {
              storyboard?: Omit<
                AnimatedFilmProject,
                'id' | 'storyText' | 'style' | 'aspectRatio' | 'language' | 'createdAt'
              >;
            };
            if (data.storyboard && Array.isArray(data.storyboard.scenes) && data.storyboard.scenes.length > 0) {
              const built: AnimatedFilmProject = {
                id: `film-${Date.now()}`,
                title: data.storyboard.title,
                subtitle: data.storyboard.subtitle,
                moralOrTagline: data.storyboard.moralOrTagline,
                musicMood: data.storyboard.musicMood || 'adventure',
                characters: data.storyboard.characters,
                scenes: data.storyboard.scenes.map((sc, i) => ({
                  ...sc,
                  id: sc.id || `scene-${i + 1}`,
                  durationSec: Math.max(4, Math.min(12, Number(sc.durationSec) || 6)),
                })),
                storyText: targetStory,
                style: targetStyle,
                aspectRatio,
                language,
                createdAt: new Date().toLocaleDateString(),
              };
              setProject(built);
              setActiveSceneIndex(0);
              setPlayPhase('intro');
              setPhaseElapsedSec(0);
              setIsPlaying(true);
              setStatusMessage('Animated Film taiyaar hai! Niche characters aur har scene ko edit bhi kar sakte hain.');
              return;
            }
          }
        }

        const offlineFilm = generateOfflineFilmProject(targetStory, {
          style: targetStyle,
          aspectRatio,
          language,
        });
        setProject(offlineFilm);
        setActiveSceneIndex(0);
        setPlayPhase('intro');
        setPhaseElapsedSec(0);
        setIsPlaying(true);
        setStatusMessage('Animated Film taiyaar hai! Play chal rahi hai — aap koi bhi scene edit kar sakte hain.');
      } catch {
        const offlineFilm = generateOfflineFilmProject(targetStory, {
          style: targetStyle,
          aspectRatio,
          language,
        });
        setProject(offlineFilm);
        setActiveSceneIndex(0);
        setPlayPhase('intro');
        setPhaseElapsedSec(0);
        setIsPlaying(true);
        setStatusMessage('Offline Animated Director se film taiyaar kar di gayi hai!');
      } finally {
        setIsGeneratingFilm(false);
      }
    },
    [storyText, filmStyle, canUseAi, language, aspectRatio, stopAllAudio]
  );

  // Handle prefill from Chat / Command Router
  const lastPrefillIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastPrefillIdRef.current) return;
    lastPrefillIdRef.current = prefillRequest.id;
    if (prefillRequest.openTab) {
      setStudioTab(prefillRequest.openTab);
    }
    if (prefillRequest.style) {
      setFilmStyle(prefillRequest.style);
    }
    if (prefillRequest.story) {
      setStoryText(prefillRequest.story);
      if (prefillRequest.autoGenerate && prefillRequest.openTab !== 'camera') {
        void handleGenerateFilm(prefillRequest.story, prefillRequest.style);
      }
    }
  }, [prefillRequest, handleGenerateFilm]);

  const handleApplyStoryEdit = async () => {
    const instr = editInstruction.trim();
    if (!instr || isGeneratingFilm) return;
    setIsPlaying(false);
    stopAllAudio();
    setIsGeneratingFilm(true);
    setStatusMessage('Film mein aapke hisaab se badlao (edit) ho raha hai...');

    try {
      if (canUseAi) {
        const res = await fetch('/api/film/storyboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            story: storyText,
            style: filmStyle,
            language,
            aspectRatio,
            editInstruction: instr,
            existingProject: {
              ...project,
              scenes: project.scenes.map((s) => ({ ...s, voiceAudioBase64: undefined })),
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            storyboard?: Omit<
              AnimatedFilmProject,
              'id' | 'storyText' | 'style' | 'aspectRatio' | 'language' | 'createdAt'
            >;
          };
          if (data.storyboard?.scenes?.length) {
            setProject((prev) => ({
              ...prev,
              title: data.storyboard!.title || prev.title,
              subtitle: data.storyboard!.subtitle || prev.subtitle,
              moralOrTagline: data.storyboard!.moralOrTagline || prev.moralOrTagline,
              musicMood: data.storyboard!.musicMood || prev.musicMood,
              characters: data.storyboard!.characters || prev.characters,
              scenes: data.storyboard!.scenes.map((sc, i) => ({
                ...sc,
                id: sc.id || `scene-${i + 1}`,
                durationSec: Math.max(4, Math.min(12, Number(sc.durationSec) || 6)),
              })),
            }));
            setEditInstruction('');
            setActiveSceneIndex(0);
            setPlayPhase('scene');
            setPhaseElapsedSec(0);
            setIsPlaying(true);
            setStatusMessage('AI Edit complete! Naya scene play ho raha hai.');
            return;
          }
        }
      }

      setProject((prev) => applyOfflineStoryEdit(prev, instr));
      setEditInstruction('');
      setPlayPhase('scene');
      setPhaseElapsedSec(0);
      setIsPlaying(true);
      setStatusMessage('Film edit ho gayi!');
    } catch {
      setProject((prev) => applyOfflineStoryEdit(prev, instr));
      setEditInstruction('');
      setIsPlaying(true);
    } finally {
      setIsGeneratingFilm(false);
    }
  };

  const handleGenerateAllVoices = async () => {
    if (!canUseAi || isGeneratingVoices) return;
    setIsGeneratingVoices(true);
    setStatusMessage('Har scene ke liye AI Voiceover & Character Dialogue record ho raha hai...');

    try {
      const updatedScenes = [...project.scenes];
      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
        const speaker = project.characters.find((c) => c.id === sc.dialogueSpeakerId);
        setStatusMessage(`AI Voice acting: Scene ${i + 1} / ${updatedScenes.length}...`);
        const res = await fetch('/api/film/voiceover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            narration: sc.narration,
            dialogueText: sc.dialogueText,
            speakerName: speaker?.name || 'Hero',
            speakerVoiceRole: speaker?.voiceRole || 'male',
            language: project.language,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
          if (data.audioBase64) {
            updatedScenes[i] = {
              ...sc,
              voiceAudioBase64: data.audioBase64,
              voiceMimeType: data.mimeType || 'audio/wav',
            };
          }
        }
      }
      setProject((prev) => ({ ...prev, scenes: updatedScenes }));
      setStatusMessage('AI Voiceover sabhi scenes mein jud gaya hai! Play karke sunein.');
    } catch {
      setStatusMessage('Voiceover abhi generate nahi ho paya — browser speech playback active rahega.');
    } finally {
      setIsGeneratingVoices(false);
    }
  };

  const playSceneAudio = useCallback(
    async (scene: FilmScene) => {
      if (isMuted) return;
      if (!scoreEngineRef.current) {
        scoreEngineRef.current = new FilmScoreEngine();
      }
      const engine = scoreEngineRef.current;

      if (scene.voiceAudioBase64) {
        try {
          const ctx = engine.getContext();
          const gain = engine.getMasterGain();
          if (activeAudioSourceRef.current) {
            try {
              activeAudioSourceRef.current.stop();
            } catch {
              // ignore
            }
          }
          const audioBuf = await base64ToAudioBuffer(ctx, scene.voiceAudioBase64);
          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          const voiceGain = ctx.createGain();
          voiceGain.gain.value = 1.45;
          src.connect(voiceGain);
          if (gain) {
            voiceGain.connect(gain);
          } else {
            voiceGain.connect(ctx.destination);
          }
          src.start();
          activeAudioSourceRef.current = src;
          return;
        } catch {
          // fallback to Web Speech
        }
      }

      const spokenText = [scene.narration, scene.dialogueText].filter(Boolean).join('. ');
      if (spokenText) {
        const langCode = project.language === 'english' ? 'en-IN' : 'hi-IN';
        speakText(spokenText, langCode);
      }
    },
    [isMuted, project.language]
  );

  // Canvas 60fps Film Playback Loop
  useEffect(() => {
    if (studioTab !== 'film') return;
    let rafId = 0;
    let lastTs = performance.now();

    if (isPlaying) {
      if (!scoreEngineRef.current) scoreEngineRef.current = new FilmScoreEngine();
      scoreEngineRef.current.setMuted(isMuted);
      scoreEngineRef.current.start(project.musicMood);
    } else {
      scoreEngineRef.current?.stop();
    }

    const step = (now: number) => {
      const dt = Math.min(0.06, (now - lastTs) / 1000);
      lastTs = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const targetW = project.aspectRatio === '9:16' ? 540 : 960;
        const targetH = project.aspectRatio === '9:16' ? 960 : 540;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderFilmFrame(
            ctx,
            targetW,
            targetH,
            project,
            activeSceneIndex,
            phaseElapsedSec,
            now / 1000,
            cameoImageMapRef.current,
            playPhase === 'intro',
            playPhase === 'end'
          );
        }
      }

      if (isPlaying && !isExportingVideo) {
        setPhaseElapsedSec((prev) => {
          const next = prev + dt;
          if (playPhase === 'intro') {
            if (next >= 2.2) {
              setPlayPhase('scene');
              setActiveSceneIndex(0);
              lastSpokenSceneKeyRef.current = '';
              return 0;
            }
            return next;
          }
          if (playPhase === 'end') {
            if (next >= 2.8) {
              setIsPlaying(false);
              stopAllAudio();
              return 2.8;
            }
            return next;
          }
          const curScene = project.scenes[activeSceneIndex];
          const dur = curScene ? curScene.durationSec : 6;
          const sceneKey = `${project.id}-${activeSceneIndex}`;
          if (lastSpokenSceneKeyRef.current !== sceneKey && curScene) {
            lastSpokenSceneKeyRef.current = sceneKey;
            void playSceneAudio(curScene);
          }
          if (next >= dur) {
            if (activeSceneIndex + 1 < project.scenes.length) {
              setActiveSceneIndex((idx) => idx + 1);
              return 0;
            }
            setPlayPhase('end');
            return 0;
          }
          return next;
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    studioTab,
    project,
    activeSceneIndex,
    playPhase,
    phaseElapsedSec,
    isPlaying,
    isMuted,
    isExportingVideo,
    playSceneAudio,
    stopAllAudio,
  ]);

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || isExportingVideo) return;

    setIsPlaying(false);
    stopAllAudio();
    setIsExportingVideo(true);
    setExportProgress(0);
    setStatusMessage('Full Animated Film video (.webm) render ho rahi hai — kripya rukein...');

    try {
      if (!scoreEngineRef.current) scoreEngineRef.current = new FilmScoreEngine();
      const score = scoreEngineRef.current;
      score.setMuted(false);
      score.start(project.musicMood);

      const canvasStream = canvas.captureStream(30);
      const audioStream = score.getAudioStream();
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      const combined = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 3_200_000 });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      const targetW = project.aspectRatio === '9:16' ? 540 : 960;
      const targetH = project.aspectRatio === '9:16' ? 960 : 540;
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d')!;

      const introDur = 2.0;
      const endDur = 2.4;
      const totalDur =
        introDur +
        project.scenes.reduce((acc, s) => acc + Math.max(3, s.durationSec), 0) +
        endDur;

      recorder.start(250);

      const startPerf = performance.now();
      let triggeredSceneVoice = -1;

      await new Promise<void>((resolve) => {
        const tickRender = () => {
          const elapsed = (performance.now() - startPerf) / 1000;
          setExportProgress(Math.min(99, Math.round((elapsed / totalDur) * 100)));

          if (elapsed < introDur) {
            renderFilmFrame(ctx, targetW, targetH, project, 0, elapsed, elapsed, cameoImageMapRef.current, true, false);
          } else {
            let rem = elapsed - introDur;
            let matchedIdx = -1;
            for (let i = 0; i < project.scenes.length; i++) {
              const sd = Math.max(3, project.scenes[i].durationSec);
              if (rem < sd) {
                matchedIdx = i;
                break;
              }
              rem -= sd;
            }
            if (matchedIdx !== -1) {
              if (triggeredSceneVoice !== matchedIdx) {
                triggeredSceneVoice = matchedIdx;
                if (project.scenes[matchedIdx].voiceAudioBase64) {
                  void playSceneAudio(project.scenes[matchedIdx]);
                }
              }
              renderFilmFrame(
                ctx,
                targetW,
                targetH,
                project,
                matchedIdx,
                rem,
                elapsed,
                cameoImageMapRef.current,
                false,
                false
              );
            } else if (elapsed < totalDur) {
              renderFilmFrame(
                ctx,
                targetW,
                targetH,
                project,
                project.scenes.length - 1,
                rem,
                elapsed,
                cameoImageMapRef.current,
                false,
                true
              );
            } else {
              resolve();
              return;
            }
          }
          requestAnimationFrame(tickRender);
        };
        requestAnimationFrame(tickRender);
      });

      recorder.stop();
      score.stop();
      const videoBlob = await donePromise;
      const url = URL.createObjectURL(videoBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'smart-zone-film'}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);

      setExportProgress(100);
      setStatusMessage('Poori Animated Film Video download ho gayi! (.webm)');
    } catch {
      setStatusMessage('Video export mein dikkat aayi — browser recording permission check karein.');
    } finally {
      scoreEngineRef.current?.stop();
      setIsExportingVideo(false);
    }
  };

  const activeScene: FilmScene = useMemo(
    () => project.scenes[activeSceneIndex] || project.scenes[0],
    [project.scenes, activeSceneIndex]
  );

  const updateScene = (index: number, patch: Partial<FilmScene>) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, idx) => (idx === index ? { ...s, ...patch } : s)),
    }));
  };

  const updateCharacter = (charId: string, patch: Partial<FilmCharacter>) => {
    setProject((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === charId ? { ...c, ...patch } : c)),
    }));
  };

  const addNewCharacter = () => {
    const idx = project.characters.length + 1;
    const newChar: FilmCharacter = {
      id: `char-custom-${Date.now()}`,
      name: `Dost ${idx}`,
      role: 'Supporting Hero',
      archetype: 'hero_boy',
      primaryColor: '#0EA5E9',
      accentColor: '#FDE047',
      skinOrFurColor: '#F3C6A5',
      prop: 'lantern',
      voiceRole: 'male',
    };
    setProject((prev) => ({
      ...prev,
      characters: [...prev.characters, newChar],
      scenes: prev.scenes.map((s) =>
        s.actors.length < 4
          ? {
              ...s,
              actors: [
                ...s.actors,
                {
                  characterId: newChar.id,
                  xPct: 75,
                  scale: 0.96,
                  facing: 'left',
                  action: 'idle',
                  emotion: 'happy',
                },
              ],
            }
          : s
      ),
    }));
  };

  const addNewScene = () => {
    const lead = project.characters[0];
    const nextScene: FilmScene = {
      id: `scene-${Date.now()}`,
      title: `Naya Scene ${project.scenes.length + 1}`,
      environment: 'forest',
      lighting: 'golden_hour',
      camera: 'dolly_hero',
      particles: 'sparkles',
      durationSec: 6,
      narration: 'Kahani mein ek naya aur dilchasp mod aata hai.',
      dialogueSpeakerId: lead?.id,
      dialogueText: '"Dekho, hum kar dikhayenge!"',
      actors: project.characters.slice(0, 2).map((c, i) => ({
        characterId: c.id,
        xPct: i === 0 ? 35 : 65,
        scale: 1,
        facing: i === 0 ? 'right' : 'left',
        action: 'hero_pose',
        emotion: 'happy',
      })),
    };
    setProject((prev) => ({ ...prev, scenes: [...prev.scenes, nextScene] }));
    setActiveSceneIndex(project.scenes.length);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Studio Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            Animated Film &amp; Live Camera Studio
          </h1>
          <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Koi bhi kahani likhein ya edit karein aur characters ke saath poori animated film banayein — ya Live Camera se photo &amp; video shoot karein.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E5E8F0] bg-[#F1F3F9] p-1 dark:border-[#232A3E] dark:bg-[#0B0E17]">
          <button
            type="button"
            onClick={() => setStudioTab('film')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              studioTab === 'film'
                ? 'bg-white text-[#4338CA] shadow-xs dark:bg-[#1C2235] dark:text-[#A5B4FC]'
                : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
            }`}
          >
            <Clapperboard className="h-4 w-4" />
            <span>Kahani → Animated Film</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('camera')}
            className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              studioTab === 'camera'
                ? 'bg-white text-[#4338CA] shadow-xs dark:bg-[#1C2235] dark:text-[#A5B4FC]'
                : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8]'
            }`}
          >
            <Camera className="h-4 w-4" />
            <span>Live Camera &amp; Photo FX</span>
          </button>
          {onOpenProVideoEditor && (
            <button
              type="button"
              onClick={onOpenProVideoEditor}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-[#E5E8F0] bg-white px-3.5 text-xs font-semibold text-[#4338CA] whitespace-nowrap shrink-0 hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#A5B4FC]"
            >
              <Film className="h-4 w-4" />
              <span>Pro Video Editor</span>
            </button>
          )}
        </div>
      </div>

      {studioTab === 'camera' ? (
        <LiveCameraPanel
          onSendToPhotoStudio={onSendPhotoToStudio}
          onSendToVideoEditor={onSendToVideoEditor}
          onUseInFilm={(dataUrl) => {
            updateScene(activeSceneIndex, { cameoImageUrl: dataUrl });
            setStudioTab('film');
            setStatusMessage(`Live Camera photo Scene ${activeSceneIndex + 1} mein cameo poster ke roop mein lag gayi!`);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Story Input, Style & Directing Controls */}
          <div className="space-y-4 lg:col-span-5">
            <div className="space-y-3.5 rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#111827] dark:text-white">
                  <Film className="h-4 w-4 text-[#4338CA] dark:text-[#818CF8]" />
                  <span>Apni Kahani Likhein ya Chunein</span>
                </h2>
                <button
                  type="button"
                  onClick={() => persistSavedFilms([project, ...savedFilms.filter((f) => f.id !== project.id)])}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                >
                  <Bookmark className="h-3.5 w-3.5 text-[#4338CA] dark:text-[#818CF8]" />
                  <span>Save Film</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_FILM_STORIES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setStoryText(sample.story);
                      setFilmStyle(sample.style);
                    }}
                    className="rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1 text-[11px] font-medium text-[#334155] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1]"
                  >
                    {sample.title}
                  </button>
                ))}
              </div>

              <textarea
                rows={4}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder="Yahan apni kahani likhein... Jaise: Ek gareeb ladke ko ek jadoo ki kitab milti hai aur ek bolne wala robot uska dost ban jata hai..."
                className="w-full rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-3 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
              />

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                    Film Style
                  </label>
                  <select
                    value={filmStyle}
                    onChange={(e) => {
                      const nextStyle = e.target.value as FilmStyle;
                      setFilmStyle(nextStyle);
                      setProject((p) => ({ ...p, style: nextStyle }));
                    }}
                    className="min-h-[36px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    {FILM_STYLE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                    Screen Size
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => {
                      const ratio = e.target.value as '16:9' | '9:16';
                      setAspectRatio(ratio);
                      setProject((p) => ({ ...p, aspectRatio: ratio }));
                    }}
                    className="min-h-[36px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    <option value="16:9">16:9 Cinema</option>
                    <option value="9:16">9:16 Reels</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                    Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) =>
                      setLanguage(e.target.value as 'hinglish' | 'hindi' | 'urdu' | 'english')
                    }
                    className="min-h-[36px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    <option value="hinglish">Hinglish</option>
                    <option value="hindi">Hindi</option>
                    <option value="urdu">Urdu</option>
                    <option value="english">English</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={isGeneratingFilm || !storyText.trim()}
                onClick={() => void handleGenerateFilm()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3730A3] disabled:opacity-50 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
              >
                {isGeneratingFilm ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{isGeneratingFilm ? 'Film Ban Rahi Hai...' : 'Kahani se Animated Film Banao'}</span>
              </button>

              {/* AI Edit Existing Film Box */}
              <div className="border-t border-[#E5E8F0] pt-3 dark:border-[#232A3E]">
                <label className="mb-1 block text-xs font-medium text-[#111827] dark:text-[#E2E8F0]">
                  Film / Kahani mein Edit Karein (AI + Instant)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editInstruction}
                    onChange={(e) => setEditInstruction(e.target.value)}
                    placeholder='Jaise: "barish daal do aur ek dragon dost add karo"'
                    className="min-h-[38px] flex-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={!editInstruction.trim() || isGeneratingFilm}
                    onClick={() => void handleApplyStoryEdit()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1E293B] px-3 text-xs font-medium text-white hover:bg-[#0F172A] disabled:opacity-45 dark:bg-[#334155]"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Scene & Character Editor Panel */}
            <div className="space-y-3 rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
                <button
                  type="button"
                  onClick={() => setEditorSubTab('scene')}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                    editorSubTab === 'scene'
                      ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                      : 'text-[#525B6D] dark:text-[#94A3B8]'
                  }`}
                >
                  Scene {activeSceneIndex + 1} Editor
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSubTab('characters')}
                  className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    editorSubTab === 'characters'
                      ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2235] dark:text-white'
                      : 'text-[#525B6D] dark:text-[#94A3B8]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Characters ({project.characters.length})</span>
                </button>
              </div>

              {editorSubTab === 'scene' && activeScene ? (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        Environment
                      </label>
                      <select
                        value={activeScene.environment}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, {
                            environment: e.target.value as SceneEnvironment,
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {ENVIRONMENT_LABELS.map((env) => (
                          <option key={env.id} value={env.id}>
                            {env.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        Lighting
                      </label>
                      <select
                        value={activeScene.lighting}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, {
                            lighting: e.target.value as SceneLighting,
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {LIGHTING_OPTIONS.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        Camera Angle
                      </label>
                      <select
                        value={activeScene.camera}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, { camera: e.target.value as CameraMotion })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {CAMERA_OPTIONS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        Weather / FX
                      </label>
                      <select
                        value={activeScene.particles}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, {
                            particles: e.target.value as ParticleEffect,
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {PARTICLE_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                      Narrator Voice Line
                    </label>
                    <input
                      type="text"
                      value={activeScene.narration}
                      onChange={(e) =>
                        updateScene(activeSceneIndex, {
                          narration: e.target.value,
                          voiceAudioBase64: undefined,
                        })
                      }
                      className="min-h-[36px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        Speaker
                      </label>
                      <select
                        value={activeScene.dialogueSpeakerId || ''}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, {
                            dialogueSpeakerId: e.target.value,
                            voiceAudioBase64: undefined,
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      >
                        {project.characters.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="mb-1 block text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                        Character Dialogue
                      </label>
                      <input
                        type="text"
                        value={activeScene.dialogueText || ''}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, {
                            dialogueText: e.target.value,
                            voiceAudioBase64: undefined,
                          })
                        }
                        className="min-h-[34px] w-full rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Actor Animations inside active scene */}
                  <div className="space-y-1.5 border-t border-[#E5E8F0] pt-2 dark:border-[#232A3E]">
                    <span className="block text-[11px] font-semibold text-[#111827] dark:text-white">
                      Scene Characters Action &amp; Mood
                    </span>
                    {activeScene.actors.map((actor, aIdx) => {
                      const ch = project.characters.find((c) => c.id === actor.characterId);
                      return (
                        <div key={`${actor.characterId}-${aIdx}`} className="grid grid-cols-3 items-center gap-1.5">
                          <span className="truncate font-medium text-[#111827] dark:text-[#E2E8F0]">
                            {ch?.name || 'Actor'}
                          </span>
                          <select
                            value={actor.action}
                            onChange={(e) => {
                              const nextActors = activeScene.actors.map((a, idx) =>
                                idx === aIdx ? { ...a, action: e.target.value as CharacterAction } : a
                              );
                              updateScene(activeSceneIndex, { actors: nextActors });
                            }}
                            className="min-h-[30px] rounded border border-[#E5E8F0] bg-[#F6F7FB] px-1.5 text-[11px] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                          >
                            {ACTION_OPTIONS.map((act) => (
                              <option key={act} value={act}>
                                {act}
                              </option>
                            ))}
                          </select>
                          <select
                            value={actor.emotion}
                            onChange={(e) => {
                              const nextActors = activeScene.actors.map((a, idx) =>
                                idx === aIdx ? { ...a, emotion: e.target.value as CharacterEmotion } : a
                              );
                              updateScene(activeSceneIndex, { actors: nextActors });
                            }}
                            className="min-h-[30px] rounded border border-[#E5E8F0] bg-[#F6F7FB] px-1.5 text-[11px] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                          >
                            {EMOTION_OPTIONS.map((em) => (
                              <option key={em} value={em}>
                                {em}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="max-h-[360px] space-y-2.5 overflow-y-auto pr-1 text-xs">
                  {project.characters.map((ch) => (
                    <div
                      key={ch.id}
                      className="space-y-2 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] p-2.5 dark:border-[#232A3E] dark:bg-[#0B0E17]"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={ch.name}
                          onChange={(e) => updateCharacter(ch.id, { name: e.target.value })}
                          className="min-h-[32px] rounded-lg border border-[#E5E8F0] bg-white px-2 text-xs font-semibold text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                        />
                        <select
                          value={ch.archetype}
                          onChange={(e) =>
                            updateCharacter(ch.id, { archetype: e.target.value as CharacterArchetype })
                          }
                          className="min-h-[32px] rounded-lg border border-[#E5E8F0] bg-white px-2 text-xs text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                        >
                          {CHARACTER_ARCHETYPE_LABELS.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-3 items-center gap-2">
                        <select
                          value={ch.prop}
                          onChange={(e) =>
                            updateCharacter(ch.id, { prop: e.target.value as CharacterProp })
                          }
                          className="min-h-[30px] rounded-lg border border-[#E5E8F0] bg-white px-1.5 text-[11px] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white"
                        >
                          {CHARACTER_PROP_LABELS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                        <label className="flex items-center justify-between rounded-lg border border-[#E5E8F0] bg-white px-2 py-1 text-[11px] dark:border-[#232A3E] dark:bg-[#131724]">
                          <span>Dress</span>
                          <input
                            type="color"
                            value={ch.primaryColor}
                            onChange={(e) => updateCharacter(ch.id, { primaryColor: e.target.value })}
                            className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                          />
                        </label>
                        <label className="flex items-center justify-between rounded-lg border border-[#E5E8F0] bg-white px-2 py-1 text-[11px] dark:border-[#232A3E] dark:bg-[#131724]">
                          <span>Tone</span>
                          <input
                            type="color"
                            value={ch.skinOrFurColor}
                            onChange={(e) =>
                              updateCharacter(ch.id, { skinOrFurColor: e.target.value })
                            }
                            className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                  {project.characters.length < 5 && (
                    <button
                      type="button"
                      onClick={addNewCharacter}
                      className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CBD2E1] text-xs font-semibold text-[#4338CA] hover:border-[#4338CA] dark:border-[#2B344D] dark:text-[#818CF8]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Naya Character Jodein</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live 60fps Cinema Stage + Scene Timeline + Export */}
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#E5E8F0] bg-[#0B0E17] shadow-sm dark:border-[#232A3E]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 text-xs text-slate-200">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-white">
                    {project.title}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">{project.subtitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={project.musicMood}
                    onChange={(e) =>
                      setProject((p) => ({ ...p, musicMood: e.target.value as FilmMusicMood }))
                    }
                    className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] text-white"
                  >
                    <option value="adventure" className="text-black">Adventure Score</option>
                    <option value="heroic" className="text-black">Heroic Score</option>
                    <option value="emotional" className="text-black">Emotional Score</option>
                    <option value="magical" className="text-black">Magical Score</option>
                    <option value="calm" className="text-black">Calm Flute</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-center bg-black p-2">
                <canvas
                  ref={canvasRef}
                  className={
                    project.aspectRatio === '9:16'
                      ? 'max-h-[54vh] w-auto rounded-lg'
                      : 'aspect-video w-full rounded-lg object-contain'
                  }
                />
              </div>

              {/* Cinema Playback Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0F172A] px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isPlaying) {
                        setIsPlaying(false);
                        stopAllAudio();
                      } else {
                        if (playPhase === 'end') {
                          setPlayPhase('intro');
                          setActiveSceneIndex(0);
                          setPhaseElapsedSec(0);
                        }
                        lastSpokenSceneKeyRef.current = '';
                        setIsPlaying(true);
                      }
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#4338CA] px-4 text-xs font-semibold text-white hover:bg-[#3730A3] dark:bg-[#6366F1]"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    <span>{isPlaying ? 'Pause' : 'Play Film'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAudio();
                      lastSpokenSceneKeyRef.current = '';
                      setPlayPhase('intro');
                      setActiveSceneIndex(0);
                      setPhaseElapsedSec(0);
                      setIsPlaying(true);
                    }}
                    title="Restart from Title"
                    className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                    className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                  >
                    {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canUseAi && (
                    <button
                      type="button"
                      disabled={isGeneratingVoices}
                      onClick={() => void handleGenerateAllVoices()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/20 px-3 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30 disabled:opacity-50"
                    >
                      {isGeneratingVoices ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>AI Voiceover Daalein</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isExportingVideo}
                    onClick={() => void handleExportVideo()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {isExportingVideo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isExportingVideo
                        ? `Rendering ${exportProgress}%`
                        : 'Download Video (.webm)'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {statusMessage && (
              <div className="rounded-xl border border-[#4338CA]/25 bg-[#EEF2FF] px-4 py-2.5 text-xs font-medium text-[#3730A3] dark:border-[#6366F1]/35 dark:bg-[#191F38] dark:text-[#C7D2FE]">
                {statusMessage}
              </div>
            )}

            {/* Scene Strip Timeline */}
            <div className="rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-white">
                  Film Scenes Timeline ({project.scenes.length} Scenes)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStudioTab('camera')}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-[11px] font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                  >
                    <Camera className="h-3 w-3" />
                    <span>Live Cam Cameo</span>
                  </button>
                  <button
                    type="button"
                    onClick={addNewScene}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#4338CA] px-2.5 text-[11px] font-medium text-white dark:bg-[#6366F1]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Scene</span>
                  </button>
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {project.scenes.map((sc, idx) => {
                  const selected = idx === activeSceneIndex && playPhase === 'scene';
                  return (
                    <div
                      key={sc.id}
                      className={`min-w-[165px] shrink-0 rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-[#4338CA] bg-[#EEF2FF] dark:border-[#6366F1] dark:bg-[#1E2440]'
                          : 'border-[#E5E8F0] bg-[#F6F7FB] dark:border-[#232A3E] dark:bg-[#0B0E17]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          stopAllAudio();
                          lastSpokenSceneKeyRef.current = '';
                          setPlayPhase('scene');
                          setActiveSceneIndex(idx);
                          setPhaseElapsedSec(0);
                        }}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#4338CA] dark:text-[#A5B4FC]">
                          <span>Scene {idx + 1}</span>
                          <span>{sc.durationSec}s</span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[#111827] dark:text-white">
                          {sc.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#525B6D] dark:text-[#94A3B8]">
                          {sc.narration}
                        </p>
                      </button>
                      <div className="mt-2 flex items-center justify-between border-t border-black/5 pt-1.5 dark:border-white/10">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const arr = [...project.scenes];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              setProject((p) => ({ ...p, scenes: arr }));
                              setActiveSceneIndex(idx - 1);
                            }}
                            className="rounded p-0.5 text-[#525B6D] hover:text-[#111827] disabled:opacity-30 dark:text-[#94A3B8]"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === project.scenes.length - 1}
                            onClick={() => {
                              const arr = [...project.scenes];
                              [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                              setProject((p) => ({ ...p, scenes: arr }));
                              setActiveSceneIndex(idx + 1);
                            }}
                            className="rounded p-0.5 text-[#525B6D] hover:text-[#111827] disabled:opacity-30 dark:text-[#94A3B8]"
                          >
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {project.scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = project.scenes.filter((_, i) => i !== idx);
                              setProject((p) => ({ ...p, scenes: next }));
                              setActiveSceneIndex(Math.max(0, Math.min(activeSceneIndex, next.length - 1)));
                            }}
                            className="rounded p-0.5 text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved Films Library */}
            {savedFilms.length > 0 && (
              <div className="rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
                <p className="mb-2 text-xs font-semibold text-[#111827] dark:text-white">
                  Saved Animated Films ({savedFilms.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedFilms.map((sf) => (
                    <div
                      key={sf.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 py-1.5 text-xs dark:border-[#232A3E] dark:bg-[#0B0E17]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          stopAllAudio();
                          setProject(sf);
                          setStoryText(sf.storyText);
                          setFilmStyle(sf.style);
                          setActiveSceneIndex(0);
                          setPlayPhase('intro');
                          setPhaseElapsedSec(0);
                          setIsPlaying(true);
                        }}
                        className="font-medium text-[#111827] hover:text-[#4338CA] dark:text-white"
                      >
                        {sf.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => persistSavedFilms(savedFilms.filter((x) => x.id !== sf.id))}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
