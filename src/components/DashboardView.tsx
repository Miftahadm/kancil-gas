import React, { useState } from 'react';
import {
  Bell,
  Calculator,
  Cloud,
  Download,
  FileSpreadsheet,
  GitBranch,
  HardDrive,
  Lock,
  RefreshCw,
  Share2,
  Smartphone,
  Users,
} from 'lucide-react';
import {
  Announcement,
  AppConfig,
  GradeSheet,
  Student,
  VersionEntry,
} from '../types/kancil';
import { computeStats } from '../utils/katrolEngine';
import { downloadAndShareApk, ShareApkResult } from '../utils/apkShare';
import { useNetworkOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export type AppTab = 'dashboard' | 'katrol' | 'lembar' | 'santri' | 'versi';

interface DashboardViewProps {
  config: AppConfig;
  students: Student[];
  gradeSheets: GradeSheet[];
  announcements: Announcement[];
  versionHistory: VersionEntry[];
  isSyncing: boolean;
  syncFeedback: { type: 'success' | 'error' | 'info'; text: string } | null;
  onSwitchToOffline: () => void;
  onTriggerOnlineSync: () => void;
  onNavigate: (tab: AppTab) => void;
  onOpenAdmin: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  config,
  students,
  gradeSheets,
  announcements,
  versionHistory,
  isSyncing,
  syncFeedback,
  onSwitchToOffline,
  onTriggerOnlineSync,
  onNavigate,
  onOpenAdmin,
}) => {
  const networkOnline = useNetworkOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [shareResult, setShareResult] = useState<ShareApkResult | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  const activeSheet = gradeSheets[0];
  const activeStats = activeSheet
    ? computeStats(
        activeSheet.entries.map((e) => e.nilaiAkhir),
        activeSheet.kkm
      )
    : null;

  const handleShareApk = async () => {
    setIsSharing(true);
    try {
      const res = await downloadAndShareApk(config);
      setShareResult(res);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Split: Institutional Info + Editable Thumbnail */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{config.schoolName}</span>
              <span aria-hidden="true">·</span>
              <span>Tahun Ajaran {config.academicYear} ({config.semester})</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">v{config.currentVersion}</span>
            </div>

            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white overflow-hidden flex items-center justify-center">
                <img
                  src={config.logoUrl}
                  alt={`Logo ${config.schoolName}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain p-1"
                />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  KANCIL Modern — Katrol Nilai Cepat dan Adil
                </h1>
              </div>
            </div>

            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
              {config.appDescription}
            </p>
          </div>

          {/* Dual Mode Controls & Primary Actions */}
          <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={onSwitchToOffline}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    config.syncMode === 'offline'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  Mode Offline (Perangkat)
                </button>
                <button
                  type="button"
                  onClick={onTriggerOnlineSync}
                  disabled={isSyncing}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    config.syncMode === 'online'
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Cloud className="w-3.5 h-3.5" />
                  {isSyncing ? 'Menyinkronkan...' : 'Mode Online (GitHub)'}
                </button>
              </div>

              <span className="text-xs text-slate-500 dark:text-slate-400">
                Jaringan: {networkOnline ? 'Terhubung' : 'Offline'}
                {config.lastSyncAt && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Sinkron terakhir {new Date(config.lastSyncAt).toLocaleString('id-ID')}
                  </>
                )}
              </span>
            </div>

            {syncFeedback && (
              <div
                className={`rounded-lg px-3.5 py-2.5 text-xs border ${
                  syncFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                    : syncFeedback.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                {syncFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleShareApk}
                disabled={isSharing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                {isSharing ? 'Menyiapkan APK...' : 'Unduh & Bagikan APK via WA'}
              </button>

              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  Instal Aplikasi Android
                </button>
              )}

              {!isInstalled && isIOS && !isInstallable && (
                <button
                  type="button"
                  onClick={() => setShowIosGuide(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  Instal di iPhone / iPad
                </button>
              )}

              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                Kelola Admin
              </button>
            </div>
          </div>
        </div>

        {/* Right: Editable Campus / App Thumbnail */}
        <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-slate-900">
          {!thumbFailed && config.thumbnailUrl ? (
            <img
              src={config.thumbnailUrl}
              alt={`Thumbnail ${config.schoolName}`}
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-900 to-slate-900 p-8 text-center">
              <p className="text-sm font-medium text-emerald-100">{config.schoolName}</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs font-medium text-amber-300">
              {config.foundationName}
            </p>
            <p className="text-base font-semibold text-white mt-1">
              {config.schoolName} — Sistem Akademik Terpadu
            </p>
            <p className="text-xs text-slate-200 mt-1 line-clamp-2">
              Database tersimpan lokal di perangkat. Sinkronisasi GitHub memperbarui master santri & info pusat secara otomatis.
            </p>
          </div>
        </div>
      </section>

      {/* APK Download & WhatsApp Share Confirmation Panel */}
      {shareResult && (
        <section className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Unduhan Dimulai: <span className="font-mono">{shareResult.fileName}</span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{shareResult.message}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={shareResult.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              Kirim Pesan via WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setShareResult(null)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
          </div>
        </section>
      )}

      {/* Full-Width 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Santri Terdaftar</p>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {students.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tersimpan lokal di perangkat
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Lembar Nilai Tersimpan</p>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {gradeSheets.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {activeSheet ? `${activeSheet.mapel} (${activeSheet.kelas})` : 'Siap dibuat'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Rata-Rata Hasil Katrol</p>
          <p className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {activeStats ? activeStats.mean.toFixed(1) : '0.0'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {activeStats
              ? `Ketuntasan ${activeStats.passRate.toFixed(0)}% (KKM ${activeSheet.kkm})`
              : 'Belum ada nilai'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Versi & Riwayat Rilis</p>
          <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            v{config.currentVersion}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {versionHistory.length} catatan versi otomatis
          </p>
        </div>
      </section>

      {/* Main Content Grid: Pengumuman Pusat + Akses Modul */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pengumuman & Info Pusat */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Pengumuman & Info Pusat
              </h2>
            </div>
            <button
              type="button"
              onClick={onTriggerOnlineSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Perbarui dari GitHub
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {announcements.map((ann) => (
              <article key={ann.id} className="py-4 first:pt-1 last:pb-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={
                      ann.priority === 'penting'
                        ? 'font-semibold text-amber-700 dark:text-amber-400'
                        : 'font-medium text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {ann.priority === 'penting' ? 'Penting' : 'Informasi'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{ann.date}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ann.author}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {ann.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {ann.body}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Modul Akses Cepat */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Modul Kerja KANCIL Modern
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('katrol')}
              className="w-full py-3.5 flex items-start justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <Calculator className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Katrol Nilai Cepat & Adil
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Kalibrasi Linear, Kurva Akar, Tambah Plafon & Z-Score dengan grafik real-time.
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                Buka
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('lembar')}
              className="w-full py-3.5 flex items-start justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Lembar Nilai & Template e-Rapor
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Penyesuaian kolom & pembulatan otomatis siap impor e-Rapor Kemendikdasmen.
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                Buka
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('santri')}
              className="w-full py-3.5 flex items-start justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <Users className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Data Master Santri & Kelas
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Kelola NIS, NISN, impor Excel/CSV, dan cetak PDF resmi Sekolah Trubus Iman.
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                Buka
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('versi')}
              className="w-full py-3.5 flex items-start justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <GitBranch className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Otomasi Riwayat Versi
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Catatan perubahan otomatis dari masa ke masa beserta rincian pembaruan.
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                Buka
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* iOS Safari Install Guide Modal */}
      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Instal KANCIL Modern di iPhone / iPad
            </h3>
            <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside">
              <li>Ketuk ikon <strong>Bagikan (Share)</strong> pada bilah Safari.</li>
              <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
              <li>Aplikasi siap dijalankan dalam mode Offline penuh.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full py-2.5 rounded-lg bg-emerald-800 text-white text-sm font-medium"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
