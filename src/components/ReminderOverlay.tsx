import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  LogOut,
  MessageSquare,
  Minus,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  auth,
  signInForReminderSync,
  signOutReminderSync,
  testConnection,
} from '../firebase';
import type {
  ReminderItem,
  ReminderPrefillRequest,
  ReminderRepeat,
} from '../types';
import { BLOCKED_CONTENT_MESSAGE, containsBlockedContent } from '../utils/contentFilter';
import {
  clampEpochMs,
  completeReminderInCloud,
  createReminderInCloud,
  deleteReminderInCloud,
  editReminderInCloud,
  formatCountdown,
  formatDatetimeLocalValue,
  formatReminderTime,
  generateReminderId,
  getDoneMessage,
  getDueAlarmQuestion,
  getNextRepeatEpochMs,
  getPreTimeMessage,
  loadLocalReminders,
  playAlarmPreviewChime,
  REMINDER_MAX_ITEMS,
  REMINDER_NOTE_MAX,
  REMINDER_TITLE_MAX,
  saveLocalReminders,
  snoozeReminderInCloud,
  sortReminders,
  startAlarmRing,
  stopAlarmRing,
  subscribeUserReminders,
  unlockAlarmAudio,
} from '../utils/reminderEngine';
import { speakText, stopSpeaking } from '../utils/speech';

interface ReminderOverlayProps {
  isOnline: boolean;
  hideWhenIdle?: boolean;
  prefillRequest?: ReminderPrefillRequest | null;
  onActiveCountChange?: (activeCount: number, dueCount: number) => void;
}

type FilterTab = 'active' | 'done' | 'all';

const QUICK_PRESETS: Array<{ label: string; getMs: (now: number) => number }> = [
  { label: '+1 min', getMs: (n) => n + 60_000 },
  { label: '+5 min', getMs: (n) => n + 5 * 60_000 },
  { label: '+15 min', getMs: (n) => n + 15 * 60_000 },
  { label: '+30 min', getMs: (n) => n + 30 * 60_000 },
  { label: '+1 gh', getMs: (n) => n + 60 * 60_000 },
  {
    label: 'Kal 8 AM',
    getMs: (n) => {
      const d = new Date(n);
      d.setDate(d.getDate() + 1);
      d.setHours(8, 0, 0, 0);
      return d.getTime();
    },
  },
];

const REPEAT_OPTIONS: Array<{ id: ReminderRepeat; label: string }> = [
  { id: 'none', label: 'Ek baar' },
  { id: 'daily', label: 'Roz' },
  { id: 'weekly', label: 'Hafte' },
];

function getInitialMinimized(): boolean {
  if (typeof window === 'undefined') return true;
  // Keep narrow mobile viewports uncluttered until tapped or an alarm rings
  return window.innerWidth < 640;
}

