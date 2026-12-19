import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  isFirestorePermissionError,
  OperationType,
} from '../firebase';
import type { ReminderItem, ReminderRepeat, ReminderStatus } from '../types';

// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const REMINDER_COLLECTION = 'reminders';
export const REMINDER_STORAGE_KEY = 'smart_zone_reminders_v1';
export const REMINDER_UPDATED_EVENT = 'smart-zone-reminders-updated';
export const REMINDER_TITLE_MAX = 140;
export const REMINDER_NOTE_MAX = 300;
export const REMINDER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
export const REMINDER_EPOCH_MIN = 1577836800000;
export const REMINDER_EPOCH_MAX = 4102444800000;
export const REMINDER_MAX_SNOOZE = 50;
export const REMINDER_MAX_ITEMS = 100;

export function generateReminderId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `rem-${Date.now().toString(36)}-${rand}`;
}

export function clampEpochMs(ms: number): number {
  const rounded = Math.round(Number.isFinite(ms) ? ms : Date.now() + 15 * 60_000);
  return Math.max(REMINDER_EPOCH_MIN, Math.min(REMINDER_EPOCH_MAX, rounded));
}

export function sanitizeReminderItem(raw: unknown): ReminderItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && REMINDER_ID_PATTERN.test(obj.id) ? obj.id : generateReminderId();
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, REMINDER_TITLE_MAX) : '';
  if (!title) return null;
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, REMINDER_NOTE_MAX) : '';
  const dueAtMs = clampEpochMs(Number(obj.dueAtMs));
  const repeat: ReminderRepeat =
    obj.repeat === 'daily' || obj.repeat === 'weekly' ? obj.repeat : 'none';
  const status: ReminderStatus =
    obj.status === 'done' || obj.status === 'snoozed' ? obj.status : 'pending';
  const snoozeCount = Math.max(
    0,
    Math.min(REMINDER_MAX_SNOOZE, Math.round(Number(obj.snoozeCount) || 0))
  );
  const soundEnabled = obj.soundEnabled !== false;
  const voiceEnabled = obj.voiceEnabled !== false;
  const completedAtMs = status === 'done' ? clampEpochMs(Number(obj.completedAtMs) || Date.now()) : 0;
  const createdAtMs = clampEpochMs(Number(obj.createdAtMs) || Date.now());
  const updatedAtMs = clampEpochMs(Number(obj.updatedAtMs) || createdAtMs);
  const syncedToCloud = obj.syncedToCloud === true;
  return {
    id,
    title,
    note,
    dueAtMs,
    repeat,
    status,
    snoozeCount,
    soundEnabled,
    voiceEnabled,
    completedAtMs,
    createdAtMs,
    updatedAtMs,
    syncedToCloud,
  };
}

export function loadLocalReminders(): ReminderItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => sanitizeReminderItem(item))
      .filter((item): item is ReminderItem => item !== null)
      .slice(0, REMINDER_MAX_ITEMS);
  } catch {
    return [];
  }
}

