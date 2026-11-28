/**
 * Core TypeScript definitions for KANCIL Modern (Katrol Nilai Cepat dan Adil)
 * Sekolah Trubus Iman
 */

export type KatrolMethod = 'linear' | 'curve' | 'additive' | 'zscore';

export type RoundingMode = 'round' | 'ceil' | 'floor' | 'fixed2' | 'none';

export type EraporTemplateType =
  | 'erapor-kemendikdasmen'
  | 'leger-trubus-iman'
  | 'ringkas-wali-kelas';

export type SyncMode = 'offline' | 'online';

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  jenisKelamin: 'L' | 'P';
  angkatan: string;
  status: 'Aktif' | 'Mutasi' | 'Lulus';
}

export interface GradeEntry {
  studentId: string;
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  nilaiAsli: number;
  nilaiKatrol: number;
  nilaiAkhir: number;
  selisih: number;
  predikat: 'A' | 'B' | 'C' | 'D';
  tuntas: boolean;
  deskripsi: string;
  catatan: string;
}

export interface GradeSheet {
  id: string;
  judul: string;
  mapel: string;
  kelas: string;
  guru: string;
  kkm: number;
  method: KatrolMethod;
  targetMin: number;
  targetMax: number;
  powerExponent: number;
  additiveBonus: number;
  targetMean: number;
  targetStdDev: number;
  roundingMode: RoundingMode;
  eraporTemplate: EraporTemplateType;
  materiPokok: string;
  entries: GradeEntry[];
  updatedAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  date: string;
  priority: 'penting' | 'info';
  author: string;
}

export interface VersionEntry {
  id: string;
  version: string;
  date: string;
  type: 'major' | 'minor' | 'patch';
  source: 'system' | 'admin' | 'github-sync' | 'data-auto';
  title: string;
  added: string[];
  changed: string[];
  updated: string[];
}

export interface AppConfig {
  currentVersion: string;
  logoUrl: string;
  crestUrl: string;
  thumbnailUrl: string;
  appDescription: string;
  schoolName: string;
  foundationName: string;
  schoolAddress: string;
  schoolPhone: string;
  headmasterName: string;
  headmasterNip: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  githubRepo: string;
  githubBranch: string;
  githubSyncUrl: string;
  apkDownloadUrl: string;
  apkFileName: string;
  syncMode: SyncMode;
  lastSyncAt: string | null;
  adminPinHash: string;
}

export interface GradeStats {
  count: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  stdDev: number;
  passCount: number;
  failCount: number;
  passRate: number;
}

export interface SyncPayload {
  version: string;
  releasedAt?: string;
  releaseNotes?: {
    title?: string;
    added?: string[];
    changed?: string[];
    updated?: string[];
  };
  appConfig?: Partial<AppConfig>;
  announcements?: Announcement[];
  coreStudents?: Student[];
}
