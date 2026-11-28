import React, { useState } from 'react';
import { FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import {
  AppConfig,
  EraporTemplateType,
  GradeSheet,
  RoundingMode,
} from '../types/kancil';
import {
  generateCapaianDeskripsi,
  recalculateEntries,
} from '../utils/katrolEngine';
import { exportLembarNilaiExcel, exportLembarNilaiPdf } from '../utils/exporter';

interface LembarNilaiViewProps {
  config: AppConfig;
  gradeSheets: GradeSheet[];
  activeSheetId: string;
  onSelectSheet: (id: string) => void;
  onUpdateSheet: (sheet: GradeSheet) => void;
}

const TEMPLATE_META: Record<
  EraporTemplateType,
  { label: string; desc: string }
> = {
  'erapor-kemendikdasmen': {
    label: 'Template Impor e-Rapor Kemendikdasmen',
    desc: 'Susunan kolom (No, NIS, NISN, Nama Peserta Didik, Nilai Akhir bulat, Capaian Kompetensi) menyesuaikan format impor resmi e-Rapor.',
  },
  'leger-trubus-iman': {
    label: 'Leger Resmi Sekolah Trubus Iman',
    desc: 'Menampilkan perbandingan lengkap Nilai Asli, Nilai Katrol, Nilai Akhir, Selisih, Predikat, Ketuntasan KKM, serta Deskripsi.',
  },
  'ringkas-wali-kelas': {
    label: 'Rekap Ringkas Wali Kelas',
    desc: 'Tampilan ringkas untuk evaluasi wali kelas beserta kolom catatan pembinaan santri.',
  },
};

export const LembarNilaiView: React.FC<LembarNilaiViewProps> = ({
  config,
  gradeSheets,
  activeSheetId,
  onSelectSheet,
  onUpdateSheet,
}) => {
  const activeSheet =
    gradeSheets.find((s) => s.id === activeSheetId) || gradeSheets[0];

  const [exportNotice, setExportNotice] = useState<string | null>(null);

  if (!activeSheet) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        Belum ada lembar nilai tersedia. Silakan buat lembar nilai di menu Katrol Nilai terlebih dahulu.
      </div>
    );
  }

  const template = activeSheet.eraporTemplate || 'erapor-kemendikdasmen';

  const handleUpdateSheetSettings = (patch: Partial<GradeSheet>) => {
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

  const handleRegenerateDescriptions = () => {
    const entries = activeSheet.entries.map((e) => ({
      ...e,
      deskripsi: generateCapaianDeskripsi(e.nama, e.predikat, activeSheet.materiPokok),
    }));
    onUpdateSheet({
      ...activeSheet,
      entries,
      updatedAt: new Date().toISOString(),
    });
    setExportNotice('Deskripsi capaian kompetensi berhasil diperbarui otomatis sesuai predikat.');
  };

  const handleInlineField = (
    studentId: string,
    field: 'deskripsi' | 'catatan',
    val: string
  ) => {
    const entries = activeSheet.entries.map((e) =>
      e.studentId === studentId ? { ...e, [field]: val } : e
    );
    onUpdateSheet({
      ...activeSheet,
      entries,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportPdf = async () => {
    await exportLembarNilaiPdf(activeSheet, config, template);
    setExportNotice(
      `PDF ${TEMPLATE_META[template].label} berkop resmi ${config.schoolName} berhasil diunduh.`
    );
  };

  const handleExportExcel = () => {
    exportLembarNilaiExcel(activeSheet, config, template);
    setExportNotice(
      `Excel siap pakai (${TEMPLATE_META[template].label}) berhasil diunduh.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Template Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Lembar Nilai & Penyesuaian Format e-Rapor
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Sesuaikan struktur kolom dan pembulatan angka otomatis agar siap diimpor ke e-Rapor Kemendikdasmen atau Leger Resmi {config.schoolName}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              Unduh PDF Leger Resmi
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Unduh Excel Siap e-Rapor (.xlsx)
            </button>
          </div>
        </div>

        {/* Template Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(Object.keys(TEMPLATE_META) as EraporTemplateType[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleUpdateSheetSettings({ eraporTemplate: key })}
              className={`p-3.5 rounded-lg border text-left transition-colors ${
                template === key
                  ? 'border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 dark:border-emerald-500'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {TEMPLATE_META[key].label}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {TEMPLATE_META[key].desc}
              </p>
            </button>
          ))}
        </div>

        {/* Sheet Selection, Rounding Mode & Materi Pokok */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Pilih Lembar Penilaian
            </label>
            <select
              value={activeSheet.id}
              onChange={(e) => onSelectSheet(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
            >
              {gradeSheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.mapel} — {s.kelas}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Aturan Pembulatan Angka
            </label>
            <select
              value={activeSheet.roundingMode}
              onChange={(e) =>
                handleUpdateSheetSettings({ roundingMode: e.target.value as RoundingMode })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="round">Bulat Standar (e-Rapor Kemendikdasmen)</option>
              <option value="ceil">Bulat Ke Atas (Ramah KKM)</option>
              <option value="floor">Bulat Ke Bawah</option>
              <option value="fixed2">2 Desimal (Leger Internal)</option>
            </select>
          </div>

          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Materi Pokok / Tujuan Pembelajaran (Otomatis untuk Deskripsi e-Rapor)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={activeSheet.materiPokok}
                onChange={(e) =>
                  handleUpdateSheetSettings({ materiPokok: e.target.value })
                }
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                placeholder="Tuliskan materi/TP untuk deskripsi capaian kompetensi..."
              />
              <button
                type="button"
                onClick={handleRegenerateDescriptions}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Buat Deskripsi
              </button>
            </div>
          </div>
        </div>
      </div>

      {exportNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <span>{exportNotice}</span>
          <button type="button" onClick={() => setExportNotice(null)} className="underline ml-4">
            Tutup
          </button>
        </div>
      )}

      {/* Preview Table Adapted to Selected Template */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Pratinjau Struktur Kolom: <strong className="text-slate-900 dark:text-white">{TEMPLATE_META[template].label}</strong>
          </span>
          <span>
            {activeSheet.mapel} · Kelas {activeSheet.kelas} · KKM {activeSheet.kkm}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3 text-center w-10">No</th>
                <th className="py-2.5 px-3">NIS</th>
                {template !== 'ringkas-wali-kelas' && <th className="py-2.5 px-3">NISN</th>}
                <th className="py-2.5 px-3">Nama Peserta Didik</th>
                {template === 'leger-trubus-iman' && (
                  <>
                    <th className="py-2.5 px-3 text-right">Asli</th>
                    <th className="py-2.5 px-3 text-right">Katrol</th>
                  </>
                )}
                <th className="py-2.5 px-3 text-right">
                  {template === 'erapor-kemendikdasmen' ? 'Nilai Akhir (Bulat)' : 'Nilai Akhir'}
                </th>
                <th className="py-2.5 px-3 text-center">Predikat</th>
                {template === 'ringkas-wali-kelas' ? (
                  <>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3">Catatan Wali Kelas</th>
                  </>
                ) : (
                  <th className="py-2.5 px-3">Capaian Kompetensi / Deskripsi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {activeSheet.entries.map((entry, idx) => (
                <tr key={entry.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-500">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {entry.nis}
                  </td>
                  {template !== 'ringkas-wali-kelas' && (
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {entry.nisn}
                    </td>
                  )}
                  <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {entry.nama}
                  </td>
                  {template === 'leger-trubus-iman' && (
                    <>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-500">
                        {entry.nilaiAsli}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-500">
                        {entry.nilaiKatrol.toFixed(2)}
                      </td>
                    </>
                  )}
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-800 dark:text-emerald-400">
                    {template === 'erapor-kemendikdasmen'
                      ? Math.round(entry.nilaiAkhir)
                      : entry.nilaiAkhir}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {entry.predikat}
                  </td>

                  {template === 'ringkas-wali-kelas' ? (
                    <>
                      <td className="py-2.5 px-3 text-center text-xs font-medium">
                        <span
                          className={
                            entry.tuntas
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {entry.tuntas ? 'Tuntas' : 'Perlu Bimbingan'}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={entry.catatan}
                          onChange={(e) =>
                            handleInlineField(entry.studentId, 'catatan', e.target.value)
                          }
                          placeholder="Tambahkan catatan pembinaan..."
                          className="w-full min-w-[200px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                        />
                      </td>
                    </>
                  ) : (
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={entry.deskripsi}
                        onChange={(e) =>
                          handleInlineField(entry.studentId, 'deskripsi', e.target.value)
                        }
                        className="w-full min-w-[320px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100"
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
