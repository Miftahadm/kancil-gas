import {
  AppConfig,
  Announcement,
  GradeSheet,
  Student,
  VersionEntry,
} from '../types/kancil';
import { DEFAULT_ADMIN_PIN_HASH } from '../utils/crypto';
import { recalculateEntries } from '../utils/katrolEngine';

export const DEFAULT_APP_CONFIG: AppConfig = {
  currentVersion: '2.0.0',
  logoUrl: '/src/assets/images/kancil_app_logo_1795850268952.jpg',
  crestUrl: '/src/assets/images/trubus_iman_crest_1795850269451.jpg',
  thumbnailUrl: '/src/assets/images/kancil_dashboard_thumbnail_1795850267568.jpg',
  appDescription:
    'KANCIL Modern (Katrol Nilai Cepat dan Adil) adalah aplikasi pengolahan dan kalibrasi nilai akademik resmi Sekolah Trubus Iman. Dirancang untuk bekerja cepat di perangkat (Offline) maupun tersinkronisasi dengan repositori pusat GitHub (Online), lengkap dengan ekspor e-Rapor Kemendikdasmen serta laporan PDF & Excel berkop resmi.',
  schoolName: 'Sekolah Trubus Iman',
  foundationName: 'Yayasan Pondok Pesantren Modern Trubus Iman',
  schoolAddress: 'Jl. Padang Pangrapat, Kec. Tanah Grogot, Kab. Paser, Kalimantan Timur 76211',
  schoolPhone: 'Telp. (0543) 522-XXXX · info@trubusiman.sch.id',
  headmasterName: 'Ust. H. Ahmad Fauzan, M.Pd.',
  headmasterNip: 'NIY. 20110701 1 001',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  githubRepo: 'trubus-iman/kancil-modern',
  githubBranch: 'main',
  githubSyncUrl: '/kancil-sync.json',
  apkDownloadUrl: '',
  apkFileName: 'KANCIL-Modern-TrubusIman-v2.0.0.apk',
  syncMode: 'offline',
  lastSyncAt: null,
  adminPinHash: DEFAULT_ADMIN_PIN_HASH,
};

export const DEFAULT_STUDENTS: Student[] = [
  { id: 'st-001', nis: '260101', nisn: '0113401001', nama: 'Ahmad Rifqi Maulana', kelas: 'IX-A', jenisKelamin: 'L', angkatan: '2024', status: 'Aktif' },
  { id: 'st-002', nis: '260102', nisn: '0113401002', nama: 'Fatimah Az-Zahra Putri', kelas: 'IX-A', jenisKelamin: 'P', angkatan: '2024', status: 'Aktif' },
  { id: 'st-003', nis: '260103', nisn: '0113401003', nama: 'Muhammad Iqbal Pratama', kelas: 'IX-A', jenisKelamin: 'L', angkatan: '2024', status: 'Aktif' },
  { id: 'st-004', nis: '260104', nisn: '0113401004', nama: 'Nadia Khairunnisa', kelas: 'IX-A', jenisKelamin: 'P', angkatan: '2024', status: 'Aktif' },
  { id: 'st-005', nis: '260105', nisn: '0113401005', nama: 'Fajar Ramadhan Hakim', kelas: 'IX-A', jenisKelamin: 'L', angkatan: '2024', status: 'Aktif' },
  { id: 'st-006', nis: '260106', nisn: '0113401006', nama: 'Siti Amina Rahmawati', kelas: 'IX-A', jenisKelamin: 'P', angkatan: '2024', status: 'Aktif' },
  { id: 'st-007', nis: '260107', nisn: '0113401007', nama: 'Rizky Aditya Nugroho', kelas: 'IX-A', jenisKelamin: 'L', angkatan: '2024', status: 'Aktif' },
  { id: 'st-008', nis: '260108', nisn: '0113401008', nama: 'Salma Nur Hidayah', kelas: 'IX-A', jenisKelamin: 'P', angkatan: '2024', status: 'Aktif' },
  { id: 'st-009', nis: '260109', nisn: '0113401009', nama: 'Zaki Mubarak Santoso', kelas: 'IX-A', jenisKelamin: 'L', angkatan: '2024', status: 'Aktif' },
  { id: 'st-010', nis: '260110', nisn: '0113401010', nama: 'Hana Salsabila', kelas: 'IX-A', jenisKelamin: 'P', angkatan: '2024', status: 'Aktif' },
  { id: 'st-011', nis: '260111', nisn: '0113401011', nama: 'Daffa Alifiansyah', kelas: 'IX-A', jenisKelamin: 'L', angkatan: '2024', status: 'Aktif' },
  { id: 'st-012', nis: '260112', nisn: '0113401012', nama: 'Zahra Luthfiyah', kelas: 'IX-A', jenisKelamin: 'P', angkatan: '2024', status: 'Aktif' },
];

