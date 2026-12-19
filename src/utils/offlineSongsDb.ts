import { SavedOfflineSongMeta, SongResult } from '../types';

const DB_NAME = 'smart-zone-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'saved_songs';

interface SavedOfflineSongRecord extends SavedOfflineSongMeta {
  audioBlob: Blob;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Is browser mein offline storage support nahi hai.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Offline database open nahi ho paya.'));
  });
}

function formatNowDateLabel(): string {
  return new Date().toLocaleDateString('hi-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDurationMsText(ms: number): string {
  if (!ms || ms <= 0) return '';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatSongBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function listSavedSongs(): Promise<SavedOfflineSongMeta[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const records = (req.result || []) as SavedOfflineSongRecord[];
      const metas: SavedOfflineSongMeta[] = records
        .map((r) => ({
          id: r.id,
          sourceSongId: r.sourceSongId,
          title: r.title,
          artist: r.artist,
          album: r.album,
          artworkUrl: r.artworkUrl,
          durationMs: r.durationMs,
          durationText: r.durationText,
          releaseYear: r.releaseYear,
          mimeType: r.mimeType,
          sizeBytes: r.sizeBytes,
          savedAt: r.savedAt,
          savedTimestamp: Number(r.savedTimestamp || 0),
          isLocalUpload: Boolean(r.isLocalUpload),
        }))
        .sort((a, b) => b.savedTimestamp - a.savedTimestamp);
      resolve(metas);
    };
    req.onerror = () => reject(req.error || new Error('Saved songs load nahi ho paye.'));
    tx.oncomplete = () => db.close();
  });
}

export async function getSavedSongBlob(id: string): Promise<Blob | null> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      const rec = req.result as SavedOfflineSongRecord | undefined;
      resolve(rec?.audioBlob || null);
    };
    req.onerror = () => reject(req.error || new Error('Saved audio load nahi ho paya.'));
    tx.oncomplete = () => db.close();
  });
}

async function putSavedSongRecord(record: SavedOfflineSongRecord): Promise<SavedOfflineSongMeta> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => {
      const meta: SavedOfflineSongMeta = {
        id: record.id,
        sourceSongId: record.sourceSongId,
        title: record.title,
        artist: record.artist,
        album: record.album,
        artworkUrl: record.artworkUrl,
        durationMs: record.durationMs,
        durationText: record.durationText,
        releaseYear: record.releaseYear,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        savedAt: record.savedAt,
        savedTimestamp: record.savedTimestamp,
        isLocalUpload: record.isLocalUpload,
      };
      resolve(meta);
    };
    req.onerror = () => reject(req.error || new Error('Song save nahi ho paya.'));
    tx.oncomplete = () => db.close();
  });
}

async function ensurePersistentStorage(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // ignore if browser declines persistent storage prompt
  }
}

function isValidAudioBlob(blob: Blob): boolean {
  if (!blob || blob.size < 2048) return false;
  const t = (blob.type || '').toLowerCase();
  if (t.startsWith('text/') || t.includes('json') || t.includes('html') || t.includes('xml')) {
    return false;
  }
  return true;
}

async function downloadAudioBlobForSong(audioUrl: string): Promise<Blob> {
  // 1) Try direct CORS fetch from audio CDN
  try {
    const directRes = await fetch(audioUrl, { mode: 'cors' });
    if (directRes.ok) {
      const blob = await directRes.blob();
      if (isValidAudioBlob(blob)) {
        return blob;
      }
    }
  } catch {
    // Fallback to safe server audio proxy if direct CDN blocks CORS
  }

  const proxyRes = await fetch(`/api/songs/audio-proxy?url=${encodeURIComponent(audioUrl)}`);
  if (!proxyRes.ok) {
    let errMsg = 'Gane ki audio file download nahi ho payi.';
    try {
      const j = (await proxyRes.json()) as { error?: string };
      if (j?.error) errMsg = j.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }
  const proxyBlob = await proxyRes.blob();
  if (!isValidAudioBlob(proxyBlob)) {
    throw new Error('Gane ki audio file valid nahi mili. Dobara koshish karein.');
  }
  return proxyBlob;
}

export async function saveRemoteSongOffline(song: SongResult): Promise<SavedOfflineSongMeta> {
  const audioUrl = song.fullAudioUrl || song.previewUrl;
  if (!audioUrl) {
    throw new Error('Is track ka downloadable audio stream available nahi hai.');
  }

  await ensurePersistentStorage();
  const blob = await downloadAudioBlobForSong(audioUrl);
  const nowTs = Date.now();
  const safeDurationText = song.durationText || formatDurationMsText(song.durationMs) || '--:--';
  const safeId = song.savedSongId || (song.id.startsWith('saved-') ? song.id : `saved-${song.id}`);

  const record: SavedOfflineSongRecord = {
    id: safeId,
    sourceSongId: song.id,
    title: song.title,
    artist: song.artist,
    album: song.album || 'Saved Offline',
    artworkUrl: song.artworkUrl || '',
    durationMs: song.durationMs || 0,
    durationText: safeDurationText,
    releaseYear: song.releaseYear || '',
    mimeType: blob.type || 'audio/mp4',
    sizeBytes: blob.size,
    savedAt: formatNowDateLabel(),
    savedTimestamp: nowTs,
    isLocalUpload: false,
    audioBlob: blob,
  };

  return putSavedSongRecord(record);
}

function readLocalAudioDurationMs(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objUrl = URL.createObjectURL(file);
    const audio = new Audio();
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(objUrl);
      resolve(0);
    }, 2500);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const ms = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0;
      URL.revokeObjectURL(objUrl);
      resolve(ms);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(objUrl);
      resolve(0);
    };
    audio.src = objUrl;
  });
}