export function saveLocalReminders(items: ReminderItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      REMINDER_STORAGE_KEY,
      JSON.stringify(items.slice(0, REMINDER_MAX_ITEMS))
    );
    window.dispatchEvent(new CustomEvent(REMINDER_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function sortReminders(items: ReminderItem[], nowMs: number): ReminderItem[] {
  return [...items].sort((a, b) => {
    const aDone = a.status === 'done' ? 1 : 0;
    const bDone = b.status === 'done' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    if (aDone === 1) return (b.completedAtMs || b.updatedAtMs) - (a.completedAtMs || a.updatedAtMs);
    const aDue = a.dueAtMs <= nowMs ? 0 : 1;
    const bDue = b.dueAtMs <= nowMs ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;
    return a.dueAtMs - b.dueAtMs;
  });
}

// Exact Hinglish reminder message copy matching user prompt
export function getPreTimeMessage(title: string): string {
  const clean = title.trim();
  return `Tumhe "${clean}" karna hai`;
}

export function getDueAlarmQuestion(title: string): string {
  const clean = title.trim();
  return `Kya tumne "${clean}" kiya?`;
}

export function getDoneMessage(title: string): string {
  const clean = title.trim();
  return `"${clean}" kar liya gaya`;
}

export function formatReminderTime(dueAtMs: number, nowMs: number): string {
  const due = new Date(dueAtMs);
  const now = new Date(nowMs);
  const timeStr = due.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(due, now)) return `Aaj, ${timeStr}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(due, tomorrow)) return `Kal, ${timeStr}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(due, yesterday)) return `Kal (pichla), ${timeStr}`;

  const dateStr = due.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr}, ${timeStr}`;
}

export function formatCountdown(dueAtMs: number, nowMs: number, compact = false): string {
  const diffSec = Math.round((dueAtMs - nowMs) / 1000);
  if (diffSec <= 0) {
    const lateSec = Math.abs(diffSec);
    if (lateSec < 30) return compact ? 'Abhi' : 'Abhi time hua';
    const lateMin = Math.floor(lateSec / 60);
    if (lateMin < 60) return compact ? `+${lateMin}m` : `${lateMin} min late`;
    const lateHr = Math.floor(lateMin / 60);
    if (lateHr < 24) return compact ? `+${lateHr}h` : `${lateHr} gh ${lateMin % 60}m late`;
    const lateDays = Math.floor(lateHr / 24);
    return compact ? `+${lateDays}d` : `${lateDays} din late`;
  }

  if (diffSec < 60) return compact ? `${diffSec}s` : `${diffSec}s baaki`;
  const totalMin = Math.floor(diffSec / 60);
  const remSec = diffSec % 60;
  if (totalMin < 60) {
    if (compact) return `${totalMin}m`;
    return `${totalMin} min ${String(remSec).padStart(2, '0')}s baaki`;
  }
  const totalHr = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  if (totalHr < 24) {
    if (compact) return `${totalHr}h ${remMin}m`;
    return remMin > 0 ? `${totalHr} gh ${remMin} min baaki` : `${totalHr} gh baaki`;
  }
  const days = Math.floor(totalHr / 24);
  const remHr = totalHr % 24;
  if (compact) return `${days}d`;
  return remHr > 0 ? `${days} din ${remHr} gh baaki` : `${days} din baaki`;
}

export function formatDatetimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getNextRepeatEpochMs(dueAtMs: number, repeat: ReminderRepeat, nowMs: number): number | null {
  if (repeat === 'none') return null;
  const stepMs = repeat === 'daily' ? 24 * 60 * 60_000 : 7 * 24 * 60 * 60_000;
  let next = dueAtMs + stepMs;
  while (next <= nowMs + 60_000) {
    next += stepMs;
  }
  return clampEpochMs(next);
}

// Parse natural Hinglish / English reminder phrases (used by Chat & Voice router)
export interface ParsedReminderInput {
  title: string;
  dueAtMs: number | null;
  repeat: ReminderRepeat;
}

export function parseReminderCommand(raw: string, nowMs = Date.now()): ParsedReminderInput {
  let text = raw
    .replace(/^(hassaan|smart zone)\s*,?\s*/i, '')
    .trim();

  let repeat: ReminderRepeat = 'none';
  if (/\b(roz|rozana|daily|har roz|har din|every day|everyday)\b/i.test(text)) {
    repeat = 'daily';
    text = text.replace(/\b(roz|rozana|daily|har roz|har din|every day|everyday)\b/gi, ' ');
  } else if (/\b(weekly|har hafte|every week|haftewar)\b/i.test(text)) {
    repeat = 'weekly';
    text = text.replace(/\b(weekly|har hafte|every week|haftewar)\b/gi, ' ');
  }

  let dueAtMs: number | null = null;
  let dayOffset = 0;
  if (/\b(parso|parson|day after tomorrow)\b/i.test(text)) {
    dayOffset = 2;
    text = text.replace(/\b(parso|parson|day after tomorrow)\b/gi, ' ');
  } else if (/\b(kal|tomorrow)\b/i.test(text)) {
    dayOffset = 1;
    text = text.replace(/\b(kal|tomorrow)\b/gi, ' ');
  } else if (/\b(aaj|today)\b/i.test(text)) {
    text = text.replace(/\b(aaj|today)\b/gi, ' ');
  }

  // Relative durations: "5 min baad", "in 10 minutes", "2 ghante baad", "30 second baad"
  const relRe =
    /\b(?:in\s+)?(\d+(?:\.\d+)?)\s*(seconds?|secs?|sec|s|minutes?|mins?|min|mint|m|hours?|hrs?|hr|ghante|ghanta|gh|h)(?:\s*(?:baad|bad|mein|me|from now|later|ke baad))?\b/i;
  const relMatch = relRe.exec(text);
  if (relMatch) {
    const val = parseFloat(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    if (Number.isFinite(val) && val > 0 && val <= 1000) {
      let multMs = 60_000;
      if (unit.startsWith('s')) multMs = 1000;
      else if (unit.startsWith('h') || unit.startsWith('g')) multMs = 3_600_000;
      dueAtMs = clampEpochMs(nowMs + val * multMs);
      text = text.replace(relMatch[0], ' ');
    }
  }

  // Clock time: "7:30 pm", "8 baje", "subah 6 baje", "shaam 5:15", "raat 10 baje", "19:45"
  if (dueAtMs === null) {
    const periodMatch = /\b(subah|subha|morning|dopahar|afternoon|shaam|sham|evening|raat|rat|night)\b/i.exec(text);
    const period = periodMatch ? periodMatch[1].toLowerCase() : '';
    const clockRe = /\b(?:at\s+|par\s+|pe\s+|ko\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|baje|bje|o'clock)?\b/i;
    const cm = clockRe.exec(text);
    if (cm && (cm[2] !== undefined || cm[3] !== undefined || period)) {
      let hr = parseInt(cm[1], 10);
      const min = cm[2] ? parseInt(cm[2], 10) : 0;
      const meridiem = (cm[3] || '').toLowerCase().replace(/\./g, '');
      if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
        if (meridiem === 'pm' && hr < 12) hr += 12;
        else if (meridiem === 'am' && hr === 12) hr = 0;
        else if (!meridiem || meridiem === 'baje' || meridiem === 'bje') {
          if (/shaam|sham|evening|raat|rat|night|dopahar|afternoon/.test(period) && hr >= 1 && hr < 12) {
            hr += 12;
          } else if (/subah|subha|morning/.test(period) && hr === 12) {
            hr = 0;
          }
        }
        const target = new Date(nowMs);
        target.setSeconds(0, 0);
        target.setDate(target.getDate() + dayOffset);
        target.setHours(hr, min, 0, 0);
        if (dayOffset === 0 && target.getTime() <= nowMs) {
          target.setDate(target.getDate() + 1);
        }
        dueAtMs = clampEpochMs(target.getTime());
        text = text.replace(cm[0], ' ');
        if (periodMatch) text = text.replace(periodMatch[0], ' ');
      }
    } else if (dayOffset > 0) {
      const target = new Date(nowMs);
      target.setDate(target.getDate() + dayOffset);
      if (/shaam|sham|evening/.test(period)) target.setHours(18, 0, 0, 0);
      else if (/raat|rat|night/.test(period)) target.setHours(21, 0, 0, 0);
      else if (/dopahar|afternoon/.test(period)) target.setHours(13, 0, 0, 0);
      else target.setHours(8, 0, 0, 0);
      dueAtMs = clampEpochMs(target.getTime());
      if (periodMatch) text = text.replace(periodMatch[0], ' ');
    }
  }

  // Strip reminder boilerplate words to isolate the clean task name
  const cleanedTitle = text
    .replace(
      /\b(please|plz|zara|mujhe|muje|mera|mere|ek|set|add|create|lagao|laga do|laga de|banao|bana do|rakh do|rakho|reminder|remainder|remindar|alarm|alram|alramm|yaad dilao|yaad dila do|yaad dilana|yaad dila dena|yad dilao|remind me|remind|ki|ke|ka|ko|par|pe|hai|to|for|that|about|kaam|kamm)\b/gi,
      ' '
    )
    .replace(/[:\-–—.,!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, REMINDER_TITLE_MAX);

  return {
    title: cleanedTitle,
    dueAtMs,
    repeat,
  };
}

// =========================================================================
// Web Audio API Offline Alarm Synthesizer (Zero external files, 100% offline)
// =========================================================================
let sharedAudioCtx: AudioContext | null = null;
let ringTimer: number | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function unlockAlarmAudio(): void {
  getOrCreateAudioContext();
}

function scheduleChimeNotes(ctx: AudioContext): void {
  try {
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, offset: 0, dur: 0.16 },
      { freq: 1174.66, offset: 0.17, dur: 0.16 },
      { freq: 1318.51, offset: 0.34, dur: 0.28 },
      { freq: 880, offset: 0.78, dur: 0.16 },
      { freq: 1174.66, offset: 0.95, dur: 0.16 },
      { freq: 1318.51, offset: 1.12, dur: 0.34 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.offset);
      gain.gain.setValueAtTime(0.0001, now + n.offset);
      gain.gain.exponentialRampToValueAtTime(0.22, now + n.offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.offset + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.offset);
      osc.stop(now + n.offset + n.dur + 0.02);
    }
  } catch {
    // Audio playback blocked or unavailable
  }
}

export function playAlarmPreviewChime(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().then(() => {
      if (ctx.state === 'running') scheduleChimeNotes(ctx);
    }).catch(() => {});
    return;
  }
  if (ctx.state === 'running') {
    scheduleChimeNotes(ctx);
  }
}

export function startAlarmRing(): void {
  if (typeof window === 'undefined') return;
  if (ringTimer !== null) return;
  playAlarmPreviewChime();
  ringTimer = window.setInterval(() => {
    playAlarmPreviewChime();
  }, 3000);
}

export function stopAlarmRing(): void {
  if (ringTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(ringTimer);
    ringTimer = null;
  }
}

// =========================================================================
// Firestore Cloud Sync Helpers (Scoped strictly to ownerId == uid)
// =========================================================================
function timestampToMs(val: unknown, fallback: number): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return clampEpochMs((val as { toMillis: () => number }).toMillis());
  }
  return clampEpochMs(fallback);
}

export function subscribeUserReminders(
  uid: string,
  onData: (items: ReminderItem[]) => void,
  onError: (message: string, fatalPermissionError?: Error) => void
): Unsubscribe {
  const colRef = collection(db, REMINDER_COLLECTION);
  const q = query(colRef, where('ownerId', '==', uid), limit(REMINDER_MAX_ITEMS));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReminderItem[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const sanitized = sanitizeReminderItem({
          id: docSnap.id,
          title: d.title,
          note: d.note,
          dueAtMs: d.dueAtMs,
          repeat: d.repeat,
          status: d.status,
          snoozeCount: d.snoozeCount,
          soundEnabled: d.soundEnabled,
          voiceEnabled: d.voiceEnabled,
          completedAtMs: d.completedAtMs,
          createdAtMs: timestampToMs(d.createdAt, Date.now()),
          updatedAtMs: timestampToMs(d.updatedAt, Date.now()),
          syncedToCloud: true,
        });
        if (sanitized) items.push(sanitized);
      });
      onData(items);
    },
    (error) => {
      if (isFirestoreOfflineError(error)) {
        onError('Offline mode — reminders local save ho rahe hain.');
        return;
      }
      if (isFirestorePermissionError(error)) {
        try {
          handleFirestoreError(error, OperationType.LIST, REMINDER_COLLECTION);
        } catch (wrapped) {
          onError(
            'Cloud sync permission issue aayi. Local reminders surakshit hain.',
            wrapped instanceof Error ? wrapped : undefined
          );
        }
        return;
      }
      onError('Cloud sync temporarily unavailable hai.');
    }
  );
}

export async function createReminderInCloud(uid: string, item: ReminderItem): Promise<boolean> {
  if (!REMINDER_ID_PATTERN.test(item.id)) return false;
  const path = `${REMINDER_COLLECTION}/${item.id}`;
  try {
    await setDoc(doc(db, REMINDER_COLLECTION, item.id), {
      ownerId: uid,
      title: item.title.trim().slice(0, REMINDER_TITLE_MAX),
      note: item.note.trim().slice(0, REMINDER_NOTE_MAX),
      dueAtMs: clampEpochMs(item.dueAtMs),
      repeat: item.repeat,
      status: item.status,
      snoozeCount: Math.max(0, Math.min(REMINDER_MAX_SNOOZE, Math.round(item.snoozeCount))),
      soundEnabled: Boolean(item.soundEnabled),
      voiceEnabled: Boolean(item.voiceEnabled),
      completedAtMs: item.status === 'done' ? clampEpochMs(item.completedAtMs || Date.now()) : 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return false;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editReminderInCloud(item: ReminderItem): Promise<boolean> {
  if (!REMINDER_ID_PATTERN.test(item.id)) return false;
  const path = `${REMINDER_COLLECTION}/${item.id}`;
  try {
    await updateDoc(doc(db, REMINDER_COLLECTION, item.id), {
      title: item.title.trim().slice(0, REMINDER_TITLE_MAX),
      note: item.note.trim().slice(0, REMINDER_NOTE_MAX),
      dueAtMs: clampEpochMs(item.dueAtMs),
      repeat: item.repeat,
      soundEnabled: Boolean(item.soundEnabled),
      voiceEnabled: Boolean(item.voiceEnabled),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return false;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function snoozeReminderInCloud(
  id: string,
  newDueAtMs: number,
  newSnoozeCount: number
): Promise<boolean> {
  if (!REMINDER_ID_PATTERN.test(id)) return false;
  const path = `${REMINDER_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, REMINDER_COLLECTION, id), {
      dueAtMs: clampEpochMs(newDueAtMs),
      status: 'snoozed',
      snoozeCount: Math.max(0, Math.min(REMINDER_MAX_SNOOZE, Math.round(newSnoozeCount))),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return false;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeReminderInCloud(id: string, completedAtMs: number): Promise<boolean> {
  if (!REMINDER_ID_PATTERN.test(id)) return false;
  const path = `${REMINDER_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, REMINDER_COLLECTION, id), {
      status: 'done',
      completedAtMs: clampEpochMs(completedAtMs),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return false;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReminderInCloud(id: string): Promise<boolean> {
  if (!REMINDER_ID_PATTERN.test(id)) return false;
  const path = `${REMINDER_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, REMINDER_COLLECTION, id));
    return true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) return false;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
