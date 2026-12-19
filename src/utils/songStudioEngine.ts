import { GeneratedSongPlan, SongGenreStyle } from '../types';

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const SCALE_INTERVALS: Record<GeneratedSongPlan['scaleType'], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 4, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getScaleMidi(
  keyRoot: string,
  scaleType: GeneratedSongPlan['scaleType'],
  degree: number,
  baseOctave = 4
): number {
  const rootSemi = NOTE_SEMITONES[keyRoot] ?? 2; // Default D
  const intervals = SCALE_INTERVALS[scaleType] || SCALE_INTERVALS.minor;
  const len = intervals.length;
  const octaveOffset = Math.floor(degree / len);
  const idx = ((degree % len) + len) % len;
  return (baseOctave + 1 + octaveOffset) * 12 + rootSemi + intervals[idx];
}

function parseChordMidis(chordSymbol: string, fallbackRoot: string): number[] {
  const m = chordSymbol.trim().match(/^([A-G][#b]?)(.*)$/i);
  const rawRoot = m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : fallbackRoot;
  const rootSemi = NOTE_SEMITONES[rawRoot] ?? NOTE_SEMITONES[fallbackRoot] ?? 2;
  const suffix = (m?.[2] || '').toLowerCase();

  const isMinor = suffix.startsWith('m') && !suffix.startsWith('maj');
  const isDim = suffix.includes('dim');
  const has7 = suffix.includes('7');

  const baseMidi = 48 + rootSemi; // Octave 3 root
  const third = isMinor || isDim ? 3 : 4;
  const fifth = isDim ? 6 : 7;
  const notes = [baseMidi, baseMidi + third, baseMidi + fifth];
  if (has7) {
    notes.push(baseMidi + (suffix.includes('maj7') ? 11 : 10));
  }
  return notes;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function createRoomReverbBuffer(ctx: BaseAudioContext, durationSec = 1.4, decay = 2.6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const len = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, len, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return impulse;
}

function scheduleKick(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  punchFreq = 135,
  endFreq = 44,
  gainAmount = 0.65
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(punchFreq, time);
  osc.frequency.exponentialRampToValueAtTime(endFreq, time + 0.14);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(gainAmount, time + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.3);
}

function scheduleSnareOrClap(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  isClap: boolean,
  gainAmount = 0.28
): void {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(isClap ? 1550 : 2100, time);
  filter.Q.setValueAtTime(isClap ? 1.4 : 0.9, time);

  const ng = ctx.createGain();
  if (isClap) {
    ng.gain.setValueAtTime(0.0001, time);
    ng.gain.linearRampToValueAtTime(gainAmount, time + 0.006);
    ng.gain.linearRampToValueAtTime(gainAmount * 0.45, time + 0.022);
    ng.gain.linearRampToValueAtTime(gainAmount * 0.9, time + 0.036);
    ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);
  } else {
    ng.gain.setValueAtTime(gainAmount, time);
    ng.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
  }

  noise.connect(filter);
  filter.connect(ng);
  ng.connect(dest);
  noise.start(time);
  noise.stop(time + 0.22);

  if (!isClap) {
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.08);
    bg.gain.setValueAtTime(gainAmount * 0.65, time);
    bg.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
    body.connect(bg);
    bg.connect(dest);
    body.start(time);
    body.stop(time + 0.11);
  }
}

function scheduleHat(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  time: number,
  open = false,
  gainAmount = 0.09
): void {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(6800, time);

  const g = ctx.createGain();
  const dur = open ? 0.18 : 0.05;
  g.gain.setValueAtTime(gainAmount, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  noise.connect(hp);
  hp.connect(g);
  g.connect(dest);
  noise.start(time);
  noise.stop(time + dur + 0.02);
}

function scheduleDholakHit(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  highStroke: boolean,
  gainAmount = 0.34
): void {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  if (highStroke) {
    osc.frequency.setValueAtTime(420, time);
    osc.frequency.exponentialRampToValueAtTime(275, time + 0.09);
  } else {
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(88, time + 0.16);
  }
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gainAmount, time + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, time + (highStroke ? 0.11 : 0.22));
  osc.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + 0.24);
}

function scheduleBassNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  freq: number,
  dur: number,
  gainAmount = 0.26
): void {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(340, time);
  filter.frequency.exponentialRampToValueAtTime(180, time + dur);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gainAmount, time + 0.015);
  g.gain.setValueAtTime(gainAmount * 0.8, time + Math.max(0.02, dur - 0.04));
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(filter);
  filter.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function scheduleChordPad(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  midis: number[],
  dur: number,
  gainAmount = 0.085
): void {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1450, time);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(gainAmount, time + Math.min(0.35, dur * 0.25));
  env.gain.setValueAtTime(gainAmount * 0.88, time + Math.max(0.1, dur - 0.35));
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  filter.connect(env);
  env.connect(dest);

  for (const midi of midis) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);
    osc.detune.setValueAtTime((Math.random() - 0.5) * 10, time);
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }
}

