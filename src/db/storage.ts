import {
  Announcement,
  AppConfig,
  GradeSheet,
  Student,
  VersionEntry,
} from '../types/kancil';
import {
  createInitialGradeSheet,
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_APP_CONFIG,
  DEFAULT_STUDENTS,
  DEFAULT_VERSION_HISTORY,
} from '../data/defaults';

const DB_NAME = 'kancil_modern_trubus_iman_db';
const DB_VERSION = 1;
const STORE_KV = 'kancil_kv';
const STORE_BLOBS = 'kancil_blobs';
const LS_FALLBACK_PREFIX = 'kancil_modern_fb_';

export interface PersistedState {
  appConfig: AppConfig;
  students: Student[];
  gradeSheets: GradeSheet[];
  announcements: Announcement[];
  versionHistory: VersionEntry[];
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    if (storeName === STORE_KV && typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`${LS_FALLBACK_PREFIX}${key}`);
      return raw ? (JSON.parse(raw) as T) : undefined;
    }
    return undefined;
  }
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    if (storeName === STORE_KV && typeof localStorage !== 'undefined') {
      localStorage.setItem(`${LS_FALLBACK_PREFIX}${key}`, JSON.stringify(value));
    }
  }
}

export async function loadPersistedState(): Promise<PersistedState> {
  const [appConfig, students, gradeSheets, announcements, versionHistory] = await Promise.all([
    idbGet<AppConfig>(STORE_KV, 'appConfig'),
    idbGet<Student[]>(STORE_KV, 'students'),
    idbGet<GradeSheet[]>(STORE_KV, 'gradeSheets'),
    idbGet<Announcement[]>(STORE_KV, 'announcements'),
    idbGet<VersionEntry[]>(STORE_KV, 'versionHistory'),
  ]);

  const resolvedConfig: AppConfig = {
    ...DEFAULT_APP_CONFIG,
    ...(appConfig || {}),
  };

  const resolvedStudents = students && students.length > 0 ? students : DEFAULT_STUDENTS;
  const resolvedSheets =
    gradeSheets && gradeSheets.length > 0 ? gradeSheets : [createInitialGradeSheet()];
  const resolvedAnnouncements =
    announcements && announcements.length > 0 ? announcements : DEFAULT_ANNOUNCEMENTS;
  const resolvedVersions =
    versionHistory && versionHistory.length > 0 ? versionHistory : DEFAULT_VERSION_HISTORY;

  // Ensure initial defaults are persisted immediately on first boot
  if (!appConfig) {
    await Promise.all([
      idbSet(STORE_KV, 'appConfig', resolvedConfig),
      idbSet(STORE_KV, 'students', resolvedStudents),
      idbSet(STORE_KV, 'gradeSheets', resolvedSheets),
      idbSet(STORE_KV, 'announcements', resolvedAnnouncements),
      idbSet(STORE_KV, 'versionHistory', resolvedVersions),
    ]);
  }

  return {
    appConfig: resolvedConfig,
    students: resolvedStudents,
    gradeSheets: resolvedSheets,
    announcements: resolvedAnnouncements,
    versionHistory: resolvedVersions,
  };
}

export async function saveAppConfig(config: AppConfig): Promise<void> {
  await idbSet(STORE_KV, 'appConfig', config);
}

export async function saveStudents(students: Student[]): Promise<void> {
  await idbSet(STORE_KV, 'students', students);
}

export async function saveGradeSheets(sheets: GradeSheet[]): Promise<void> {
  await idbSet(STORE_KV, 'gradeSheets', sheets);
}

export async function saveAnnouncements(announcements: Announcement[]): Promise<void> {
  await idbSet(STORE_KV, 'announcements', announcements);
}

export async function saveVersionHistory(history: VersionEntry[]): Promise<void> {
  await idbSet(STORE_KV, 'versionHistory', history);
}

export async function saveApkBlob(blob: Blob, fileName: string): Promise<void> {
  await idbSet(STORE_BLOBS, 'apk_binary', { blob, fileName, savedAt: new Date().toISOString() });
}

export async function loadApkBlob(): Promise<{ blob: Blob; fileName: string; savedAt: string } | undefined> {
  return idbGet<{ blob: Blob; fileName: string; savedAt: string }>(STORE_BLOBS, 'apk_binary');
}

export function bumpSemver(version: string, type: 'major' | 'minor' | 'patch'): string {
  const parts = version.split('.').map((n) => parseInt(n, 10));
  const [maj = 2, min = 0, pat = 0] = parts.map((n) => (Number.isNaN(n) ? 0 : n));
  if (type === 'major') return `${maj + 1}.0.0`;
  if (type === 'minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

export function createAutoVersionEntry(
  currentVersion: string,
  params: {
    type: 'major' | 'minor' | 'patch';
    source: VersionEntry['source'];
    title: string;
    added?: string[];
    changed?: string[];
    updated?: string[];
    explicitVersion?: string;
  }
): { nextVersion: string; entry: VersionEntry } {
  const nextVersion = params.explicitVersion || bumpSemver(currentVersion, params.type);
  const entry: VersionEntry = {
    id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    version: nextVersion,
    date: new Date().toISOString(),
    type: params.type,
    source: params.source,
    title: params.title,
    added: params.added || [],
    changed: params.changed || [],
    updated: params.updated || [],
  };
  return { nextVersion, entry };
}