const INITIAL_RAW_SCORES = [58, 86, 49, 74, 63, 91, 52, 68, 79, 44, 71, 83];

export function createInitialGradeSheet(): GradeSheet {
  const base: Omit<GradeSheet, 'entries'> = {
    id: 'sheet-mat-ixa',
    judul: 'Penilaian Sumatif Akhir Semester (PSAS)',
    mapel: 'Matematika',
    kelas: 'IX-A',
    guru: 'Ust. Darmawan, S.Pd.',
    kkm: 75,
    method: 'linear',
    targetMin: 75,
    targetMax: 96,
    powerExponent: 0.65,
    additiveBonus: 12,
    targetMean: 82,
    targetStdDev: 6,
    roundingMode: 'round',
    eraporTemplate: 'erapor-kemendikdasmen',
    materiPokok: 'Persamaan Kuadrat, Fungsi Kuadrat, dan Transformasi Geometri',
    updatedAt: new Date().toISOString(),
  };

  const entries = recalculateEntries(
    DEFAULT_STUDENTS.map((s, idx) => ({
      studentId: s.id,
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      kelas: s.kelas,
      nilaiAsli: INITIAL_RAW_SCORES[idx] ?? 70,
      catatan: '',
    })),
    base
  );

  return {
    ...base,
    entries,
  };
}

export const DEFAULT_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-local-01',
    title: 'Selamat Datang di KANCIL Modern v2.0',
    body: 'Seluruh pengolahan katrol nilai dan lembar e-Rapor tersimpan aman secara lokal di perangkat Anda. Aktifkan Mode Online kapan saja untuk mengambil pembaruan data santri dan info pusat dari GitHub.',
    date: '2026-11-27',
    priority: 'info',
    author: 'Admin Sekolah Trubus Iman',
  },
];

export const DEFAULT_VERSION_HISTORY: VersionEntry[] = [
  {
    id: 'ver-2-0-0',
    version: '2.0.0',
    date: '2026-11-27T08:00:00.000Z',
    type: 'major',
    source: 'system',
    title: 'Peluncuran KANCIL Modern (Dual Mode Offline/Online & e-Rapor Kemendikdasmen)',
    added: [
      'Penyimpanan lokal IndexedDB di perangkat untuk operasi 100% offline',
      'Dual Mode (Offline Perangkat & Online Sinkronisasi GitHub)',
      'Template siap pakai ekspor e-Rapor Kemendikdasmen & pembulatan otomatis',
      'Panel Admin terproteksi kata sandi untuk edit logo, thumbnail, deskripsi & rilis APK',
      'Otomasi pencatatan riwayat versi dari masa ke masa',
    ],
    changed: [
      'Antarmuka kalibrasi kurva katrol interaktif dengan grafik distribusi Real-Time',
      'Format laporan PDF dan Excel diseragamkan dengan Kop Resmi Sekolah Trubus Iman',
    ],
    updated: [
      'Mesin perhitungan 4 metode katrol (Linear, Kurva Akar, Tambah Plafon, Z-Score)',
    ],
  },
  {
    id: 'ver-1-5-0',
    version: '1.5.0',
    date: '2026-06-15T08:00:00.000Z',
    type: 'minor',
    source: 'system',
    title: 'Pembaruan Leger Nilai & Dukungan Impor Massal Excel',
    added: [
      'Fitur impor daftar santri dan nilai mentah dari file Excel (.xlsx) / CSV',
      'Deskripsi capaian kompetensi otomatis berdasarkan rentang predikat A–D',
    ],
    changed: [
      'Perbaikan presisi angka desimal pada perhitungan standar deviasi kelas',
    ],
    updated: [
      'Struktur kolom Leger Sekolah Trubus Iman tahun ajaran baru',
    ],
  },
  {
    id: 'ver-1-0-0',
    version: '1.0.0',
    date: '2025-12-01T08:00:00.000Z',
    type: 'major',
    source: 'system',
    title: 'Rilis Perdana KANCIL (Katrol Nilai Cepat dan Adil)',
    added: [
      'Kalkulator katrol linear sederhana dengan batas minimal KKM dan plafon maksimal',
      'Statistik rata-rata kelas sebelum dan sesudah katrol',
    ],
    changed: [],
    updated: [],
  },
];
