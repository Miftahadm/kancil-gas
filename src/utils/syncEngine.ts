import {
  Announcement,
  AppConfig,
  Student,
  SyncPayload,
  VersionEntry,
} from '../types/kancil';
import { createAutoVersionEntry } from '../db/storage';
import { isSafeImageSource, isSafeSyncUrl } from './crypto';

export interface GitHubSyncOutcome {
  success: boolean;
  message: string;
  updatedConfig: AppConfig;
  mergedStudents: Student[];
  mergedAnnouncements: Announcement[];
  newVersionEntry?: VersionEntry;
  stats: {
    addedStudents: number;
    updatedStudents: number;
    newAnnouncements: number;
    remoteVersion: string;
  };
}

/**
 * Resolves the GitHub raw manifest URL from repo + branch if githubSyncUrl uses GitHub shorthand,
 * or returns the validated custom githubSyncUrl.
 */
export function resolveGithubSyncEndpoint(config: AppConfig): string {
  const custom = config.githubSyncUrl.trim();
  if (custom && custom !== '/kancil-sync.json') {
    return custom;
  }
  if (config.githubRepo && config.githubRepo.includes('/') && custom !== '/kancil-sync.json') {
    const [owner, repo] = config.githubRepo.split('/').map((s) => s.trim());
    const branch = config.githubBranch.trim() || 'main';
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/kancil-sync.json`;
  }
  return custom || '/kancil-sync.json';
}

/**
 * Performs live GitHub / Central Manifest sync and merges updates safely into local device state.
 */
export async function syncWithGithubCenter(
  currentConfig: AppConfig,
  currentStudents: Student[],
  currentAnnouncements: Announcement[],
  overrideUrl?: string
): Promise<GitHubSyncOutcome> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      success: false,
      message: 'Perangkat sedang tidak terhubung ke internet. Silakan aktifkan koneksi lalu coba sinkronisasi kembali.',
      updatedConfig: currentConfig,
      mergedStudents: currentStudents,
      mergedAnnouncements: currentAnnouncements,
      stats: {
        addedStudents: 0,
        updatedStudents: 0,
        newAnnouncements: 0,
        remoteVersion: currentConfig.currentVersion,
      },
    };
  }

  const targetUrl = overrideUrl || resolveGithubSyncEndpoint(currentConfig);
  const check = isSafeSyncUrl(targetUrl);
  if (!check.valid || !check.resolved) {
    return {
      success: false,
      message: check.reason || 'URL sinkronisasi GitHub tidak valid.',
      updatedConfig: currentConfig,
      mergedStudents: currentStudents,
      mergedAnnouncements: currentAnnouncements,
      stats: {
        addedStudents: 0,
        updatedStudents: 0,
        newAnnouncements: 0,
        remoteVersion: currentConfig.currentVersion,
      },
    };
  }

  try {
    const response = await fetch(check.resolved, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }

    const payload = (await response.json()) as SyncPayload;
    if (!payload || typeof payload !== 'object' || !payload.version) {
      throw new Error('Format kancil-sync.json tidak valid (field "version" wajib ada).');
    }

    // 1. Merge Core Student Database (upsert by NIS without deleting local grades or local-only students)
    const studentMap = new Map<string, Student>();
    currentStudents.forEach((s) => studentMap.set(s.nis, s));

    let addedStudents = 0;
    let updatedStudents = 0;

    if (Array.isArray(payload.coreStudents)) {
      payload.coreStudents.forEach((remoteStudent) => {
        if (!remoteStudent?.nis || !remoteStudent?.nama) return;
        const existing = studentMap.get(remoteStudent.nis);
        if (!existing) {
          studentMap.set(remoteStudent.nis, remoteStudent);
          addedStudents++;
        } else if (
          existing.nama !== remoteStudent.nama ||
          existing.kelas !== remoteStudent.kelas ||
          existing.status !== remoteStudent.status
        ) {
          studentMap.set(remoteStudent.nis, { ...existing, ...remoteStudent, id: existing.id });
          updatedStudents++;
        }
      });
    }

    const mergedStudents = Array.from(studentMap.values());

    // 2. Merge Central Announcements
    const annMap = new Map<string, Announcement>();
    currentAnnouncements.forEach((a) => annMap.set(a.id, a));
    let newAnnouncements = 0;
    if (Array.isArray(payload.announcements)) {
      payload.announcements.forEach((ann) => {
        if (!ann?.id || !ann?.title) return;
        if (!annMap.has(ann.id)) newAnnouncements++;
        annMap.set(ann.id, ann);
      });
    }
    const mergedAnnouncements = Array.from(annMap.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    // 3. Merge AppConfig safely (sanitize image URLs if provided remotely)
    const remoteCfg = payload.appConfig || {};
    const safeLogo =
      remoteCfg.logoUrl && isSafeImageSource(remoteCfg.logoUrl)
        ? remoteCfg.logoUrl
        : currentConfig.logoUrl;
    const safeThumb =
      remoteCfg.thumbnailUrl && isSafeImageSource(remoteCfg.thumbnailUrl)
        ? remoteCfg.thumbnailUrl
        : currentConfig.thumbnailUrl;
    const safeApkUrl =
      remoteCfg.apkDownloadUrl && isSafeSyncUrl(remoteCfg.apkDownloadUrl).valid
        ? remoteCfg.apkDownloadUrl
        : currentConfig.apkDownloadUrl;

    const nowIso = new Date().toISOString();
    const versionChanged = payload.version !== currentConfig.currentVersion;

    const updatedConfig: AppConfig = {
      ...currentConfig,
      appDescription: remoteCfg.appDescription || currentConfig.appDescription,
      schoolName: remoteCfg.schoolName || currentConfig.schoolName,
      foundationName: remoteCfg.foundationName || currentConfig.foundationName,
      academicYear: remoteCfg.academicYear || currentConfig.academicYear,
      semester: remoteCfg.semester || currentConfig.semester,
      logoUrl: safeLogo,
      thumbnailUrl: safeThumb,
      apkDownloadUrl: safeApkUrl,
      currentVersion: payload.version || currentConfig.currentVersion,
      syncMode: 'online',
      lastSyncAt: nowIso,
    };

    // 4. Trigger Service Worker check for app shell updates if available
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => reg?.update()).catch(() => {});
    }

    // 5. Auto-record Changelog entry when changes or a new remote version are detected
    let newVersionEntry: VersionEntry | undefined;
    if (versionChanged || addedStudents > 0 || updatedStudents > 0 || newAnnouncements > 0) {
      const addedList = [
        ...(payload.releaseNotes?.added || []),
        ...(addedStudents > 0 ? [`${addedStudents} data santri baru dari pusat GitHub`] : []),
        ...(newAnnouncements > 0 ? [`${newAnnouncements} pengumuman resmi pusat baru`] : []),
      ];
      const changedList = [...(payload.releaseNotes?.changed || [])];
      const updatedList = [
        ...(payload.releaseNotes?.updated || []),
        ...(updatedStudents > 0 ? [`${updatedStudents} pembaruan profil santri`] : []),
      ];

      const auto = createAutoVersionEntry(currentConfig.currentVersion, {
        type: versionChanged ? 'minor' : 'patch',
        source: 'github-sync',
        title:
          payload.releaseNotes?.title ||
          `Sinkronisasi Online GitHub (v${payload.version})`,
        added: addedList,
        changed: changedList,
        updated: updatedList,
        explicitVersion: versionChanged ? payload.version : undefined,
      });
      updatedConfig.currentVersion = auto.nextVersion;
      newVersionEntry = auto.entry;
    }

    return {
      success: true,
      message: `Sinkronisasi GitHub berhasil (v${updatedConfig.currentVersion}). ${addedStudents} santri baru, ${newAnnouncements} pengumuman baru.`,
      updatedConfig,
      mergedStudents,
      mergedAnnouncements,
      newVersionEntry,
      stats: {
        addedStudents,
        updatedStudents,
        newAnnouncements,
        remoteVersion: updatedConfig.currentVersion,
      },
    };
  } catch (err) {
    return {
      success: false,
      message: `Gagal sinkronisasi dari GitHub: ${err instanceof Error ? err.message : 'Kesalahan jaringan'}`,
      updatedConfig: currentConfig,
      mergedStudents: currentStudents,
      mergedAnnouncements: currentAnnouncements,
      stats: {
        addedStudents: 0,
        updatedStudents: 0,
        newAnnouncements: 0,
        remoteVersion: currentConfig.currentVersion,
      },
    };
  }
}
