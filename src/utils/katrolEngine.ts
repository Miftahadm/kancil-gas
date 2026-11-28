import {
  GradeEntry,
  GradeSheet,
  GradeStats,
  KatrolMethod,
  RoundingMode,
  Student,
} from '../types/kancil';

export interface RawEntryInput {
  studentId: string;
  nis: string;
  nisn: string;
  nama: string;
  kelas: string;
  nilaiAsli: number;
  catatan?: string;
}

export interface KatrolParams {
  kkm: number;
  method: KatrolMethod;
  targetMin: number;
  targetMax: number;
  powerExponent: number;
  additiveBonus: number;
  targetMean: number;
  targetStdDev: number;
  roundingMode: RoundingMode;
  materiPokok: string;
}

export function clampScore(val: number, min = 0, max = 100): number {
  if (Number.isNaN(val) || !Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function applyRounding(value: number, mode: RoundingMode): number {
  switch (mode) {
    case 'round':
      return Math.round(value);
    case 'ceil':
      return Math.ceil(value);
    case 'floor':
      return Math.floor(value);
    case 'fixed2':
      return Number(value.toFixed(2));
    case 'none':
    default:
      return Number(value.toFixed(2));
  }
}

export function getPredikat(nilai: number, kkm: number): 'A' | 'B' | 'C' | 'D' {
  const interval = (100 - kkm) / 3;
  if (nilai >= kkm + 2 * interval) return 'A';
  if (nilai >= kkm + interval) return 'B';
  if (nilai >= kkm) return 'C';
  return 'D';
}

export function generateCapaianDeskripsi(
  nama: string,
  predikat: 'A' | 'B' | 'C' | 'D',
  materiPokok: string
): string {
  const materi = materiPokok.trim() || 'kompetensi dasar mata pelajaran';
  const firstName = nama.trim().split(' ')[0] || 'Peserta didik';
  switch (predikat) {
    case 'A':
      return `${firstName} menunjukkan penguasaan sangat baik dan konsisten dalam ${materi}.`;
    case 'B':
      return `${firstName} menunjukkan penguasaan baik dan mampu menerapkan konsep pada ${materi}.`;
    case 'C':
      return `${firstName} cukup menguasai ${materi}, namun perlu penguatan latihan pada beberapa indikator.`;
    case 'D':
    default:
      return `${firstName} memerlukan pendampingan dan bimbingan lanjutan dalam memahami ${materi}.`;
  }
}

export function computeStats(values: number[], kkm: number): GradeStats {
  if (values.length === 0) {
    return {
      count: 0,
      mean: 0,
      median: 0,
      min: 0,
      max: 0,
      stdDev: 0,
      passCount: 0,
      failCount: 0,
      passRate: 0,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const min = sorted[0];
  const max = sorted[count - 1];
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count;
  const stdDev = Math.sqrt(variance);
  const passCount = sorted.filter((v) => v >= kkm).length;
  const failCount = count - passCount;
  const passRate = (passCount / count) * 100;

  return {
    count,
    mean,
    median,
    min,
    max,
    stdDev,
    passCount,
    failCount,
    passRate,
  };
}

/**
 * Core Fair Normalization (Katrol) Engine.
 * Preserves relative rank order while lifting class distribution cleanly into [targetMin, targetMax].
 */
export function recalculateEntries(
  rawEntries: RawEntryInput[],
  params: KatrolParams
): GradeEntry[] {
  if (rawEntries.length === 0) return [];

  const sanitizedRaw = rawEntries.map((item) => clampScore(item.nilaiAsli, 0, 100));
  const rawStats = computeStats(sanitizedRaw, params.kkm);
  const minAsli = rawStats.min;
  const maxAsli = rawStats.max;

  const tMin = clampScore(params.targetMin, 0, 100);
  const tMax = clampScore(Math.max(tMin, params.targetMax), tMin, 100);

  return rawEntries.map((entry, idx) => {
    const asli = sanitizedRaw[idx];
    let katrol = asli;

    if (params.method === 'linear') {
      if (maxAsli === minAsli) {
        katrol = Math.max(asli, tMin);
      } else {
        const ratio = (asli - minAsli) / (maxAsli - minAsli);
        katrol = tMin + ratio * (tMax - tMin);
      }
    } else if (params.method === 'curve') {
      // Square-root / Power curve boost scaled cleanly inside [tMin, tMax]
      const exp = Math.min(1, Math.max(0.2, params.powerExponent || 0.65));
      const normalized = asli / 100;
      const curved = Math.pow(normalized, exp);
      if (maxAsli === minAsli) {
        katrol = Math.max(asli, tMin);
      } else {
        const minCurved = Math.pow(minAsli / 100, exp);
        const maxCurved = Math.pow(maxAsli / 100, exp);
        const denom = maxCurved - minCurved || 1;
        katrol = tMin + ((curved - minCurved) / denom) * (tMax - tMin);
      }
    } else if (params.method === 'additive') {
      const lifted = asli + (params.additiveBonus || 0);
      katrol = Math.min(tMax, Math.max(tMin, lifted));
    } else if (params.method === 'zscore') {
      const sd = rawStats.stdDev;
      if (sd < 0.0001) {
        katrol = clampScore(params.targetMean, tMin, tMax);
      } else {
        const z = (asli - rawStats.mean) / sd;
        katrol = clampScore(params.targetMean + z * (params.targetStdDev || 6), tMin, tMax);
      }
    }

    const katrolRounded = Number(clampScore(katrol, 0, 100).toFixed(2));
    const nilaiAkhir = clampScore(applyRounding(katrolRounded, params.roundingMode), 0, 100);
    const selisih = Number((nilaiAkhir - asli).toFixed(2));
    const predikat = getPredikat(nilaiAkhir, params.kkm);
    const tuntas = nilaiAkhir >= params.kkm;
    const deskripsi = generateCapaianDeskripsi(entry.nama, predikat, params.materiPokok);

    return {
      studentId: entry.studentId,
      nis: entry.nis,
      nisn: entry.nisn,
      nama: entry.nama,
      kelas: entry.kelas,
      nilaiAsli: asli,
      nilaiKatrol: katrolRounded,
      nilaiAkhir,
      selisih,
      predikat,
      tuntas,
      deskripsi,
      catatan: entry.catatan || '',
    };
  });
}

export interface HistogramBin {
  label: string;
  rangeMin: number;
  rangeMax: number;
  rawCount: number;
  katrolCount: number;
}

export function buildDistributionBins(entries: GradeEntry[]): HistogramBin[] {
  const ranges = [
    { label: '0–49', min: 0, max: 49.99 },
    { label: '50–59', min: 50, max: 59.99 },
    { label: '60–69', min: 60, max: 69.99 },
    { label: '70–79', min: 70, max: 79.99 },
    { label: '80–89', min: 80, max: 89.99 },
    { label: '90–100', min: 90, max: 100 },
  ];

  return ranges.map((r) => ({
    label: r.label,
    rangeMin: r.min,
    rangeMax: r.max,
    rawCount: entries.filter((e) => e.nilaiAsli >= r.min && e.nilaiAsli <= r.max).length,
    katrolCount: entries.filter((e) => e.nilaiAkhir >= r.min && e.nilaiAkhir <= r.max).length,
  }));
}

export const KATROL_METHOD_INFO: Record<
  KatrolMethod,
  { name: string; formula: string; summary: string }
> = {
  linear: {
    name: 'Linear Min-Max (Proporsional)',
    formula: 'N_katrol = T_min + ((N_asli - Min) / (Max - Min)) × (T_max - T_min)',
    summary: 'Memetakan nilai terendah ke batas bawah dan tertinggi ke plafon secara adil tanpa mengubah urutan peringkat.',
  },
  curve: {
    name: 'Kurva Akar / Power Boost',
    formula: 'N_katrol = T_min + ((N^p - Min^p) / (Max^p - Min^p)) × (T_max - T_min)',
    summary: 'Memberikan dorongan lebih besar pada nilai rendah sambil menjaga selisih nilai tinggi tetap terkendali.',
  },
  additive: {
    name: 'Penambahan Merata + Plafon',
    formula: 'N_katrol = min(T_max, max(T_min, N_asli + Δ))',
    summary: 'Menambah poin bonus yang sama kepada seluruh santri dengan pembatas plafon atas dan lantai KKM.',
  },
  zscore: {
    name: 'Standardisasi Z-Score',
    formula: 'N_katrol = μ_target + ((N_asli - μ) / σ) × σ_target',
    summary: 'Menyesuaikan rata-rata dan sebaran simpangan baku kelas ke distribusi target yang seragam.',
  },
};

export function createEmptySheet(students: Student[], kelas: string, mapel: string, kkm = 75): GradeSheet {
  const filtered = kelas === 'Semua' ? students : students.filter((s) => s.kelas === kelas);
  const params: KatrolParams = {
    kkm,
    method: 'linear',
    targetMin: kkm,
    targetMax: 96,
    powerExponent: 0.65,
    additiveBonus: 10,
    targetMean: 82,
    targetStdDev: 6,
    roundingMode: 'round',
    materiPokok: `Kompetensi Dasar ${mapel}`,
  };

  const entries = recalculateEntries(
    filtered.map((s) => ({
      studentId: s.id,
      nis: s.nis,
      nisn: s.nisn,
      nama: s.nama,
      kelas: s.kelas,
      nilaiAsli: 70,
      catatan: '',
    })),
    params
  );

  return {
    id: `sheet-${Date.now()}`,
    judul: `Penilaian Sumatif ${mapel}`,
    mapel,
    kelas,
    guru: 'Guru Mata Pelajaran',
    ...params,
    eraporTemplate: 'erapor-kemendikdasmen',
    entries,
    updatedAt: new Date().toISOString(),
  };
}