function schedulePluckOrLead(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  time: number,
  freq: number,
  dur: number,
  style: SongGenreStyle,
  gainAmount: number
): void {
  const osc = ctx.createOscillator();
  const subOsc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();

  const isFluteOrSoft = style === 'bollywood_romantic' || style === 'lofi_chill';
  osc.type = isFluteOrSoft ? 'sine' : 'triangle';
  subOsc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  subOsc.frequency.setValueAtTime(freq * 2, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isFluteOrSoft ? 2200 : 3400, time);
  filter.frequency.exponentialRampToValueAtTime(900, time + dur);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gainAmount, time + (isFluteOrSoft ? 0.04 : 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.22, time);

  osc.connect(filter);
  subOsc.connect(subGain);
  subGain.connect(filter);
  filter.connect(g);
  g.connect(dest);

  osc.start(time);
  subOsc.start(time);
  osc.stop(time + dur + 0.02);
  subOsc.stop(time + dur + 0.02);
}

function encodeAudioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export interface SynthesizedSongResult {
  audioBlob: Blob;
  audioUrl: string;
  durationMs: number;
  durationText: string;
}

export async function renderSongStudioMix(
  plan: GeneratedSongPlan,
  mixOptions?: { vocalLevel?: number; musicLevel?: number }
): Promise<SynthesizedSongResult> {
  const vocalLevel = mixOptions?.vocalLevel ?? 1.05;
  const musicLevel = mixOptions?.musicLevel ?? 0.72;

  const sampleRate = 44100;
  const beatSec = 60 / Math.max(66, Math.min(148, plan.bpm || 100));
  const barSec = beatSec * 4;

  // Decode vocal WAV if present
  let vocalBuffer: AudioBuffer | null = null;
  if (plan.vocalAudioBase64) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const tempCtx = new AudioCtx();
    try {
      const rawBuf = base64ToArrayBuffer(plan.vocalAudioBase64);
      vocalBuffer = await tempCtx.decodeAudioData(rawBuf);
    } finally {
      await tempCtx.close().catch(() => {});
    }
  }

  // 2-bar musical intro (around 3.5s - 5s) + vocal length + 2-bar outro
  const introBars = 2;
  const introStartVocalSec = introBars * barSec;
  const minTrackBars = 8;
  const rawTotalSec = vocalBuffer
    ? introStartVocalSec + vocalBuffer.duration + barSec * 1.5
    : barSec * minTrackBars;
  const totalBars = Math.max(minTrackBars, Math.ceil(rawTotalSec / barSec));
  const totalDurationSec = totalBars * barSec;

  const offlineCtx = new OfflineAudioContext(
    2,
    Math.ceil(totalDurationSec * sampleRate),
    sampleRate
  );

  // Master compressor -> destination
  const masterComp = offlineCtx.createDynamicsCompressor();
  masterComp.threshold.setValueAtTime(-10, 0);
  masterComp.knee.setValueAtTime(16, 0);
  masterComp.ratio.setValueAtTime(3.2, 0);
  masterComp.attack.setValueAtTime(0.006, 0);
  masterComp.release.setValueAtTime(0.18, 0);
  masterComp.connect(offlineCtx.destination);

  // Studio reverb send
  const reverb = offlineCtx.createConvolver();
  reverb.buffer = createRoomReverbBuffer(offlineCtx, 1.35, 2.8);
  const reverbGain = offlineCtx.createGain();
  reverbGain.gain.setValueAtTime(0.19, 0);
  reverb.connect(reverbGain);
  reverbGain.connect(masterComp);

  // Instrumental bus
  const musicBus = offlineCtx.createGain();
  musicBus.gain.setValueAtTime(musicLevel, 0);
  musicBus.connect(masterComp);
  musicBus.connect(reverb);

  // Shared noise buffer for drums
  const noiseBuf = createNoiseBuffer(offlineCtx, 0.35);

  // Schedule multi-bar instrumental arrangement
  const chords = plan.chords.length >= 4 ? plan.chords : ['Dm', 'Bb', 'F', 'C'];
  const melodyDegs = plan.melodyDegrees.length > 0 ? plan.melodyDegrees : [0, 2, 4, 2, 5, 4, 2, 0];
  const bassDegs = plan.bassDegrees.length > 0 ? plan.bassDegrees : [0, 0, 5, 5];

  const vocalEndSec = vocalBuffer ? introStartVocalSec + vocalBuffer.duration : 0;

  for (let bar = 0; bar < totalBars; bar++) {
    const barTime = bar * barSec;
    const chordSym = chords[bar % chords.length];
    const chordMidis = parseChordMidis(chordSym, plan.keyRoot);
    const rootMidi = chordMidis[0] - 12; // bass octave

    const isVocalSinging = Boolean(
      vocalBuffer && barTime >= introStartVocalSec - 0.1 && barTime < vocalEndSec
    );
    const isIntroOrOutro = bar < introBars || bar >= totalBars - 2;

    // 1. Lush Chord Pad every bar
    scheduleChordPad(
      offlineCtx,
      musicBus,
      barTime,
      chordMidis,
      barSec * 0.98,
      isVocalSinging ? 0.068 : 0.095
    );

    // 2. Gentle Fade-out on last bar
    if (bar === totalBars - 1) {
      musicBus.gain.setValueAtTime(musicLevel, barTime);
      musicBus.gain.linearRampToValueAtTime(0.02, barTime + barSec);
    }

    // 3. 16-step beat + arpeggio + bass + melody per bar
    const stepSec = beatSec / 4; // 16th note
    for (let step = 0; step < 16; step++) {
      const t = barTime + step * stepSec;

      // Percussion Groove by Genre
      if (plan.genreStyle === 'punjabi_beat') {
        if (step === 0 || step === 6 || step === 10) scheduleKick(offlineCtx, musicBus, t, 145, 48, 0.62);
        if (step === 4 || step === 12) scheduleSnareOrClap(offlineCtx, musicBus, noiseBuf, t, true, 0.28);
        if (step === 2 || step === 8 || step === 14) scheduleDholakHit(offlineCtx, musicBus, t, step !== 8, 0.32);
        if (step % 2 === 0) scheduleHat(offlineCtx, musicBus, noiseBuf, t, step === 14, 0.075);
      } else if (plan.genreStyle === 'sufi_qawwali') {
        if (step === 0 || step === 8) scheduleDholakHit(offlineCtx, musicBus, t, false, 0.38);
        if (step === 4 || step === 12 || step === 14) scheduleSnareOrClap(offlineCtx, musicBus, noiseBuf, t, true, 0.3);
        if (step % 4 === 2) scheduleDholakHit(offlineCtx, musicBus, t, true, 0.25);
      } else if (plan.genreStyle === 'hiphop_rap') {
        if (step === 0 || step === 7 || step === 10) scheduleKick(offlineCtx, musicBus, t, 120, 36, 0.72);
        if (step === 4 || step === 12) scheduleSnareOrClap(offlineCtx, musicBus, noiseBuf, t, false, 0.32);
        scheduleHat(offlineCtx, musicBus, noiseBuf, t, step === 14, step % 2 === 0 ? 0.08 : 0.045);
      } else if (plan.genreStyle === 'lofi_chill') {
        if (step === 0 || step === 10) scheduleKick(offlineCtx, musicBus, t, 105, 45, 0.48);
        if (step === 4 || step === 12) scheduleSnareOrClap(offlineCtx, musicBus, noiseBuf, t, false, 0.16);
        if (step % 2 === 0) scheduleHat(offlineCtx, musicBus, noiseBuf, t, false, 0.05);
      } else if (plan.genreStyle === 'upbeat_pop' || plan.genreStyle === 'retro_90s') {
        if (step % 4 === 0) scheduleKick(offlineCtx, musicBus, t, 140, 48, 0.6);
        if (step === 4 || step === 12) scheduleSnareOrClap(offlineCtx, musicBus, noiseBuf, t, false, 0.28);
        if (step % 2 === 0) scheduleHat(offlineCtx, musicBus, noiseBuf, t, step % 4 === 2, 0.085);
      } else {
        // bollywood_romantic
        if (step === 0 || step === 6 || step === 8) scheduleKick(offlineCtx, musicBus, t, 118, 44, 0.52);
        if (step === 4 || step === 12) scheduleSnareOrClap(offlineCtx, musicBus, noiseBuf, t, true, 0.19);
        if (step % 2 === 0) scheduleHat(offlineCtx, musicBus, noiseBuf, t, false, 0.055);
      }

      // Bass on every 8th note (even steps)
      if (step % 2 === 0) {
        const bassIdx = (step / 2) % bassDegs.length;
        const bassDegree = bassDegs[bassIdx];
        const useChordRoot = step === 0 || step === 8;
        const bassFreq = useChordRoot
          ? midiToFreq(rootMidi)
          : midiToFreq(getScaleMidi(plan.keyRoot, plan.scaleType, bassDegree, 2));
        if (step === 0 || step === 6 || step === 8 || step === 12) {
          scheduleBassNote(offlineCtx, musicBus, t, bassFreq, stepSec * 1.9, 0.25);
        }
      }

      // Guitar/Santoor Arpeggio on 8th notes
      if (step % 2 === 0) {
        const chordTone = chordMidis[(step / 2) % chordMidis.length] + 12;
        schedulePluckOrLead(
          offlineCtx,
          musicBus,
          t,
          midiToFreq(chordTone),
          stepSec * 1.8,
          plan.genreStyle,
          isVocalSinging ? 0.045 : 0.075
        );
      }

      // Lead Melody motif (prominent during Intro/Outro, subtle supportive accompaniment during vocals)
      if (step % 2 === 0) {
        const degIdx = (bar * 8 + step / 2) % melodyDegs.length;
        const deg = melodyDegs[degIdx];
        if (deg >= 0) {
          const leadMidi = getScaleMidi(plan.keyRoot, plan.scaleType, deg, 5);
          schedulePluckOrLead(
            offlineCtx,
            musicBus,
            t,
            midiToFreq(leadMidi),
            stepSec * 2.2,
            plan.genreStyle,
            isIntroOrOutro ? 0.16 : 0.052
          );
        }
      }
    }
  }

  // Schedule AI Vocals cleanly after Intro
  if (vocalBuffer) {
    const vocalSrc = offlineCtx.createBufferSource();
    vocalSrc.buffer = vocalBuffer;

    const vocalHp = offlineCtx.createBiquadFilter();
    vocalHp.type = 'highpass';
    vocalHp.frequency.setValueAtTime(110, 0);

    const vocalPresence = offlineCtx.createBiquadFilter();
    vocalPresence.type = 'peaking';
    vocalPresence.frequency.setValueAtTime(3100, 0);
    vocalPresence.Q.setValueAtTime(1.1, 0);
    vocalPresence.gain.setValueAtTime(3.2, 0);

    const vocalGain = offlineCtx.createGain();
    vocalGain.gain.setValueAtTime(vocalLevel, 0);

    const vocalWet = offlineCtx.createGain();
    vocalWet.gain.setValueAtTime(0.22, 0);

    vocalSrc.connect(vocalHp);
    vocalHp.connect(vocalPresence);
    vocalPresence.connect(vocalGain);
    vocalGain.connect(masterComp);
    vocalGain.connect(vocalWet);
    vocalWet.connect(reverb);

    vocalSrc.start(introStartVocalSec);
  }

  const renderedBuffer = await offlineCtx.startRendering();
  const audioBlob = encodeAudioBufferToWavBlob(renderedBuffer);
  const audioUrl = URL.createObjectURL(audioBlob);
  const durationMs = Math.round(renderedBuffer.duration * 1000);
  const totalSec = Math.floor(durationMs / 1000);
  const durationText = `${Math.floor(totalSec / 60)}:${(totalSec % 60).toString().padStart(2, '0')}`;

  return {
    audioBlob,
    audioUrl,
    durationMs,
    durationText,
  };
}

