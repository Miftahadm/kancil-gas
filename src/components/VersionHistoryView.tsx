import React, { useState } from 'react';
import { FileSpreadsheet, FileText, GitCommitHorizontal } from 'lucide-react';
import { AppConfig, VersionEntry } from '../types/kancil';
import {
  exportVersionHistoryExcel,
  exportVersionHistoryPdf,
} from '../utils/exporter';

interface VersionHistoryViewProps {
  config: AppConfig;
  history: VersionEntry[];
}

export const VersionHistoryView: React.FC<VersionHistoryViewProps> = ({
  config,
  history,
}) => {
  const [sourceFilter, setSourceFilter] = useState<'all' | VersionEntry['source']>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const filtered =
    sourceFilter === 'all'
      ? history
      : history.filter((v) => v.source === sourceFilter);

  const sourceLabel: Record<VersionEntry['source'], string> = {
    system: 'Rilis Sistem',
    admin: 'Pembaruan Admin',
    'github-sync': 'Sinkronisasi GitHub',
    'data-auto': 'Otomatis Data',
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Otomasi Riwayat Versi & Catatan Pembaruan
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Setiap pembaruan sistem, perubahan pengaturan Admin, impor data santri, dan sinkronisasi GitHub tercatat otomatis secara berurutan dari masa ke masa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                await exportVersionHistoryPdf(filtered, config);
                setNotice('PDF Catatan Rilis resmi Sekolah Trubus Iman berhasil diunduh.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              Unduh PDF
            </button>
            <button
              type="button"
              onClick={() => {
                exportVersionHistoryExcel(filtered, config);
                setNotice('Excel Riwayat Versi resmi Sekolah Trubus Iman berhasil diunduh.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Unduh Excel (.xlsx)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'github-sync', label: 'Sinkronisasi GitHub' },
              { id: 'admin', label: 'Admin' },
              { id: 'data-auto', label: 'Otomatis Data' },
              { id: 'system', label: 'Sistem' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                sourceFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline ml-4">
            Tutup
          </button>
        </div>
      )}

      {/* Timeline List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
        {filtered.map((entry) => (
          <article key={entry.id} className="p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <GitCommitHorizontal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  v{entry.version}
                </span>
                <span aria-hidden="true">·</span>
                <span className="uppercase font-medium text-emerald-700 dark:text-emerald-400">
                  {entry.type}
                </span>
                <span aria-hidden="true">·</span>
                <span>{sourceLabel[entry.source]}</span>
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {new Date(entry.date).toLocaleString('id-ID')}
              </span>
            </div>

            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {entry.title}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              {entry.added.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5">
                    Penambahan (Added)
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside">
                    {entry.added.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {entry.changed.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1.5">
                    Perubahan (Changed)
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside">
                    {entry.changed.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {entry.updated.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-sky-700 dark:text-sky-400 mb-1.5">
                    Pembaruan (Updated)
                  </p>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside">
                    {entry.updated.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
