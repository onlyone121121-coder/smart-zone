import {
  AnimatedFilmProject,
  CameraMotion,
  CharacterArchetype,
  CharacterProp,
  FilmCharacter,
  FilmMusicMood,
  FilmScene,
  FilmStyle,
  ParticleEffect,
  SceneEnvironment,
  SceneLighting,
} from '../types';

export const FILM_STYLE_OPTIONS: Array<{ id: FilmStyle; label: string; desc: string }> = [
  { id: 'pixar_3d', label: '3D Cinema Style', desc: 'Soft 3D depth shading, warm highlights & rim glow' },
  { id: 'anime_fantasy', label: 'Anime Fantasy', desc: 'Crisp expressive characters & glowing sky aura' },
  { id: 'desi_folk', label: 'Desi Folk Cartoon', desc: 'Warm illustrated storybook palette & bold outlines' },
  { id: 'epic_action', label: 'Epic Action Film', desc: 'Dramatic contrast, camera shake & heroic lighting' },
  { id: 'scifi_neon', label: 'Sci-Fi Neon 3D', desc: 'Electric cyan/violet glow & futuristic atmosphere' },
];

export const CHARACTER_ARCHETYPE_LABELS: Array<{ id: CharacterArchetype; label: string }> = [
  { id: 'hero_boy', label: 'Young Hero' },
  { id: 'hero_girl', label: 'Brave Girl' },
  { id: 'prince', label: 'Prince' },
  { id: 'princess', label: 'Princess' },
  { id: 'warrior', label: 'Warrior' },
  { id: 'wizard', label: 'Wise Wizard' },
  { id: 'king', label: 'King / Badshah' },
  { id: 'farmer', label: 'Village Kisan' },
  { id: 'robot', label: 'AI Robot' },
  { id: 'lion', label: 'Sher (Lion)' },
  { id: 'rabbit', label: 'Khargosh (Rabbit)' },
  { id: 'dragon', label: 'Dragon' },
  { id: 'bird', label: 'Golden Bird' },
];

export const CHARACTER_PROP_LABELS: Array<{ id: CharacterProp; label: string }> = [
  { id: 'none', label: 'No Prop' },
  { id: 'sword', label: 'Talwar / Sword' },
  { id: 'staff', label: 'Magic Staff' },
  { id: 'crown', label: 'Royal Crown' },
  { id: 'book', label: 'Kitab / Book' },
  { id: 'lantern', label: 'Lantern' },
  { id: 'shield', label: 'Shield' },
  { id: 'glasses', label: 'Cool Glasses' },
  { id: 'wings', label: 'Hero Wings' },
];

export const ENVIRONMENT_LABELS: Array<{ id: SceneEnvironment; label: string }> = [
  { id: 'forest', label: 'Magical Forest' },
  { id: 'palace', label: 'Royal Palace' },
  { id: 'village', label: 'Desi Village' },
  { id: 'desert', label: 'Golden Desert' },
  { id: 'mountains', label: 'High Mountains' },
  { id: 'night_stars', label: 'Starry Night' },
  { id: 'space', label: 'Outer Space' },
  { id: 'ocean', label: 'Ocean Coast' },
  { id: 'fort', label: 'Historic Fort' },
  { id: 'classroom', label: 'Study Hall' },
];