export async function saveLocalAudioFiles(
  files: FileList | File[]
): Promise<SavedOfflineSongMeta[]> {
  await ensurePersistentStorage();
  const fileArray = Array.from(files).filter(
    (f) =>
      f.type.startsWith('audio/') ||
      /\.(mp3|m4a|wav|ogg|aac|flac|opus|weba)$/i.test(f.name)
  );
  const saved: SavedOfflineSongMeta[] = [];

  for (const file of fileArray) {
    const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Local Audio';
    const durationMs = await readLocalAudioDurationMs(file);
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const rec: SavedOfflineSongRecord = {
      id,
      sourceSongId: id,
      title: cleanTitle,
      artist: 'My Device Audio',
      album: 'Local Saved Song',
      artworkUrl: '',
      durationMs,
      durationText: formatDurationMsText(durationMs) || '--:--',
      releaseYear: '',
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      savedAt: formatNowDateLabel(),
      savedTimestamp: Date.now(),
      isLocalUpload: true,
      audioBlob: file,
    };
    const meta = await putSavedSongRecord(rec);
    saved.push(meta);
  }

  return saved;
}

export async function saveGeneratedBlobOffline(opts: {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  durationText: string;
  audioBlob: Blob;
}): Promise<SavedOfflineSongMeta> {
  await ensurePersistentStorage();
  const safeId = opts.id.startsWith('ai-song-') ? opts.id : `ai-song-${opts.id}`;
  const rec: SavedOfflineSongRecord = {
    id: safeId,
    sourceSongId: opts.id,
    title: opts.title,
    artist: opts.artist,
    album: opts.album,
    artworkUrl: '',
    durationMs: opts.durationMs,
    durationText: opts.durationText || formatDurationMsText(opts.durationMs) || '--:--',
    releaseYear: String(new Date().getFullYear()),
    mimeType: opts.audioBlob.type || 'audio/wav',
    sizeBytes: opts.audioBlob.size,
    savedAt: formatNowDateLabel(),
    savedTimestamp: Date.now(),
    isLocalUpload: false,
    audioBlob: opts.audioBlob,
  };
  return putSavedSongRecord(rec);
}

export async function deleteSavedSong(id: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Song delete nahi ho paya.'));
    tx.oncomplete = () => db.close();
  });
}

export function savedMetaToSongResult(meta: SavedOfflineSongMeta): SongResult {
  return {
    id: meta.id,
    savedSongId: meta.id,
    isOfflineSaved: true,
    title: meta.title,
    artist: meta.artist,
    album: meta.album,
    artworkUrl: meta.artworkUrl,
    previewUrl: '',
    durationMs: meta.durationMs,
    durationText: meta.durationText,
    releaseYear: meta.releaseYear,
    genre: meta.isLocalUpload ? 'Local Saved' : 'Offline Saved',
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${meta.title} ${meta.artist}`)}`,
    ytMusicUrl: `https://music.youtube.com/search?q=${encodeURIComponent(`${meta.title} ${meta.artist}`)}`,
    spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(`${meta.title} ${meta.artist}`)}`,
    jioSaavnUrl: `https://www.jiosaavn.com/search/song/${encodeURIComponent(`${meta.title} ${meta.artist}`)}`,
  };
}