export function buildOfflineSongPlan(opts: {
  referenceSong: string;
  topic: string;
  language: string;
  voiceMode: 'male' | 'female' | 'duet';
}): GeneratedSongPlan {
  const ref = opts.referenceSong.trim() || 'Bollywood Acoustic Groove';
  const refLower = ref.toLowerCase();

  let genreStyle: SongGenreStyle = 'bollywood_romantic';
  let bpm = 98;
  let keyRoot = 'D';
  let scaleType: GeneratedSongPlan['scaleType'] = 'minor';
  let chords = ['Dm', 'Bb', 'F', 'C'];

  if (/\b(punjabi|bhangra|sidhu|diljit|moose|ap dhillon)\b/.test(refLower)) {
    genreStyle = 'punjabi_beat';
    bpm = 104;
    keyRoot = 'G';
    scaleType = 'mixolydian';
    chords = ['Gm', 'F', 'Eb', 'Dm'];
  } else if (/\b(qawwali|sufi|nusrat|kun faya|khwaja|pasoori)\b/.test(refLower)) {
    genreStyle = 'sufi_qawwali';
    bpm = 96;
    keyRoot = 'E';
    scaleType = 'phrygian';
    chords = ['Em', 'F', 'G', 'Em'];
  } else if (/\b(lofi|chill|sad|tum hi ho|channa)\b/.test(refLower)) {
    genreStyle = 'lofi_chill';
    bpm = 82;
    keyRoot = 'A';
    scaleType = 'minor';
    chords = ['Am', 'F', 'C', 'G'];
  } else if (/\b(rap|hip|hiphop|trap|divine|eminem)\b/.test(refLower)) {
    genreStyle = 'hiphop_rap';
    bpm = 94;
    keyRoot = 'C';
    scaleType = 'minor';
    chords = ['Cm', 'Ab', 'Eb', 'G'];
  } else if (/\b(pop|dance|party|shape|kesariya)\b/.test(refLower)) {
    genreStyle = 'upbeat_pop';
    bpm = 112;
    keyRoot = 'C';
    scaleType = 'major';
    chords = ['C', 'G', 'Am', 'F'];
  }

  return {
    id: `ai-song-offline-${Date.now()}`,
    title: `${opts.topic} (${ref} Vibe)`,
    referenceSong: ref,
    topic: opts.topic,
    language: opts.language,
    voiceMode: opts.voiceMode,
    styleSummary: `Offline Tune Blueprint inspired by ${ref} · ${bpm} BPM · ${keyRoot} ${scaleType}`,
    bpm,
    keyRoot,
    scaleType,
    genreStyle,
    chords,
    melodyDegrees: [0, 2, 4, 5, 4, 2, 3, 2, 0, 2, 4, 6, 5, 4, 2, 0],
    bassDegrees: [0, 0, 5, 5, 3, 3, 4, 4],
    vocalStylePrompt: 'Instrumental Offline Studio Track',
    sections: [
      {
        sectionName: 'Mukhda (Chorus)',
        lines: [
          `${opts.topic} ki yeh dhun dil mein bajti rahe,`,
          `${ref} jaise sur har pal sajti rahe,`,
          `Har saans mein nayi umeed ka ujala ho,`,
          `Saath chale hum jab tak zindagi ki galiyan khilti rahein.`,
        ],
      },
      {
        sectionName: 'Antara (Verse)',
        lines: [
          `Khwabon ke raaste par kadam badhte gaye,`,
          `Khushiyon ke geet hawaon mein bikhar gaye.`,
        ],
      },
    ],
    vocalWarning:
      'Offline Mode mein full Instrumental Tune & Chords synthesize kiye gaye hain. AI Singer Vocals ke liye Online Program chunein.',
    createdAt: new Date().toISOString(),
  };
}