export const SAMPLE_FILM_STORIES: Array<{
  id: string;
  title: string;
  style: FilmStyle;
  story: string;
}> = [
  {
    id: 'lion-mouse',
    title: 'Sher aur Chhote Dost ki Kahani',
    style: 'pixar_3d',
    story:
      'Ek ghane jungle mein ek taqatwar sher sota tha. Ek chhota sa khargosh galti se uske upar kood gaya. Sher gusse mein aaya, magar khargosh ne kaha mujhe chhod do, ek din main aapke kaam aaunga. Kuch dino baad sher shikar ke jaal mein phans gaya. Tabhi wo chhota dost daudkar aaya aur apne tezz daanton se jaal kaat kar sher ko azaad kar diya. Dono hamesha ke liye pakke dost ban gaye.',
  },
  {
    id: 'space-robot',
    title: 'Ayaan aur Space Robot',
    style: 'scifi_neon',
    story:
      'Chhote scientist Ayaan ne apne kamre mein ek pyara sa Robot dost banaya jiska naam Bolt tha. Ek raat aasman se ek toota sitara zameen par gira aur dono spaceship lekar sitare ki madad karne chal pade. Space ke tufaan aur ulkaon ke beech Ayaan aur Bolt ne himmat nahi haari aur sitare ko wapas uske ghar pahuncha diya.',
  },
  {
    id: 'brave-prince',
    title: 'Qile ka Bahadur Shahzada',
    style: 'epic_action',
    story:
      'Ek purane qile par andhere ka saaya chha gaya tha. Bahadur shahzada Zayan apni chamakti talwar aur roshan lantern lekar pahadon ki taraf badha. Raste mein usse ek samajhdar buzurg mile jinhone sachai aur sabr ka raaz bataya. Aakhirkar shahzade ne himmat se mushkil ko haraya aur poore gaon mein phir se roshni aur khushiyan laut aayin.',
  },
  {
    id: 'honest-farmer',
    title: 'Imandar Kisan aur Jheel',
    style: 'desi_folk',
    story:
      'Ek mehnatkash kisan gaon ki nadi ke kinare lakdi kaat raha tha. Achanak uski kulhadi gehre pani mein gir gayi. Woh udaas baitha tha ki nadi se ek roshan shaksiyat nikli aur sone chandi ki kulhadi dikhayi, par imandar kisan ne sirf apni loha ki kulhadi li. Uski imandari se khush hokar usse saara inaam mil gaya.',
  },
];

function detectEnvironment(text: string): SceneEnvironment {
  const q = text.toLowerCase();
  if (/\b(space|rocket|planet|galaxy|star|sitara|chand|moon|mars|alien|spaceship)\b/.test(q)) return 'space';
  if (/\b(fort|qila|jang|battle|castle|army|talwar|warrior)\b/.test(q)) return 'fort';
  if (/\b(palace|mahal|raja|king|queen|shahzada|prince|princess|darbar|throne)\b/.test(q)) return 'palace';
  if (/\b(desert|registan|sand|ret|camel|oont)\b/.test(q)) return 'desert';
  if (/\b(ocean|sea|samundar|nadi|river|jheel|boat|water|pani)\b/.test(q)) return 'ocean';
  if (/\b(mountain|pahad|pahaad|snow|barf|peak)\b/.test(q)) return 'mountains';
  if (/\b(school|class|madrasa|kitab|book|padhai|ustad|teacher)\b/.test(q)) return 'classroom';
  if (/\b(village|gaon|kisan|farmer|khet|jhopdi)\b/.test(q)) return 'village';
  if (/\b(night|raat|dark|andhera|moonlight|chandni)\b/.test(q)) return 'night_stars';
  return 'forest';
}

