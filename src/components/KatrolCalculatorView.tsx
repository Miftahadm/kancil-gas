import React, { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AppConfig,
  GradeSheet,
  KatrolMethod,
  RoundingMode,
  Student,
} from '../types/kancil';
import {
  buildDistributionBins,
  clampScore,
  computeStats,
  createEmptySheet,
  KATROL_METHOD_INFO,
  recalculateEntries,
} from '../utils/katrolEngine';
import { exportKatrolExcel, exportKatrolPdf } from '../utils/exporter';
import { DistributionChart } from './DistributionChart';

interface KatrolCalculatorViewProps {
  config: AppConfig;
  students: Student[];
  gradeSheets: GradeSheet[];
  activeSheetId: string;
  onSelectSheet: (id: string) => void;
  onUpdateSheet: (sheet: GradeSheet) => void;
  onCreateSheet: (sheet: GradeSheet) => void;
  onDeleteSheet: (id: string) => void;
}

export const KatrolCalculatorView: React.FC<KatrolCalculatorViewProps> = ({
  config,
  students,
  gradeSheets,
  activeSheetId,
  onSelectSheet,
  onUpdateSheet,
  onCreateSheet,
  onDeleteSheet,
}) => {
  const activeSheet =
    gradeSheets.find((s) => s.id === activeSheetId) || gradeSheets[0];

  const [newMapel, setNewMapel] = useState('Bahasa Indonesia');
  const [newKelas, setNewKelas] = useState('IX-A');
  const [showNewForm, setShowNewForm] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const uniqueClasses = useMemo(() => {
    const set = new Set(students.map((s) => s.kelas));
    return ['Semua', ...Array.from(set).sort()];
  }, [students]);

  const rawStats = useMemo(
    () =>
      activeSheet
        ? computeStats(
            activeSheet.entries.map((e) => e.nilaiAsli),
            activeSheet.kkm
          )
        : null,
    [activeSheet]
  );

  const katrolStats = useMemo(
    () =>
      activeSheet
        ? computeStats(
            activeSheet.entries.map((e) => e.nilaiAkhir),
            activeSheet.kkm
          )
        : null,
    [activeSheet]
  );

  const bins = useMemo(
    () => (activeSheet ? buildDistributionBins(activeSheet.entries) : []),
    [activeSheet]
  );

  if (!activeSheet || !rawStats || !katrolStats) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Belum ada lembar penilaian. Buat lembar katrol pertama Anda sekarang.
        </p>
        <button
          type="button"
          onClick={() => onCreateSheet(createEmptySheet(students, 'IX-A', 'Matematika', 75))}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-800 text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Buat Lembar Katrol
        </button>
      </div>
    );
  }

  const updateParams = (patch: Partial<GradeSheet>) => {
    const merged = { ...activeSheet, ...patch };
    const entries = recalculateEntries(
      merged.entries.map((e) => ({
        studentId: e.studentId,
        nis: e.nis,
        nisn: e.nisn,
        nama: e.nama,
        kelas: e.kelas,
        nilaiAsli: e.nilaiAsli,
        catatan: e.catatan,
      })),
      merged
    );
    onUpdateSheet({
      ...merged,
      entries,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleScoreChange = (studentId: string, rawVal: string) => {
    const num = rawVal === '' ? 0 : clampScore(Number(rawVal), 0, 100);
    const updatedRaw = activeSheet.entries.map((e) =>
      e.studentId === studentId ? { ...e, nilaiAsli: num } : e
    );
    const entries = recalculateEntries(updatedRaw, activeSheet);
    onUpdateSheet({
      ...activeSheet,
      entries,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSyncStudentsToSheet = () => {
    const targetStudents =
      activeSheet.kelas === 'Semua'
        ? students
        : students.filter((s) => s.kelas === activeSheet.kelas);

    const existingMap = new Map(activeSheet.entries.map((e) => [e.studentId, e]));
    const combinedRaw = targetStudents.map((s) => {
      const prev = existingMap.get(s.id);
      return {
        studentId: s.id,
        nis: s.nis,
        nisn: s.nisn,
        nama: s.nama,
        kelas: s.kelas,
        nilaiAsli: prev ? prev.nilaiAsli : 70,
        catatan: prev ? prev.catatan : '',
      };
    });
    const entries = recalculateEntries(combinedRaw, activeSheet);
    onUpdateSheet({
      ...activeSheet,
      entries,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleApplyBulkScores = () => {
    const tokens = bulkText
      .split(/[\n,;\t\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => Number(t))
      .filter((n) => !Number.isNaN(n));

    if (tokens.length === 0) return;

    const updatedRaw = activeSheet.entries.map((e, idx) => ({
      studentId: e.studentId,
      nis: e.nis,
      nisn: e.nisn,
      nama: e.nama,
      kelas: e.kelas,
      nilaiAsli: idx < tokens.length ? clampScore(tokens[idx], 0, 100) : e.nilaiAsli,
      catatan: e.catatan,
    }));

    const entries = recalculateEntries(updatedRaw, activeSheet);
    onUpdateSheet({
      ...activeSheet,
      entries,
      updatedAt: new Date().toISOString(),
    });
    setShowBulkPaste(false);
    setBulkText('');
  };

  const handleCreateNewSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createEmptySheet(students, newKelas, newMapel.trim() || 'Mata Pelajaran', 75);
    onCreateSheet(created);
    setShowNewForm(false);
  };

  const handleExportPdf = async () => {
    await exportKatrolPdf(activeSheet, config);
    setExportStatus('File PDF Berita Acara Katrol resmi Sekolah Trubus Iman berhasil diunduh.');
  };

  const handleExportExcel = () => {
    exportKatrolExcel(activeSheet, config);
    setExportStatus('File Excel Analisis Katrol resmi Sekolah Trubus Iman berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Sheet Switcher & Official Exports */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Lembar Aktif:
            <select
              value={activeSheet.id}
              onChange={(e) => onSelectSheet(e.target.value)}
              className="ml-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-white"
            >
              {gradeSheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.mapel} — {s.kelas} ({s.entries.length} Santri)
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowNewForm(!showNewForm)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Lembar Baru
          </button>

          {gradeSheets.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteSheet(activeSheet.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus Lembar
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            Unduh PDF (Kop Resmi)
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Unduh Excel (.xlsx)
          </button>
        </div>
      </div>

      {exportStatus && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <span>{exportStatus}</span>
          <button type="button" onClick={() => setExportStatus(null)} className="underline ml-4">
            Tutup
          </button>
        </div>
      )}

      {showNewForm && (
        <form
          onSubmit={handleCreateNewSheet}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Mata Pelajaran
            </label>
            <input
              type="text"
              required
              value={newMapel}
              onChange={(e) => setNewMapel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              placeholder="Contoh: Bahasa Arab"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Kelas Santri
            </label>
            <select
              value={newKelas}
              onChange={(e) => setNewKelas(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
            >
              {uniqueClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900"
            >
              Buat Sekarang
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Two-Zone Sandbox Layout (Interactive Chart + Score Grid on Left, Control Deck on Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Main Zone: Chart + Statistics + Score Table */}
        <div className="xl:col-span-8 space-y-6">
          {/* Distribution Chart Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <DistributionChart
              bins={bins}
              rawMean={rawStats.mean}
              katrolMean={katrolStats.mean}
              kkm={activeSheet.kkm}
            />

            {/* Before vs After Quantitative Comparison */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Minimum (Asli → Katrol)</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {rawStats.min.toFixed(0)} → <span className="text-emerald-700 dark:text-emerald-400">{katrolStats.min}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Maksimum (Asli → Katrol)</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {rawStats.max.toFixed(0)} → <span className="text-emerald-700 dark:text-emerald-400">{katrolStats.max}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Simpangan Baku (σ)</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {rawStats.stdDev.toFixed(2)} → <span className="text-emerald-700 dark:text-emerald-400">{katrolStats.stdDev.toFixed(2)}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Tuntas KKM ({activeSheet.kkm})</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {rawStats.passCount}/{rawStats.count} →{' '}
                  <span className="text-emerald-700 dark:text-emerald-400">
                    {katrolStats.passCount}/{katrolStats.count} ({katrolStats.passRate.toFixed(0)}%)
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Score Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Daftar Nilai Santri — {activeSheet.mapel} ({activeSheet.kelas})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ubah Nilai Asli langsung di tabel atau tempel daftar nilai dari Excel.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSyncStudentsToSheet}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Users className="w-3.5 h-3.5" />
                  Tarik Data Santri Kelas
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkPaste(!showBulkPaste)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tempel Nilai Massal
                </button>
              </div>
            </div>

            {showBulkPaste && (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Tempel deretan Nilai Asli dari kolom Excel (pisahkan dengan baris baru atau koma):
                </label>
                <textarea
                  rows={3}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Contoh: 58, 86, 49, 74, 63..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs font-mono text-slate-900 dark:text-white"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyBulkScores}
                    className="px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-medium"
                  >
                    Terapkan ke Tabel
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBulkPaste(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-2.5 px-3 text-center w-10">No</th>
                    <th className="py-2.5 px-3">NIS</th>
                    <th className="py-2.5 px-3">Nama Santri</th>
                    <th className="py-2.5 px-3 text-right w-28">Nilai Asli</th>
                    <th className="py-2.5 px-3 text-right">Katrol</th>
                    <th className="py-2.5 px-3 text-right">Nilai Akhir</th>
                    <th className="py-2.5 px-3 text-right">Selisih</th>
                    <th className="py-2.5 px-3 text-center">Predikat</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {activeSheet.entries.map((entry, idx) => (
                    <tr
                      key={entry.studentId}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {entry.nis}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {entry.nama}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={entry.nilaiAsli}
                          onChange={(e) => handleScoreChange(entry.studentId, e.target.value)}
                          aria-label={`Nilai asli ${entry.nama}`}
                          className="w-20 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-right font-mono text-sm text-slate-900 dark:text-white focus:border-emerald-700 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400">
                        {entry.nilaiKatrol.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-800 dark:text-emerald-400">
                        {entry.nilaiAkhir}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono text-xs ${
                          entry.selisih >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {entry.selisih >= 0 ? `+${entry.selisih}` : entry.selisih}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {entry.predikat}
                      </td>
                      <td className="py-2 px-3 text-center text-xs font-medium">
                        <span
                          className={
                            entry.tuntas
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {entry.tuntas ? 'Tuntas' : 'Belum Tuntas'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Zone: Control Deck */}
        <aside className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5 xl:sticky xl:top-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Panel Kalibrasi Katrol
            </h2>
            <button
              type="button"
              onClick={() =>
                updateParams({
                  kkm: 75,
                  method: 'linear',
                  targetMin: 75,
                  targetMax: 96,
                  powerExponent: 0.65,
                  additiveBonus: 12,
                  roundingMode: 'round',
                })
              }
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          {/* Sheet Metadata */}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Judul Penilaian
              </label>
              <input
                type="text"
                value={activeSheet.judul}
                onChange={(e) => updateParams({ judul: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Mata Pelajaran
              </label>
              <input
                type="text"
                value={activeSheet.mapel}
                onChange={(e) => updateParams({ mapel: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Guru Pengampu
              </label>
              <input
                type="text"
                value={activeSheet.guru}
                onChange={(e) => updateParams({ guru: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Katrol Method Selector */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
              Metode Katrol Nilai
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(KATROL_METHOD_INFO) as KatrolMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateParams({ method: m })}
                  className={`px-3 py-2 rounded-lg text-xs font-medium text-left border transition-colors ${
                    activeSheet.method === m
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-500 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {KATROL_METHOD_INFO[m].name.split(' (')[0]}
                </button>
              ))}
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
              <p className="font-mono text-[11px] text-emerald-800 dark:text-emerald-300 break-words">
                {KATROL_METHOD_INFO[activeSheet.method].formula}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                {KATROL_METHOD_INFO[activeSheet.method].summary}
              </p>
            </div>
          </div>

          {/* Sliders with Explicit Labels and Numeric Units */}
          <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">KKM Sekolah</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {activeSheet.kkm} poin
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={90}
                value={activeSheet.kkm}
                onChange={(e) => updateParams({ kkm: Number(e.target.value) })}
                className="w-full accent-emerald-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">Batas Bawah Target (T_min)</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {activeSheet.targetMin} poin
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={95}
                value={activeSheet.targetMin}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateParams({
                    targetMin: val,
                    targetMax: Math.max(val, activeSheet.targetMax),
                  });
                }}
                className="w-full accent-emerald-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700 dark:text-slate-200">Plafon Maksimal (T_max)</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {activeSheet.targetMax} poin
                </span>
              </div>
              <input
                type="range"
                min={activeSheet.targetMin}
                max={100}
                value={activeSheet.targetMax}
                onChange={(e) => updateParams({ targetMax: Number(e.target.value) })}
                className="w-full accent-emerald-700"
              />
            </div>

            {activeSheet.method === 'curve' && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Eksponen Kurva (p)</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {activeSheet.powerExponent.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={0.95}
                  step={0.05}
                  value={activeSheet.powerExponent}
                  onChange={(e) => updateParams({ powerExponent: Number(e.target.value) })}
                  className="w-full accent-amber-600"
                />
              </div>
            )}

            {activeSheet.method === 'additive' && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Bonus Tambahan (Δ)</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    +{activeSheet.additiveBonus} poin
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={activeSheet.additiveBonus}
                  onChange={(e) => updateParams({ additiveBonus: Number(e.target.value) })}
                  className="w-full accent-amber-600"
                />
              </div>
            )}

            {activeSheet.method === 'zscore' && (
              <>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-200">Rata-rata Target (μ)</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {activeSheet.targetMean} poin
                    </span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={92}
                    value={activeSheet.targetMean}
                    onChange={(e) => updateParams({ targetMean: Number(e.target.value) })}
                    className="w-full accent-amber-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-200">Simpangan Target (σ)</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {activeSheet.targetStdDev} poin
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={15}
                    value={activeSheet.targetStdDev}
                    onChange={(e) => updateParams({ targetStdDev: Number(e.target.value) })}
                    className="w-full accent-amber-600"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                Mode Pembulatan Nilai
              </label>
              <select
                value={activeSheet.roundingMode}
                onChange={(e) => updateParams({ roundingMode: e.target.value as RoundingMode })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="round">Bulat Standar (e-Rapor Kemendikdasmen)</option>
                <option value="ceil">Bulat Ke Atas (Ramah KKM)</option>
                <option value="floor">Bulat Ke Bawah</option>
                <option value="fixed2">2 Angka Desimal</option>
              </select>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
