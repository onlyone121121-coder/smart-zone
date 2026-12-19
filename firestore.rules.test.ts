/**
 * Security Rules Contract Test Suite (Phase 0 — Dirty Dozen)
 * Mirrors the exact boolean invariants enforced in firestore.rules and firebase-blueprint.json
 * so every adversarial payload can be executed offline without requiring a local Java emulator.
 */

export interface MockAuth {
  uid: string;
  token: { email_verified: boolean };
}

export interface ReminderDocPayload {
  ownerId?: unknown;
  title?: unknown;
  note?: unknown;
  dueAtMs?: unknown;
  repeat?: unknown;
  status?: unknown;
  snoozeCount?: unknown;
  soundEnabled?: unknown;
  voiceEnabled?: unknown;
  completedAtMs?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  [extra: string]: unknown;
}

const REQUEST_TIME = 'SERVER_TIME_TOKEN';
const REQUIRED_KEYS = [
  'ownerId',
  'title',
  'note',
  'dueAtMs',
  'repeat',
  'status',
  'snoozeCount',
  'soundEnabled',
  'voiceEnabled',
  'completedAtMs',
  'createdAt',
  'updatedAt',
] as const;

const ID_RE = /^[a-zA-Z0-9_-]+$/;
const isValidId = (id: unknown): id is string =>
  typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_RE.test(id);
const isValidEpochMs = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1577836800000 && v <= 4102444800000;

function isValidReminder(auth: MockAuth | null, data: ReminderDocPayload): boolean {
  if (!auth) return false;
  const keys = Object.keys(data);
  if (keys.length !== REQUIRED_KEYS.length) return false;
  if (!REQUIRED_KEYS.every((k) => keys.includes(k))) return false;
  if (!isValidId(data.ownerId) || data.ownerId !== auth.uid) return false;
  if (typeof data.title !== 'string' || data.title.trim().length < 1 || data.title.length > 140) return false;
  if (typeof data.note !== 'string' || data.note.length > 300) return false;
  if (!isValidEpochMs(data.dueAtMs)) return false;
  if (data.repeat !== 'none' && data.repeat !== 'daily' && data.repeat !== 'weekly') return false;
  if (data.status !== 'pending' && data.status !== 'snoozed' && data.status !== 'done') return false;
  if (typeof data.snoozeCount !== 'number' || !Number.isInteger(data.snoozeCount) || data.snoozeCount < 0 || data.snoozeCount > 50) return false;
  if (typeof data.soundEnabled !== 'boolean' || typeof data.voiceEnabled !== 'boolean') return false;
  if (data.status === 'done') {
    if (!isValidEpochMs(data.completedAtMs)) return false;
  } else if (data.completedAtMs !== 0) {
    return false;
  }
  return typeof data.createdAt === 'string' && typeof data.updatedAt === 'string';
}

function canGet(auth: MockAuth | null, id: string, existing: ReminderDocPayload): boolean {
  return Boolean(auth && isValidId(id) && existing.ownerId === auth.uid);
}

function canList(auth: MockAuth | null, existing: ReminderDocPayload): boolean {
  return Boolean(auth && existing.ownerId === auth.uid);
}

function canCreate(auth: MockAuth | null, id: string, incoming: ReminderDocPayload): boolean {
  if (!auth || !auth.token.email_verified) return false;
  if (!isValidId(id) || !isValidReminder(auth, incoming)) return false;
  if (incoming.createdAt !== REQUEST_TIME || incoming.updatedAt !== REQUEST_TIME) return false;
  if (incoming.status === 'pending') return incoming.snoozeCount === 0 && incoming.completedAtMs === 0;
  if (incoming.status === 'snoozed') return (incoming.snoozeCount as number) >= 0 && incoming.completedAtMs === 0;
  return isValidEpochMs(incoming.completedAtMs);
}

function canUpdate(
  auth: MockAuth | null,
  id: string,
  existing: ReminderDocPayload,
  incoming: ReminderDocPayload
): boolean {
  if (!auth || !auth.token.email_verified) return false;
  if (!isValidId(id) || !isValidReminder(auth, incoming)) return false;
  if (existing.ownerId !== auth.uid || incoming.ownerId !== existing.ownerId) return false;
  if (incoming.createdAt !== existing.createdAt || incoming.updatedAt !== REQUEST_TIME) return false;
  if (existing.status === 'done') return false;

  const affected = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const onlyIn = (allowed: string[]) => affected.every((k) => allowed.includes(k));

  const isEdit =
    incoming.status === existing.status &&
    incoming.snoozeCount === existing.snoozeCount &&
    incoming.completedAtMs === 0 &&
    onlyIn(['title', 'note', 'dueAtMs', 'repeat', 'soundEnabled', 'voiceEnabled', 'updatedAt']);

  const isSnooze =
    incoming.status === 'snoozed' &&
    incoming.snoozeCount === (existing.snoozeCount as number) + 1 &&
    incoming.completedAtMs === 0 &&
    onlyIn(['dueAtMs', 'status', 'snoozeCount', 'updatedAt']);

  const isComplete =
    incoming.status === 'done' &&
    isValidEpochMs(incoming.completedAtMs) &&
    onlyIn(['status', 'completedAtMs', 'updatedAt']);

  return isEdit || isSnooze || isComplete;
}