function detectCharactersFromStory(story: string): FilmCharacter[] {
  const q = story.toLowerCase();
  const picked: FilmCharacter[] = [];

  const add = (char: FilmCharacter) => {
    if (picked.length < 4 && !picked.some((p) => p.archetype === char.archetype)) {
      picked.push(char);
    }
  };

  if (/\b(sher|lion|tiger|baagh)\b/.test(q)) {
    add({
      id: 'char-lion',
      name: 'Shera',
      role: 'Jungle King',
      archetype: 'lion',
      primaryColor: '#D97706',
      accentColor: '#FBBF24',
      skinOrFurColor: '#F59E0B',
      prop: 'crown',
      voiceRole: 'deep',
    });
  }
  if (/\b(khargosh|rabbit|chuha|mouse|bunny)\b/.test(q)) {
    add({
      id: 'char-rabbit',
      name: 'Chintu',
      role: 'Clever Friend',
      archetype: 'rabbit',
      primaryColor: '#4F46E5',
      accentColor: '#F472B6',
      skinOrFurColor: '#F8FAFC',
      prop: 'none',
      voiceRole: 'child',
    });
  }
  if (/\b(robot|ai|machine|bot|bolt)\b/.test(q)) {
    add({
      id: 'char-robot',
      name: 'Bolt-9',
      role: 'Cyber Buddy',
      archetype: 'robot',
      primaryColor: '#0EA5E9',
      accentColor: '#38BDF8',
      skinOrFurColor: '#CBD5E1',
      prop: 'glasses',
      voiceRole: 'male',
    });
  }
  if (/\b(dragon|monster|rakshas)\b/.test(q)) {
    add({
      id: 'char-dragon',
      name: 'Drago',
      role: 'Sky Guardian',
      archetype: 'dragon',
      primaryColor: '#DC2626',
      accentColor: '#F59E0B',
      skinOrFurColor: '#EF4444',
      prop: 'wings',
      voiceRole: 'deep',
    });
  }
  if (/\b(shahzada|prince|shehzada|hero|ayaan|zayan|ali|raj)\b/.test(q)) {
    add({
      id: 'char-prince',
      name: 'Zayan',
      role: 'Brave Hero',
      archetype: 'prince',
      primaryColor: '#4338CA',
      accentColor: '#F59E0B',
      skinOrFurColor: '#F3C6A5',
      prop: 'sword',
      voiceRole: 'male',
    });
  }
  if (/\b(princess|shahzadi|shehzadi|girl|ladki|pari|fairy|sana|aisha|riya)\b/.test(q)) {
    add({
      id: 'char-girl',
      name: 'Aisha',
      role: 'Lead Heroine',
      archetype: 'hero_girl',
      primaryColor: '#DB2777',
      accentColor: '#FDE047',
      skinOrFurColor: '#F5CBA7',
      prop: 'lantern',
      voiceRole: 'female',
    });
  }
  if (/\b(king|badshah|raja|sultan)\b/.test(q)) {
    add({
      id: 'char-king',
      name: 'Badshah',
      role: 'Royal Ruler',
      archetype: 'king',
      primaryColor: '#7C3AED',
      accentColor: '#FBBF24',
      skinOrFurColor: '#E8B896',
      prop: 'crown',
      voiceRole: 'deep',
    });
  }
  if (/\b(kisan|farmer|garib|gareeb|mazdoor)\b/.test(q)) {
    add({
      id: 'char-farmer',
      name: 'Rahim',
      role: 'Honest Kisan',
      archetype: 'farmer',
      primaryColor: '#059669',
      accentColor: '#F59E0B',
      skinOrFurColor: '#DDA983',
      prop: 'lantern',
      voiceRole: 'male',
    });
  }
  if (/\b(buzurg|jadugar|wizard|sage|ustad|teacher|pir|baba)\b/.test(q)) {
    add({
      id: 'char-wizard',
      name: 'Hakim Baba',
      role: 'Wise Mentor',
      archetype: 'wizard',
      primaryColor: '#1D4ED8',
      accentColor: '#FBBF24',
      skinOrFurColor: '#ECC1A1',
      prop: 'staff',
      voiceRole: 'deep',
    });
  }
  if (/\b(bird|chidiya|parrot|eagle|baaz)\b/.test(q)) {
    add({
      id: 'char-bird',
      name: 'Sona',
      role: 'Sky Messenger',
      archetype: 'bird',
      primaryColor: '#0284C7',
      accentColor: '#FACC15',
      skinOrFurColor: '#38BDF8',
      prop: 'none',
      voiceRole: 'female',
    });
  }

  if (picked.length === 0) {
    picked.push({
      id: 'char-hero',
      name: 'Aarav',
      role: 'Lead Hero',
      archetype: 'hero_boy',
      primaryColor: '#4338CA',
      accentColor: '#F59E0B',
      skinOrFurColor: '#F3C6A5',
      prop: 'lantern',
      voiceRole: 'male',
    });
  }
  if (picked.length === 1) {
    picked.push({
      id: 'char-companion',
      name: 'Noor',
      role: 'Loyal Companion',
      archetype: 'hero_girl',
      primaryColor: '#059669',
      accentColor: '#FDE047',
      skinOrFurColor: '#F5CBA7',
      prop: 'book',
      voiceRole: 'female',
    });
  }
  return picked;
}