function ReminderOverlayInner({
  isOnline,
  hideWhenIdle = false,
  prefillRequest = null,
  onActiveCountChange,
}: ReminderOverlayProps) {
  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadLocalReminders());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(getInitialMinimized);
  const [filterTab, setFilterTab] = useState<FilterTab>('active');
  const [upcomingIdx, setUpcomingIdx] = useState(0);
  const [dueIdx, setDueIdx] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [dueInput, setDueInput] = useState<string>(() =>
    formatDatetimeLocalValue(Date.now() + 15 * 60_000)
  );
  const [repeatInput, setRepeatInput] = useState<ReminderRepeat>('none');
  const [soundInput, setSoundInput] = useState(true);
  const [voiceInput, setVoiceInput] = useState(true);
  const [formError, setFormError] = useState('');

  // Firebase Auth & Cloud Sync state
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncStatusMsg, setSyncStatusMsg] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const announcedAlarmKeysRef = useRef<Set<string>>(new Set());
  const autoExpandedKeysRef = useRef<Set<string>>(new Set());
  const lastPrefillIdRef = useRef<number>(0);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const remindersRef = useRef<ReminderItem[]>(reminders);
  const toastTimerRef = useRef<number | null>(null);
  const uploadedForUidRef = useRef<string | null>(null);

  useEffect(() => {
    remindersRef.current = reminders;
  }, [reminders]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 3400);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(toastTimerRef.current);
      }
      stopAlarmRing();
    };
  }, []);

  // Unlock Web Audio on first user gesture anywhere in the app so alarms can ring cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGesture = () => {
      unlockAlarmAudio();
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
    };
  }, []);

  // 1-second local clock tick so countdowns and alarms stay accurate offline & online
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Firebase startup connection check + auth readiness gate
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user && user.emailVerified ? user : null);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live Firestore subscription when signed in and online (bounded by limit(100))
  const cloudUid = cloudUser?.uid ?? null;
  useEffect(() => {
    if (!authReady || !cloudUid || !isOnline) {
      return;
    }

    const unsub = subscribeUserReminders(
      cloudUid,
      (cloudItems) => {
        setSyncStatusMsg('');
        setReminders((prev) => {
          const cloudMap = new Map<string, ReminderItem>();
          for (const item of cloudItems) cloudMap.set(item.id, item);
          const unsyncedLocal = prev.filter((item) => !item.syncedToCloud && !cloudMap.has(item.id));
          const merged = [...cloudItems, ...unsyncedLocal].slice(0, REMINDER_MAX_ITEMS);
          saveLocalReminders(merged);
          return merged;
        });
      },
      (msg) => {
        setSyncStatusMsg(msg);
      }
    );

    // One-time push of any reminders created offline before signing in (outside onSnapshot)
    if (uploadedForUidRef.current !== cloudUid) {
      uploadedForUidRef.current = cloudUid;
      const unsynced = remindersRef.current.filter((r) => !r.syncedToCloud);
      if (unsynced.length > 0) {
        Promise.allSettled(unsynced.map((item) => createReminderInCloud(cloudUid, item)))
          .then((results) => {
            const syncedIds = new Set<string>();
            results.forEach((r, idx) => {
              if (r.status === 'fulfilled' && r.value) syncedIds.add(unsynced[idx].id);
            });
            if (syncedIds.size > 0) {
              setReminders((prev) => {
                const next = prev.map((it) =>
                  syncedIds.has(it.id) ? { ...it, syncedToCloud: true } : it
                );
                saveLocalReminders(next);
                return next;
              });
            }
          })
          .catch(() => {
            // Local copies stay preserved
          });
      }
    }

    return unsub;
  }, [authReady, cloudUid, isOnline]);

  // Derived sorted buckets
  const sorted = useMemo(() => sortReminders(reminders, nowMs), [reminders, nowMs]);
  const dueReminders = useMemo(
    () => sorted.filter((r) => r.status !== 'done' && r.dueAtMs <= nowMs),
    [sorted, nowMs]
  );
  const upcomingReminders = useMemo(
    () => sorted.filter((r) => r.status !== 'done' && r.dueAtMs > nowMs),
    [sorted, nowMs]
  );
  const doneReminders = useMemo(
    () => sorted.filter((r) => r.status === 'done'),
    [sorted]
  );
  const activeCount = dueReminders.length + upcomingReminders.length;

  useEffect(() => {
    onActiveCountChange?.(activeCount, dueReminders.length);
  }, [activeCount, dueReminders.length, onActiveCountChange]);

  // Ringing alarm audio, optional spoken question, browser notification, and auto-expand
  const shouldRing = useMemo(
    () => !isMuted && dueReminders.some((r) => r.soundEnabled),
    [isMuted, dueReminders]
  );

  useEffect(() => {
    if (shouldRing) {
      startAlarmRing();
    } else {
      stopAlarmRing();
    }
  }, [shouldRing]);

  useEffect(() => {
    if (dueReminders.length === 0) {
      setIsMuted(false);
      return;
    }

    for (const item of dueReminders) {
      const triggerKey = `${item.id}:${item.dueAtMs}:${item.snoozeCount}`;
      if (!autoExpandedKeysRef.current.has(triggerKey)) {
        autoExpandedKeysRef.current.add(triggerKey);
        setIsMinimized(false);
        setDueIdx(0);
        setIsMuted(false);
      }
      if (!announcedAlarmKeysRef.current.has(triggerKey)) {
        announcedAlarmKeysRef.current.add(triggerKey);
        const question = getDueAlarmQuestion(item.title);
        if (item.voiceEnabled && !isMuted) {
          speakText(`Time ho gaya! ${question}`, 'hi-IN');
        }
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          try {
            const n = new window.Notification('Alarm — Smart Zone', {
              body: question,
              icon: '/smart-zone-icon.png',
              tag: triggerKey,
              requireInteraction: true,
            });
            n.onclick = () => {
              window.focus();
              n.close();
            };
          } catch {
            // Notification unavailable in current context
          }
        }
      }
    }
  }, [dueReminders, isMuted]);

  // Update browser tab title subtly while an alarm is ringing
  useEffect(() => {
    if (typeof document === 'undefined' || dueReminders.length === 0) return;
    const prevTitle = document.title;
    document.title = `Alarm: ${dueReminders[0].title} — Smart Zone`;
    return () => {
      document.title = prevTitle;
    };
  }, [dueReminders]);

  // Escape key closes drawer
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const resetForm = useCallback((defaultDueMs?: number) => {
    setEditingId(null);
    setTitleInput('');
    setNoteInput('');
    setDueInput(formatDatetimeLocalValue(defaultDueMs ?? Date.now() + 15 * 60_000));
    setRepeatInput('none');
    setSoundInput(true);
    setVoiceInput(true);
    setFormError('');
  }, []);

  const persistLocal = useCallback((updater: (prev: ReminderItem[]) => ReminderItem[]) => {
    setReminders((prev) => {
      const next = updater(prev).slice(0, REMINDER_MAX_ITEMS);
      saveLocalReminders(next);
      return next;
    });
  }, []);

  const addNewReminder = useCallback(
    (opts: {
      title: string;
      note?: string;
      dueAtMs: number;
      repeat?: ReminderRepeat;
      soundEnabled?: boolean;
      voiceEnabled?: boolean;
    }): ReminderItem | null => {
      const cleanTitle = opts.title.trim().slice(0, REMINDER_TITLE_MAX);
      const cleanNote = (opts.note || '').trim().slice(0, REMINDER_NOTE_MAX);
      if (!cleanTitle) {
        setFormError('Kripya kaam ka naam likhein.');
        return null;
      }
      if (containsBlockedContent(`${cleanTitle} ${cleanNote}`)) {
        setFormError(BLOCKED_CONTENT_MESSAGE);
        return null;
      }
      const now = Date.now();
      const newItem: ReminderItem = {
        id: generateReminderId(),
        title: cleanTitle,
        note: cleanNote,
        dueAtMs: clampEpochMs(opts.dueAtMs),
        repeat: opts.repeat ?? 'none',
        status: 'pending',
        snoozeCount: 0,
        soundEnabled: opts.soundEnabled !== false,
        voiceEnabled: opts.voiceEnabled !== false,
        completedAtMs: 0,
        createdAtMs: now,
        updatedAtMs: now,
        syncedToCloud: false,
      };
      persistLocal((prev) => [newItem, ...prev]);

      if (cloudUid && isOnline) {
        createReminderInCloud(cloudUid, newItem)
          .then((ok) => {
            if (ok) {
              persistLocal((prev) =>
                prev.map((it) => (it.id === newItem.id ? { ...it, syncedToCloud: true } : it))
              );
            }
          })
          .catch(() => {
            setSyncStatusMsg('Local save ho gaya — cloud sync baad mein hoga.');
          });
      }
      return newItem;
    },
    [cloudUid, isOnline, persistLocal]
  );

  // Handle chat/voice command prefill requests from App.tsx
  useEffect(() => {
    if (!prefillRequest || prefillRequest.id === lastPrefillIdRef.current) return;
    lastPrefillIdRef.current = prefillRequest.id;

    if (prefillRequest.action === 'open') {
      resetForm();
      setDrawerOpen(true);
      window.setTimeout(() => titleInputRef.current?.focus(), 60);
      return;
    }

    if (prefillRequest.action === 'add') {
      const cleanTitle = (prefillRequest.title || '').trim();
      const targetDue = prefillRequest.dueAtMs ?? Date.now() + 15 * 60_000;
      if (prefillRequest.autoSave && cleanTitle && prefillRequest.dueAtMs) {
        const created = addNewReminder({
          title: cleanTitle,
          dueAtMs: targetDue,
          repeat: prefillRequest.repeat ?? 'none',
        });
        if (created) {
          setIsMinimized(false);
          setUpcomingIdx(0);
          showToast(`Reminder set: ${getPreTimeMessage(created.title)}`);
        }
      } else {
        setEditingId(null);
        setTitleInput(cleanTitle);
        setNoteInput('');
        setDueInput(formatDatetimeLocalValue(targetDue));
        setRepeatInput(prefillRequest.repeat ?? 'none');
        setFormError('');
        setDrawerOpen(true);
        window.setTimeout(() => titleInputRef.current?.focus(), 60);
      }
    }
  }, [prefillRequest, addNewReminder, resetForm, showToast]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    unlockAlarmAudio();
    setFormError('');

    const cleanTitle = titleInput.trim().slice(0, REMINDER_TITLE_MAX);
    const cleanNote = noteInput.trim().slice(0, REMINDER_NOTE_MAX);
    if (!cleanTitle) {
      setFormError('Kripya kaam ka naam likhein.');
      return;
    }
    if (containsBlockedContent(`${cleanTitle} ${cleanNote}`)) {
      setFormError(BLOCKED_CONTENT_MESSAGE);
      return;
    }
    const parsedMs = dueInput ? new Date(dueInput).getTime() : NaN;
    if (!Number.isFinite(parsedMs)) {
      setFormError('Sahi date aur time chunein.');
      return;
    }
    const safeDueMs = clampEpochMs(parsedMs);

    if (editingId) {
      const existing = reminders.find((r) => r.id === editingId);
      if (!existing || existing.status === 'done') {
        resetForm();
        return;
      }
      const updated: ReminderItem = {
        ...existing,
        title: cleanTitle,
        note: cleanNote,
        dueAtMs: safeDueMs,
        repeat: repeatInput,
        soundEnabled: soundInput,
        voiceEnabled: voiceInput,
        updatedAtMs: Date.now(),
      };
      persistLocal((prev) => prev.map((it) => (it.id === editingId ? updated : it)));
      if (cloudUid && isOnline && existing.syncedToCloud) {
        editReminderInCloud(updated).catch(() => {
          setSyncStatusMsg('Local update ho gaya — cloud sync baad mein hoga.');
        });
      }
      showToast(`"${cleanTitle}" update ho gaya.`);
      resetForm();
      return;
    }

    const created = addNewReminder({
      title: cleanTitle,
      note: cleanNote,
      dueAtMs: safeDueMs,
      repeat: repeatInput,
      soundEnabled: soundInput,
      voiceEnabled: voiceInput,
    });
    if (created) {
      setFilterTab('active');
      setUpcomingIdx(0);
      if (typeof window !== 'undefined' && window.innerWidth >= 640) {
        setIsMinimized(false);
      }
      showToast(`Set! ${getPreTimeMessage(created.title)}`);
      resetForm();
    }
  };

  const handleMarkDone = useCallback(
    (item: ReminderItem) => {
      if (item.status === 'done') return;
      stopAlarmRing();
      stopSpeaking();
      const now = Date.now();
      persistLocal((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, status: 'done', completedAtMs: now, updatedAtMs: now }
            : it
        )
      );
      if (cloudUid && isOnline && item.syncedToCloud) {
        completeReminderInCloud(item.id, now).catch(() => {
          setSyncStatusMsg('Local update ho gaya — cloud sync baad mein hoga.');
        });
      }

      const nextMs = getNextRepeatEpochMs(item.dueAtMs, item.repeat, now);
      if (nextMs !== null) {
        const nextCreated = addNewReminder({
          title: item.title,
          note: item.note,
          dueAtMs: nextMs,
          repeat: item.repeat,
          soundEnabled: item.soundEnabled,
          voiceEnabled: item.voiceEnabled,
        });
        if (nextCreated) {
          showToast(`Shabash! Agla reminder ${formatReminderTime(nextMs, now)} ke liye set.`);
          return;
        }
      }
      showToast(`Shabash! ${getDoneMessage(item.title)}`);
    },
    [addNewReminder, cloudUid, isOnline, persistLocal, showToast]
  );

  const handleSnooze = useCallback(
    (item: ReminderItem, minutes: number) => {
      if (item.status === 'done') return;
      stopAlarmRing();
      stopSpeaking();
      const now = Date.now();
      const newDueMs = clampEpochMs(now + minutes * 60_000);
      const nextCount = Math.min(50, item.snoozeCount + 1);
      persistLocal((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                dueAtMs: newDueMs,
                status: 'snoozed',
                snoozeCount: nextCount,
                updatedAtMs: now,
              }
            : it
        )
      );
      if (cloudUid && isOnline && item.syncedToCloud) {
        snoozeReminderInCloud(item.id, newDueMs, nextCount).catch(() => {
          setSyncStatusMsg('Local snooze ho gaya — cloud sync baad mein hoga.');
        });
      }
      setUpcomingIdx(0);
      showToast(`"${item.title}" ${minutes} min baad dobara yaad dilayenge.`);
    },
    [cloudUid, isOnline, persistLocal, showToast]
  );

  const handleDelete = useCallback(
    (item: ReminderItem) => {
      if (dueReminders.some((d) => d.id === item.id)) {
        stopAlarmRing();
        stopSpeaking();
      }
      if (editingId === item.id) resetForm();
      persistLocal((prev) => prev.filter((it) => it.id !== item.id));
      if (cloudUid && isOnline && item.syncedToCloud) {
        deleteReminderInCloud(item.id).catch(() => {
          setSyncStatusMsg('Local se hata diya gaya.');
        });
      }
    },
    [cloudUid, dueReminders, editingId, isOnline, persistLocal, resetForm]
  );

  const handleStartEdit = (item: ReminderItem) => {
    if (item.status === 'done') return;
    setEditingId(item.id);
    setTitleInput(item.title);
    setNoteInput(item.note);
    setDueInput(formatDatetimeLocalValue(item.dueAtMs));
    setRepeatInput(item.repeat);
    setSoundInput(item.soundEnabled);
    setVoiceInput(item.voiceEnabled);
    setFormError('');
    setDrawerOpen(true);
    window.setTimeout(() => titleInputRef.current?.focus(), 60);
  };

  const handleCloneDone = (item: ReminderItem) => {
    setEditingId(null);
    setTitleInput(item.title);
    setNoteInput(item.note);
    setDueInput(formatDatetimeLocalValue(Date.now() + 15 * 60_000));
    setRepeatInput(item.repeat);
    setSoundInput(item.soundEnabled);
    setVoiceInput(item.voiceEnabled);
    setFormError('');
    setDrawerOpen(true);
    window.setTimeout(() => titleInputRef.current?.focus(), 60);
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        showToast('Browser alarm alerts ON ho gaye!');
      }
    } catch {
      // Ignore permission prompt cancellation
    }
  };

  const handleCloudSignIn = async () => {
    if (!isOnline || isSigningIn) return;
    setIsSigningIn(true);
    setSyncStatusMsg('');
    try {
      await signInForReminderSync();
      showToast('Google Cloud Sync chalu ho gaya!');
    } catch {
      setSyncStatusMsg('Google sign-in poora nahi hua. Local reminders safe hain.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCloudSignOut = async () => {
    try {
      await signOutReminderSync();
      uploadedForUidRef.current = null;
      showToast('Cloud Sync band — reminders local save rahenge.');
    } catch {
      // ignore
    }
  };

  const safeDueIdx = dueReminders.length > 0 ? dueIdx % dueReminders.length : 0;
  const activeDue = dueReminders[safeDueIdx] || null;
  const safeUpcomingIdx = upcomingReminders.length > 0 ? upcomingIdx % upcomingReminders.length : 0;
  const activeUpcoming = upcomingReminders[safeUpcomingIdx] || null;
  const isUpcomingSoon = activeUpcoming ? activeUpcoming.dueAtMs - nowMs <= 5 * 60_000 : false;

  const visibleList =
    filterTab === 'active'
      ? [...dueReminders, ...upcomingReminders]
      : filterTab === 'done'
        ? doneReminders
        : sorted;

  const openDrawer = () => {
    unlockAlarmAudio();
    if (!editingId) {
      setDueInput(formatDatetimeLocalValue(Date.now() + 15 * 60_000));
    }
    setDrawerOpen(true);
    window.setTimeout(() => titleInputRef.current?.focus(), 60);
  };

  const shouldRenderFloating = activeDue !== null || !hideWhenIdle;

  return (
    <>
      {/* Floating Right-Side Reminder Message Bubble / Alarm Prompt */}
      {shouldRenderFloating && !drawerOpen && (
        <div
          className="sz-no-print fixed top-[68px] right-3 z-[70] flex flex-col items-end gap-2 sm:right-4"
          aria-live={activeDue ? 'assertive' : 'polite'}
        >
          {activeDue ? (
            <div
              role="alertdialog"
              aria-label={`Alarm: ${getDueAlarmQuestion(activeDue.title)}`}
              className="sz-rem-slide w-[320px] max-w-[calc(100vw-24px)] rounded-2xl rounded-tr-sm border border-red-500/75 bg-white p-4 text-[#111827] shadow-lg dark:border-red-500/60 dark:bg-[#1A1318] dark:text-white sm:w-[352px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-xs text-red-700 dark:text-red-300">
                  {isMuted ? (
                    <BellOff className="h-4 w-4 shrink-0" />
                  ) : (
                    <BellRing className="sz-bell-ring h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate font-semibold">
                    Alarm
                    <span aria-hidden="true" className="mx-1 font-normal opacity-60">·</span>
                    <span className="font-mono tabular-nums font-normal">
                      {formatCountdown(activeDue.dueAtMs, nowMs)}
                    </span>
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {dueReminders.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setDueIdx((i) => (i + 1) % dueReminders.length)}
                      className="inline-flex min-h-[28px] items-center rounded-md px-1.5 font-mono text-[11px] font-medium tabular-nums text-red-700 transition-colors hover:bg-red-50 whitespace-nowrap dark:text-red-300 dark:hover:bg-red-950/60"
                      title="Agla alarm dekhein"
                    >
                      {safeDueIdx + 1}/{dueReminders.length}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isMuted;
                      setIsMuted(next);
                      if (next) {
                        stopAlarmRing();
                        stopSpeaking();
                      }
                    }}
                    aria-label={isMuted ? 'Alarm awaz chalu karein' : 'Alarm awaz band karein'}
                    title={isMuted ? 'Awaz chalu' : 'Awaz band'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#525B6D] transition-colors hover:bg-red-50 hover:text-red-700 dark:text-[#CBD5E1] dark:hover:bg-red-950/60 dark:hover:text-red-300"
                  >
                    {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <p className="mt-2 font-display text-[15px] font-semibold leading-snug text-[#111827] dark:text-white">
                {getDueAlarmQuestion(activeDue.title)}
              </p>

              {activeDue.note && (
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#525B6D] dark:text-[#CBD5E1]">
                  {activeDue.note}
                </p>
              )}

              <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                {formatReminderTime(activeDue.dueAtMs, nowMs)}
                {activeDue.repeat !== 'none' && (
                  <>
                    <span aria-hidden="true" className="mx-1">·</span>
                    <span>{activeDue.repeat === 'daily' ? 'Roz' : 'Hafte'}</span>
                  </>
                )}
              </p>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleMarkDone(activeDue)}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#047857] whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Haan, kar liya</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(activeDue, 5)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#3A2733] dark:bg-[#241921] dark:text-white"
                >
                  Nahi, +5m
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(activeDue, 15)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 text-xs font-semibold text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#3A2733] dark:bg-[#241921] dark:text-white"
                >
                  +15 min
                </button>
              </div>
            </div>
          ) : activeUpcoming && !isMinimized ? (
            <div className="sz-rem-slide w-[292px] max-w-[calc(100vw-24px)] rounded-2xl rounded-tr-sm border border-[#E5E8F0] bg-white/95 p-4 text-[#111827] shadow-md backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95 dark:text-white sm:w-[320px]">
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex min-w-0 items-center gap-1.5 text-xs ${
                    isUpcomingSoon
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-[#4338CA] dark:text-[#A5B4FC]'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate font-medium">
                    Reminder
                    <span aria-hidden="true" className="mx-1 opacity-60">·</span>
                    <span className="font-mono tabular-nums">
                      {formatCountdown(activeUpcoming.dueAtMs, nowMs)}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMinimized(true)}
                  aria-label="Reminder message chhota karein"
                  title="Side mein chhota karein"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#F1F3F9] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1C2235] dark:hover:text-white"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="mt-1.5 text-sm font-semibold leading-snug text-[#111827] dark:text-white">
                {getPreTimeMessage(activeUpcoming.title)}
              </p>

              {activeUpcoming.note && (
                <p className="mt-1 truncate text-xs text-[#525B6D] dark:text-[#94A3B8]">
                  {activeUpcoming.note}
                </p>
              )}

              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                {formatReminderTime(activeUpcoming.dueAtMs, nowMs)}
                {activeUpcoming.status === 'snoozed' && (
                  <>
                    <span aria-hidden="true" className="mx-1">·</span>
                    <span>Snoozed</span>
                  </>
                )}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E8F0] pt-2.5 dark:border-[#232A3E]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMarkDone(activeUpcoming)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#EEF2FF] px-2.5 text-xs font-semibold text-[#3730A3] transition-colors hover:bg-[#E0E7FF] whitespace-nowrap dark:bg-[#1E2542] dark:text-[#C7D2FE] dark:hover:bg-[#273056]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Kar liya</span>
                  </button>
                  <button
                    type="button"
                    onClick={openDrawer}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8F0] bg-white px-2.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Sab ({activeCount})</span>
                  </button>
                </div>

                {upcomingReminders.length > 1 && (
                  <div className="flex items-center gap-0.5 text-[#64748B] dark:text-[#94A3B8]">
                    <button
                      type="button"
                      onClick={() =>
                        setUpcomingIdx(
                          (i) => (i - 1 + upcomingReminders.length) % upcomingReminders.length
                        )
                      }
                      aria-label="Pichla reminder"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-[#F1F3F9] hover:text-[#111827] dark:hover:bg-[#1C2235] dark:hover:text-white"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono text-[11px] tabular-nums">
                      {safeUpcomingIdx + 1}/{upcomingReminders.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setUpcomingIdx((i) => (i + 1) % upcomingReminders.length)}
                      aria-label="Agla reminder"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-[#F1F3F9] hover:text-[#111827] dark:hover:bg-[#1C2235] dark:hover:text-white"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : activeUpcoming ? (
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              title={`${getPreTimeMessage(activeUpcoming.title)} — kholne ke liye click karein`}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-xs font-semibold shadow-sm backdrop-blur-md transition-colors whitespace-nowrap ${
                isUpcomingSoon
                  ? 'border-amber-300 bg-amber-50/95 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-100'
                  : 'border-[#E5E8F0] bg-white/95 text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#131724]/95 dark:text-white'
              }`}
            >
              <Bell className="h-3.5 w-3.5 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
              <span className="font-mono tabular-nums">
                {formatCountdown(activeUpcoming.dueAtMs, nowMs, true)}
              </span>
              {activeCount > 1 && (
                <span className="text-[#64748B] dark:text-[#94A3B8]">· {activeCount}</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={openDrawer}
              title="Kaam Reminder set karein"
              aria-label="Kaam Reminder kholein"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] bg-white/90 px-3 text-xs font-medium text-[#334155] shadow-2xs backdrop-blur-md transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#131724]/90 dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]"
            >
              <Bell className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Reminder</span>
            </button>
          )}

          {toastMsg && (
            <div className="sz-rem-slide max-w-[300px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/95 dark:text-emerald-100">
              {toastMsg}
            </div>
          )}
        </div>
      )}

      {/* Slide-Over Reminder Manager Drawer */}
      {drawerOpen && (
        <div
          className="sz-no-print fixed inset-0 z-[95] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Kaam Reminders"
        >
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="sz-rem-slide relative z-10 flex h-full w-full max-w-[408px] flex-col border-l border-[#E5E8F0] bg-white text-[#111827] dark:border-[#232A3E] dark:bg-[#131724] dark:text-white">
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E8F0] px-5 py-4 dark:border-[#232A3E]">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold tracking-tight text-[#111827] dark:text-white">
                  Kaam Reminders
                </h2>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                  {activeCount} baaki
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {doneReminders.length} poore
                  {dueReminders.length > 0 && (
                    <>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span className="font-semibold text-red-600 dark:text-red-400">
                        {dueReminders.length} alarm
                      </span>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Reminders band karein"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#525B6D] transition-colors hover:bg-[#F1F3F9] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1C2235] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {/* Toast inside drawer */}
              {toastMsg && (
                <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-100">
                  {toastMsg}
                </div>
              )}

              {/* Add / Edit Form */}
              <form onSubmit={handleFormSubmit} className="space-y-3 border-b border-[#E5E8F0] pb-5 dark:border-[#232A3E]">
                <div>
                  <label
                    htmlFor="sz-rem-title"
                    className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]"
                  >
                    {editingId ? 'Kaam edit karein' : 'Kaunsa kaam yaad dilana hai?'}
                  </label>
                  <input
                    ref={titleInputRef}
                    id="sz-rem-title"
                    type="text"
                    maxLength={REMINDER_TITLE_MAX}
                    value={titleInput}
                    onChange={(e) => {
                      setTitleInput(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Jaise: Dawai khana, Alfiyyah revise, Call karna"
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#DDE2EE] bg-[#F6F7FB] px-3.5 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#263147] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                  />
                  {titleInput.trim() && (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
                      Side message: <span className="font-medium text-[#111827] dark:text-[#E2E8F0]">{getPreTimeMessage(titleInput)}</span>
                      <span aria-hidden="true" className="mx-1">→</span>
                      Alarm: <span className="font-medium text-[#111827] dark:text-[#E2E8F0]">{getDueAlarmQuestion(titleInput)}</span>
                    </p>
                  )}
                </div>

                {/* Quick Time Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setDueInput(formatDatetimeLocalValue(preset.getMs(Date.now())))}
                      className="inline-flex min-h-[30px] items-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-2.5 text-[11px] font-medium text-[#334155] transition-colors hover:border-[#4338CA] hover:text-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#CBD5E1] dark:hover:border-[#6366F1] dark:hover:text-[#A5B4FC]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Date & Time + Repeat */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sz-rem-due"
                      className="block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]"
                    >
                      Date aur Time
                    </label>
                    <input
                      id="sz-rem-due"
                      type="datetime-local"
                      value={dueInput}
                      onChange={(e) => setDueInput(e.target.value)}
                      required
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-[#DDE2EE] bg-[#F6F7FB] px-2.5 font-mono text-xs tabular-nums text-[#111827] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#263147] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                      Repeat
                    </span>
                    <div className="mt-1 grid grid-cols-3 gap-0.5 rounded-lg bg-[#F1F3F9] p-0.5 dark:bg-[#0B0E17]">
                      {REPEAT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setRepeatInput(opt.id)}
                          className={`min-h-[34px] rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                            repeatInput === opt.id
                              ? 'bg-white text-[#111827] shadow-2xs dark:bg-[#232A3E] dark:text-white'
                              : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Optional Note */}
                <div>
                  <input
                    type="text"
                    maxLength={REMINDER_NOTE_MAX}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Chhota note (optional) — jaise: khane ke baad"
                    aria-label="Optional note"
                    className="min-h-[38px] w-full rounded-lg border border-[#DDE2EE] bg-[#F6F7FB] px-3 text-xs text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:bg-white focus:outline-none dark:border-[#263147] dark:bg-[#0B0E17] dark:text-white dark:focus:border-[#6366F1]"
                  />
                </div>

                {/* Sound & Voice Toggles + Test Chime */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSoundInput((v) => !v)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        soundInput
                          ? 'border-[#4338CA]/40 bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1]/50 dark:bg-[#1E2542] dark:text-[#C7D2FE]'
                          : 'border-[#E5E8F0] bg-white text-[#64748B] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                      }`}
                    >
                      {soundInput ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                      <span>Awaz {soundInput ? 'ON' : 'OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceInput((v) => !v)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        voiceInput
                          ? 'border-[#4338CA]/40 bg-[#EEF2FF] text-[#3730A3] dark:border-[#6366F1]/50 dark:bg-[#1E2542] dark:text-[#C7D2FE]'
                          : 'border-[#E5E8F0] bg-white text-[#64748B] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#94A3B8]'
                      }`}
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      <span>Bolkar {voiceInput ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      unlockAlarmAudio();
                      playAlarmPreviewChime();
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-[#4338CA] hover:underline whitespace-nowrap dark:text-[#818CF8]"
                  >
                    <AlarmClock className="h-3.5 w-3.5" />
                    <span>Test Alarm</span>
                  </button>
                </div>

                {formError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4338CA] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3730A3] whitespace-nowrap dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{editingId ? 'Update Karein' : 'Reminder Set Karein'}</span>
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => resetForm()}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#E5E8F0] px-3.5 text-xs font-medium text-[#525B6D] hover:text-[#111827] whitespace-nowrap dark:border-[#232A3E] dark:text-[#94A3B8] dark:hover:text-white"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              {/* Filter Tabs */}
              <div className="mt-4 flex items-center gap-1 rounded-lg bg-[#F1F3F9] p-1 dark:bg-[#0B0E17]">
                {(
                  [
                    { id: 'active', label: `Baaki (${activeCount})` },
                    { id: 'done', label: `Poore (${doneReminders.length})` },
                    { id: 'all', label: `Sab (${reminders.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`min-h-[32px] flex-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      filterTab === tab.id
                        ? 'bg-white text-[#111827] shadow-2xs dark:bg-[#232A3E] dark:text-white'
                        : 'text-[#525B6D] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Reminders List */}
              {visibleList.length === 0 ? (
                <div className="py-10 text-center">
                  <Bell className="mx-auto h-7 w-7 text-[#94A3B8]" />
                  <p className="mt-2.5 text-sm font-semibold text-[#111827] dark:text-white">
                    {filterTab === 'done'
                      ? 'Abhi koi kaam poora mark nahi hua'
                      : 'Koi active reminder nahi hai'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                    {filterTab === 'done'
                      ? 'Jaise hi aap "Haan, kar liya" dabayenge, wo yahan dikhega.'
                      : 'Upar kaam aur time dalein — side mein message dikhega aur time par alarm bajega.'}
                  </p>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-[#E5E8F0] dark:divide-[#232A3E]">
                  {visibleList.map((item) => {
                    const isDone = item.status === 'done';
                    const isDue = !isDone && item.dueAtMs <= nowMs;
                    const isSoon = !isDone && !isDue && item.dueAtMs - nowMs <= 5 * 60_000;

                    return (
                      <li key={item.id} className="py-3.5 first:pt-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div
                              className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                                isDue
                                  ? 'text-red-600 dark:text-red-400'
                                  : isDone
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : isSoon
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : 'text-[#4338CA] dark:text-[#A5B4FC]'
                              }`}
                            >
                              {isDue ? (
                                <BellRing className="h-3 w-3 shrink-0" />
                              ) : isDone ? (
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                              ) : (
                                <Clock className="h-3 w-3 shrink-0" />
                              )}
                              <span>
                                {isDue
                                  ? 'Alarm'
                                  : isDone
                                    ? 'Kar liya'
                                    : item.status === 'snoozed'
                                      ? 'Snoozed'
                                      : isSoon
                                        ? 'Jaldi'
                                        : 'Baaki'}
                              </span>
                              <span aria-hidden="true" className="font-normal opacity-50">·</span>
                              <span className="font-mono font-normal tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                                {isDone
                                  ? formatReminderTime(item.completedAtMs || item.updatedAtMs, nowMs)
                                  : formatCountdown(item.dueAtMs, nowMs)}
                              </span>
                              {item.repeat !== 'none' && (
                                <>
                                  <span aria-hidden="true" className="font-normal opacity-50">·</span>
                                  <span className="inline-flex items-center gap-0.5 font-normal text-[#64748B] dark:text-[#94A3B8]">
                                    <Repeat className="h-2.5 w-2.5" />
                                    {item.repeat === 'daily' ? 'Roz' : 'Hafte'}
                                  </span>
                                </>
                              )}
                            </div>

                            <p
                              className={`mt-1 text-sm font-semibold leading-snug ${
                                isDone
                                  ? 'text-[#64748B] line-through dark:text-[#94A3B8]'
                                  : 'text-[#111827] dark:text-white'
                              }`}
                            >
                              {isDue
                                ? getDueAlarmQuestion(item.title)
                                : isDone
                                  ? item.title
                                  : getPreTimeMessage(item.title)}
                            </p>

                            {item.note && (
                              <p className="mt-0.5 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                                {item.note}
                              </p>
                            )}

                            {!isDone && (
                              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                                {formatReminderTime(item.dueAtMs, nowMs)}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => handleMarkDone(item)}
                              className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                isDue
                                  ? 'bg-[#059669] text-white hover:bg-[#047857]'
                                  : 'bg-[#EEF2FF] text-[#3730A3] hover:bg-[#E0E7FF] dark:bg-[#1E2542] dark:text-[#C7D2FE]'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                              <span>{isDue ? 'Haan, kar liya' : 'Kar liya'}</span>
                            </button>
                          )}
                          {isDue && (
                            <button
                              type="button"
                              onClick={() => handleSnooze(item, 5)}
                              className="inline-flex min-h-[30px] items-center rounded-lg border border-[#E5E8F0] px-2.5 text-[11px] font-medium text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:text-[#E2E8F0]"
                            >
                              +5 min
                            </button>
                          )}
                          {!isDone ? (
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#E5E8F0] px-2.5 text-[11px] font-medium text-[#525B6D] hover:border-[#4338CA] hover:text-[#111827] whitespace-nowrap dark:border-[#232A3E] dark:text-[#94A3B8] dark:hover:text-white"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCloneDone(item)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#E5E8F0] px-2.5 text-[11px] font-medium text-[#525B6D] hover:border-[#4338CA] hover:text-[#111827] whitespace-nowrap dark:border-[#232A3E] dark:text-[#94A3B8] dark:hover:text-white"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Dubara Set</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            aria-label={`"${item.title}" delete karein`}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#64748B] hover:bg-red-50 hover:text-red-600 whitespace-nowrap dark:text-[#94A3B8] dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Hatao</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer: Browser Notification & Optional Cloud Sync */}
            <div className="space-y-2 border-t border-[#E5E8F0] bg-[#F6F7FB] px-5 py-3 text-xs dark:border-[#232A3E] dark:bg-[#0B0E17]">
              {notifPermission === 'default' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#525B6D] dark:text-[#94A3B8]">
                    Doosre tab mein bhi alert paayein
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRequestNotifications()}
                    className="font-semibold text-[#4338CA] hover:underline whitespace-nowrap dark:text-[#818CF8]"
                  >
                    Alert ON karein
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                {cloudUser ? (
                  <>
                    <div className="flex min-w-0 items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                      <Cloud className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-medium">
                        Sync ON · {cloudUser.email}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCloudSignOut()}
                      className="inline-flex shrink-0 items-center gap-1 font-medium text-[#525B6D] hover:text-[#111827] whitespace-nowrap dark:text-[#94A3B8] dark:hover:text-white"
                    >
                      <LogOut className="h-3 w-3" />
                      <span>Band</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex min-w-0 items-center gap-1.5 text-[#525B6D] dark:text-[#94A3B8]">
                      <CloudOff className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {isOnline ? 'Local device par save (Offline-ready)' : 'Offline · Local save active'}
                      </span>
                    </div>
                    {isOnline && (
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => void handleCloudSignIn()}
                        className="shrink-0 font-semibold text-[#4338CA] hover:underline disabled:opacity-50 whitespace-nowrap dark:text-[#818CF8]"
                      >
                        {isSigningIn ? 'Connecting...' : 'Google Sync'}
                      </button>
                    )}
                  </>
                )}
              </div>

              {syncStatusMsg && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">{syncStatusMsg}</p>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ReminderErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('ReminderOverlay boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="sz-no-print fixed top-[68px] right-4 z-[70] rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 shadow-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          Reminder panel reload karne ki zaroorat hai.{' '}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="font-semibold underline"
          >
            Dobara kholein
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function ReminderOverlay(props: ReminderOverlayProps) {
  return (
    <ReminderErrorBoundary>
      <ReminderOverlayInner {...props} />
    </ReminderErrorBoundary>
  );
}