const u1: MockAuth = { uid: 'user-1', token: { email_verified: true } };
const u2: MockAuth = { uid: 'user-2', token: { email_verified: true } };
const unverified: MockAuth = { uid: 'user-1', token: { email_verified: false } };
const nowMs = 1797560000000;

const validCreate: ReminderDocPayload = {
  ownerId: 'user-1',
  title: 'Dawai khana',
  note: 'Khane ke baad',
  dueAtMs: nowMs + 600000,
  repeat: 'daily',
  status: 'pending',
  snoozeCount: 0,
  soundEnabled: true,
  voiceEnabled: true,
  completedAtMs: 0,
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

const existingActive: ReminderDocPayload = { ...validCreate, createdAt: 'EARLIER_TS', updatedAt: 'EARLIER_TS' };
const existingDone: ReminderDocPayload = { ...existingActive, status: 'done', completedAtMs: nowMs };

export function runDirtyDozenChecks(): { passed: number; failed: string[] } {
  const cases: Array<[string, boolean, boolean]> = [
    ['valid create succeeds', canCreate(u1, 'rem-abc_1', validCreate), true],
    ['valid edit succeeds', canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, title: 'Updated', updatedAt: REQUEST_TIME }), true],
    ['valid snooze succeeds', canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, status: 'snoozed', snoozeCount: 1, dueAtMs: nowMs + 900000, updatedAt: REQUEST_TIME }), true],
    ['valid complete succeeds', canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, status: 'done', completedAtMs: nowMs, updatedAt: REQUEST_TIME }), true],
    ['01 unauth get denied', canGet(null, 'rem-abc_1', existingActive), false],
    ['01b unauth create denied', canCreate(null, 'rem-abc_1', validCreate), false],
    ['02 unverified email create denied', canCreate(unverified, 'rem-abc_1', validCreate), false],
    ['03 identity spoofing create denied', canCreate(u1, 'rem-abc_1', { ...validCreate, ownerId: 'user-2' }), false],
    ['04 shadow field create denied', canCreate(u1, 'rem-abc_1', { ...validCreate, isAdmin: true }), false],
    ['05 owner reassignment update denied', canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, ownerId: 'user-2', updatedAt: REQUEST_TIME }), false],
    ['06 cross-user get/list denied', canGet(u2, 'rem-abc_1', existingActive) || canList(u2, existingActive), false],
    ['07 oversized title denied', canCreate(u1, 'rem-abc_1', { ...validCreate, title: 'a'.repeat(141) }), false],
    ['07b whitespace title denied', canCreate(u1, 'rem-abc_1', { ...validCreate, title: '   ' }), false],
    ['08 poisoned doc ID denied', canCreate(u1, 'rem..bad$id', validCreate) || canCreate(u1, 'x'.repeat(129), validCreate), false],
    ['09 fake client timestamp create denied', canCreate(u1, 'rem-abc_1', { ...validCreate, createdAt: 'FAKE_TS' }), false],
    ['10 immutable createdAt tamper denied', canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, createdAt: REQUEST_TIME, updatedAt: REQUEST_TIME }), false],
    ['11 terminal done state resurrection denied', canUpdate(u1, 'rem-abc_1', existingDone, { ...existingDone, status: 'pending', completedAtMs: 0, updatedAt: REQUEST_TIME }), false],
    ['12 snooze skip & value poisoning denied', canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, status: 'snoozed', snoozeCount: 10, updatedAt: REQUEST_TIME }) || canUpdate(u1, 'rem-abc_1', existingActive, { ...existingActive, title: true, updatedAt: REQUEST_TIME }), false],
  ];

  const failed: string[] = [];
  for (const [name, actual, expected] of cases) {
    if (actual !== expected) failed.push(`${name}: expected ${expected}, got ${actual}`);
  }
  return { passed: cases.length - failed.length, failed };
}