export function generateOfflineFilmProject(
  storyInput: string,
  options?: {
    style?: FilmStyle;
    aspectRatio?: '16:9' | '9:16';
    language?: 'hinglish' | 'hindi' | 'urdu' | 'english';
  }
): AnimatedFilmProject {
  const cleanStory = storyInput.trim() || SAMPLE_FILM_STORIES[0].story;
  const style = options?.style || 'pixar_3d';
  const aspectRatio = options?.aspectRatio || '16:9';
  const language = options?.language || 'hinglish';
  const characters = detectCharactersFromStory(cleanStory);
  const baseEnv = detectEnvironment(cleanStory);

  const rawSentences = cleanStory
    .split(/[.!?।\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 4);

  const beatCount = Math.min(6, Math.max(4, rawSentences.length || 5));
  const groupedBeats: string[] = [];
  if (rawSentences.length <= beatCount) {
    for (let i = 0; i < beatCount; i++) {
      groupedBeats.push(
        rawSentences[i] ||
          (i === beatCount - 1
            ? 'Aakhirkar sachai aur dosti ki jeet hui aur sab khush ho gaye.'
            : 'Kahani ka safar aage badha aur naya mod aaya.')
      );
    }
  } else {
    const chunkSize = Math.ceil(rawSentences.length / beatCount);
    for (let i = 0; i < beatCount; i++) {
      const slice = rawSentences.slice(i * chunkSize, (i + 1) * chunkSize);
      if (slice.length) groupedBeats.push(slice.join('. '));
    }
  }

  const cameraCycle: CameraMotion[] = [
    'wide_establishing',
    'zoom_in',
    'pan_right',
    'dolly_hero',
    'action_shake',
    'zoom_out',
  ];
  const lightingCycle: SceneLighting[] = [
    'golden_hour',
    'daylight',
    'sunset',
    'moonlight',
    'aurora',
    'golden_hour',
  ];
  const particleCycle: ParticleEffect[] = [
    'fireflies',
    'sparkles',
    'dust',
    'stars',
    'petals',
    'sparkles',
  ];

  const scenes: FilmScene[] = groupedBeats.map((beat, idx) => {
    const isLast = idx === groupedBeats.length - 1;
    const isMiddle = idx === Math.floor(groupedBeats.length / 2);
    const sceneEnv = detectEnvironment(beat) !== 'forest' ? detectEnvironment(beat) : baseEnv;
    const leadChar = characters[0];
    const secondChar = characters[1] || characters[0];
    const speaker = idx % 2 === 0 ? leadChar : secondChar;

    let dialogueText = `"Hum himmat nahi haarenge, saath milkar raasta nikalenge!"`;
    if (idx === 0) {
      dialogueText = `"Chalo, aaj ek naya safar shuru karte hain!"`;
    } else if (isMiddle) {
      dialogueText = `"Yeh mushkil waqt hai, par samajhdari se sab theek hoga!"`;
    } else if (isLast) {
      dialogueText = `"Sachai, dosti aur himmat ki hamesha jeet hoti hai!"`;
    }

    const actors = characters.slice(0, 3).map((ch, cIdx) => ({
      characterId: ch.id,
      xPct: cIdx === 0 ? 32 : cIdx === 1 ? 66 : 50,
      scale: cIdx === 0 ? 1.05 : 0.96,
      facing: (cIdx === 1 ? 'left' : 'right') as 'left' | 'right',
      action: (isLast
        ? 'hero_pose'
        : isMiddle
          ? idx % 2 === 0
            ? 'jump'
            : 'fight'
          : cIdx === (idx % 2)
            ? 'talk'
            : 'walk') as FilmScene['actors'][number]['action'],
      emotion: (isLast
        ? 'happy'
        : isMiddle
          ? 'determined'
          : idx === 0
            ? 'happy'
            : 'wise') as FilmScene['actors'][number]['emotion'],
    }));

    return {
      id: `scene-${idx + 1}`,
      title: isLast ? 'Happy Ending' : idx === 0 ? 'Kahani ki Shuruaat' : `Scene ${idx + 1}`,
      environment: sceneEnv,
      lighting: lightingCycle[idx % lightingCycle.length],
      camera: cameraCycle[idx % cameraCycle.length],
      particles: style === 'scifi_neon' ? 'sparkles' : particleCycle[idx % particleCycle.length],
      durationSec: 6,
      narration: beat.endsWith('.') || beat.endsWith('।') ? beat : `${beat}.`,
      dialogueSpeakerId: speaker.id,
      dialogueText,
      captionText: beat.slice(0, 120),
      actors,
    };
  });

  const firstWords = cleanStory.split(/\s+/).slice(0, 5).join(' ');
  return {
    id: `film-${Date.now()}`,
    title: firstWords.length > 4 ? `${firstWords}...` : 'Smart Zone Animated Film',
    subtitle: `${characters.map((c) => c.name).join(' & ')} — Animated Edition`,
    moralOrTagline: 'Himmat, Imandari aur Dosti hamesha jeetati hai.',
    storyText: cleanStory,
    style,
    aspectRatio,
    language,
    musicMood: style === 'epic_action' ? 'heroic' : style === 'scifi_neon' ? 'magical' : 'adventure',
    characters,
    scenes,
    createdAt: new Date().toLocaleDateString(),
  };
}

export function applyOfflineStoryEdit(
  project: AnimatedFilmProject,
  editInstruction: string
): AnimatedFilmProject {
  const q = editInstruction.toLowerCase();
  const next: AnimatedFilmProject = {
    ...project,
    characters: [...project.characters],
    scenes: project.scenes.map((s) => ({ ...s, actors: s.actors.map((a) => ({ ...a })) })),
  };

  if (/\b(barish|rain|tufan|storm)\b/.test(q)) {
    next.scenes = next.scenes.map((s) => ({ ...s, particles: 'rain', lighting: 'storm' }));
  } else if (/\b(barf|snow|winter|thandi)\b/.test(q)) {
    next.scenes = next.scenes.map((s) => ({ ...s, particles: 'snow', environment: 'mountains' }));
  } else if (/\b(raat|night|chand|stars|sitare)\b/.test(q)) {
    next.scenes = next.scenes.map((s) => ({ ...s, lighting: 'moonlight', particles: 'stars' }));
  } else if (/\b(sham|sunset|golden|shaam)\b/.test(q)) {
    next.scenes = next.scenes.map((s) => ({ ...s, lighting: 'golden_hour', particles: 'fireflies' }));
  }

  if (/\b(fight|jang|action|battle)\b/.test(q)) {
    next.scenes = next.scenes.map((s, idx) =>
      idx === Math.floor(next.scenes.length / 2)
        ? {
            ...s,
            camera: 'action_shake',
            actors: s.actors.map((a) => ({ ...a, action: 'fight', emotion: 'determined' })),
          }
        : s
    );
  }
  if (/\b(dance|khushi|celebration|party)\b/.test(q)) {
    const lastIdx = next.scenes.length - 1;
    if (lastIdx >= 0) {
      next.scenes[lastIdx] = {
        ...next.scenes[lastIdx],
        particles: 'petals',
        actors: next.scenes[lastIdx].actors.map((a) => ({
          ...a,
          action: 'dance',
          emotion: 'happy',
        })),
      };
    }
  }

  const newChars = detectCharactersFromStory(editInstruction);
  for (const nc of newChars) {
    if (!next.characters.some((c) => c.archetype === nc.archetype) && next.characters.length < 5) {
      next.characters.push(nc);
      next.scenes = next.scenes.map((s) => ({
        ...s,
        actors:
          s.actors.length < 4
            ? [
                ...s.actors,
                {
                  characterId: nc.id,
                  xPct: 76,
                  scale: 0.95,
                  facing: 'left',
                  action: 'hero_pose',
                  emotion: 'happy',
                },
              ]
            : s.actors,
      }));
    }
  }

  return next;
}

// =========================================================================
// CINEMATIC WEB AUDIO SCORE SYNTHESIZER (Works Online & Offline + Video Export)
// =========================================================================
export class FilmScoreEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private isRunning = false;
  private currentMood: FilmMusicMood = 'adventure';

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.masterGain.connect(this.ctx.destination);
      this.streamDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.streamDest);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.streamDest ? this.streamDest.stream : null;
  }

  public getContext(): AudioContext {
    return this.ensureContext();
  }

  public getMasterGain(): GainNode | null {
    this.ensureContext();
    return this.masterGain;
  }

  public setMuted(muted: boolean) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.08);
    }
  }

  public start(mood: FilmMusicMood) {
    this.currentMood = mood;
    const ctx = this.ensureContext();
    if (this.isRunning) return;
    this.isRunning = true;
    this.step = 0;

    const scales: Record<FilmMusicMood, number[]> = {
      adventure: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25], // C major pentatonic warm
      heroic: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0], // A minor heroic
      emotional: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88], // Warm poignant
      magical: [261.63, 311.13, 392.0, 466.16, 523.25, 622.25], // Ethereal celesta
      calm: [220.0, 246.94, 293.66, 329.63, 392.0, 440.0], // Gentle flute/harp
    };

    const tick = () => {
      if (!this.isRunning || !this.ctx || !this.masterGain) return;
      const now = ctx.currentTime;
      const notes = scales[this.currentMood] || scales.adventure;
      const idx = (this.step * 2 + (this.step % 3)) % notes.length;
      const freq = notes[idx];

      // Warm bell/pluck lead note
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = this.currentMood === 'heroic' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.6);

      // Soft warm bass pad every 4th beat
      if (this.step % 4 === 0) {
        const bass = ctx.createOscillator();
        const bg = ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(notes[0] / 2, now);
        bg.gain.setValueAtTime(0.001, now);
        bg.gain.linearRampToValueAtTime(0.16, now + 0.15);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
        bass.connect(bg);
        bg.connect(this.masterGain);
        bass.start(now);
        bass.stop(now + 1.55);
      }

      this.step += 1;
    };

    tick();
    this.timerId = window.setInterval(tick, 480);
  }

  public stop() {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
