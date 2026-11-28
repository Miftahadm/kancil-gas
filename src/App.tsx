import React, { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import {
  Announcement,
  AppConfig,
  GradeSheet,
  Student,
  VersionEntry,
} from './types/kancil';
import {
  createAutoVersionEntry,
  loadPersistedState,
  saveAnnouncements,
  saveAppConfig,
  saveGradeSheets,
  saveStudents,
  saveVersionHistory,
} from './db/storage';
import { DEFAULT_APP_CONFIG } from './data/defaults';
import { syncWithGithubCenter } from './utils/syncEngine';
import { AppTab, DashboardView } from './components/DashboardView';
import { KatrolCalculatorView } from './components/KatrolCalculatorView';
import { LembarNilaiView } from './components/LembarNilaiView';
import { DataSantriView } from './components/DataSantriView';
import { VersionHistoryView } from './components/VersionHistoryView';
import { AdminModal } from './components/AdminModal';
import { useNetworkOnlineStatus } from './hooks/usePWAInstall';

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [students, setStudents] = useState<Student[]>([]);
  const [gradeSheets, setGradeSheets] = useState<GradeSheet[]>([]);
  const [activeSheetId, setActiveSheetId] = useState<string>('');
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [versionHistory, setVersionHistory] = useState<VersionEntry[]>([]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);

  const networkOnline = useNetworkOnlineStatus();

  useEffect(() => {
    let mounted = true;
    loadPersistedState().then((state) => {
      if (!mounted) return;
      setConfig(state.appConfig);
      setStudents(state.students);
      setGradeSheets(state.gradeSheets);
      setActiveSheetId(state.gradeSheets[0]?.id || '');
      setAnnouncements(state.announcements);
      setVersionHistory(state.versionHistory);
      setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const appendVersionEntry = async (
    baseConfig: AppConfig,
    params: {
      type: 'major' | 'minor' | 'patch';
      source: VersionEntry['source'];
      title: string;
      added?: string[];
      changed?: string[];
      updated?: string[];
    }
  ) => {
    const { nextVersion, entry } = createAutoVersionEntry(
      baseConfig.currentVersion,
      params
    );
    const nextConfig = { ...baseConfig, currentVersion: nextVersion };
    const nextHistory = [entry, ...versionHistory];
    setConfig(nextConfig);
    setVersionHistory(nextHistory);
    await Promise.all([
      saveAppConfig(nextConfig),
      saveVersionHistory(nextHistory),
    ]);
  };

  const handleSwitchToOffline = async () => {
    const nextConfig: AppConfig = { ...config, syncMode: 'offline' };
    setConfig(nextConfig);
    await saveAppConfig(nextConfig);
    setSyncFeedback({
      type: 'info',
      text: 'Mode Offline aktif. Seluruh data katrol, santri, dan lembar nilai berjalan dari penyimpanan lokal perangkat.',
    });
  };

  const handleTriggerOnlineSync = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    const outcome = await syncWithGithubCenter(
      config,
      students,
      announcements
    );
    setConfig(outcome.updatedConfig);
    setStudents(outcome.mergedStudents);
    setAnnouncements(outcome.mergedAnnouncements);

    let nextHistory = versionHistory;
    if (outcome.newVersionEntry) {
      nextHistory = [outcome.newVersionEntry, ...versionHistory];
      setVersionHistory(nextHistory);
    }

    await Promise.all([
      saveAppConfig(outcome.updatedConfig),
      saveStudents(outcome.mergedStudents),
      saveAnnouncements(outcome.mergedAnnouncements),
      saveVersionHistory(nextHistory),
    ]);

    setSyncFeedback({
      type: outcome.success ? 'success' : 'error',
      text: outcome.message,
    });
    setIsSyncing(false);
  };

  const handleUpdateSheet = async (updated: GradeSheet) => {
    const next = gradeSheets.map((s) => (s.id === updated.id ? updated : s));
    setGradeSheets(next);
    await saveGradeSheets(next);
  };

  const handleCreateSheet = async (created: GradeSheet) => {
    const next = [created, ...gradeSheets];
    setGradeSheets(next);
    setActiveSheetId(created.id);
    await saveGradeSheets(next);
  };

  const handleDeleteSheet = async (id: string) => {
    const next = gradeSheets.filter((s) => s.id !== id);
    setGradeSheets(next);
    if (activeSheetId === id) {
      setActiveSheetId(next[0]?.id || '');
    }
    await saveGradeSheets(next);
  };

  const handleAddStudent = async (student: Student) => {
    const next = [student, ...students];
    setStudents(next);
    await saveStudents(next);
  };

  const handleImportStudents = async (imported: Student[]) => {
    const map = new Map(students.map((s) => [s.nis, s]));
    let addedCount = 0;
    imported.forEach((item) => {
      if (!map.has(item.nis)) addedCount++;
      map.set(item.nis, item);
    });
    const next = Array.from(map.values());
    setStudents(next);
    await saveStudents(next);

    if (addedCount > 0) {
      await appendVersionEntry(config, {
        type: 'patch',
        source: 'data-auto',
        title: `Impor Data Santri (+${addedCount} Santri Baru)`,
        added: [`${addedCount} santri baru diimpor ke database lokal perangkat`],
      });
    }
  };

  const handleDeleteStudent = async (id: string) => {
    const next = students.filter((s) => s.id !== id);
    setStudents(next);
    await saveStudents(next);
  };

  const handleAdminSaveConfig = async (
    nextConfig: AppConfig,
    changeSummary: { added?: string[]; changed?: string[]; updated?: string[] }
  ) => {
    const hasChanges =
      (changeSummary.added?.length || 0) > 0 ||
      (changeSummary.changed?.length || 0) > 0 ||
      (changeSummary.updated?.length || 0) > 0;

    if (hasChanges) {
      await appendVersionEntry(nextConfig, {
        type: 'patch',
        source: 'admin',
        title: 'Pembaruan Pengaturan Aplikasi oleh Admin',
        added: changeSummary.added,
        changed: changeSummary.changed,
        updated: changeSummary.updated,
      });
    } else {
      setConfig(nextConfig);
      await saveAppConfig(nextConfig);
    }
  };

  const handleSaveAnnouncements = async (nextAnn: Announcement[]) => {
    setAnnouncements(nextAnn);
    await saveAnnouncements(nextAnn);
  };

  const handleManualVersionRelease = async (params: {
    type: 'major' | 'minor' | 'patch';
    title: string;
    added: string[];
    changed: string[];
    updated: string[];
  }) => {
    await appendVersionEntry(config, {
      type: params.type,
      source: 'admin',
      title: params.title,
      added: params.added,
      changed: params.changed,
      updated: params.updated,
    });
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'katrol', label: 'Katrol Nilai' },
    { id: 'lembar', label: 'Lembar Nilai' },
    { id: 'santri', label: 'Data Santri' },
    { id: 'versi', label: 'Riwayat Versi' },
  ];

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-600 dark:text-slate-300">
        Memuat database lokal KANCIL Modern...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single Text Element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            KANCIL Modern
          </button>

          {/* Zone 2: 5 Concise Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-emerald-700 text-emerald-800 dark:text-emerald-400'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action Button (+ mobile menu toggle on small viewports) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTriggerOnlineSync}
              disabled={isSyncing}
              className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSyncing ? 'Menyinkronkan...' : 'Mode Online'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Menu navigasi"
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  activeTab === item.id
                    ? 'bg-emerald-800 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            config={config}
            students={students}
            gradeSheets={gradeSheets}
            announcements={announcements}
            versionHistory={versionHistory}
            isSyncing={isSyncing}
            syncFeedback={syncFeedback}
            onSwitchToOffline={handleSwitchToOffline}
            onTriggerOnlineSync={handleTriggerOnlineSync}
            onNavigate={setActiveTab}
            onOpenAdmin={() => setAdminOpen(true)}
          />
        )}

        {activeTab === 'katrol' && (
          <KatrolCalculatorView
            config={config}
            students={students}
            gradeSheets={gradeSheets}
            activeSheetId={activeSheetId}
            onSelectSheet={setActiveSheetId}
            onUpdateSheet={handleUpdateSheet}
            onCreateSheet={handleCreateSheet}
            onDeleteSheet={handleDeleteSheet}
          />
        )}

        {activeTab === 'lembar' && (
          <LembarNilaiView
            config={config}
            gradeSheets={gradeSheets}
            activeSheetId={activeSheetId}
            onSelectSheet={setActiveSheetId}
            onUpdateSheet={handleUpdateSheet}
          />
        )}

        {activeTab === 'santri' && (
          <DataSantriView
            config={config}
            students={students}
            onAddStudent={handleAddStudent}
            onImportStudents={handleImportStudents}
            onDeleteStudent={handleDeleteStudent}
          />
        )}

        {activeTab === 'versi' && (
          <VersionHistoryView config={config} history={versionHistory} />
        )}
      </main>

      {/* Clean Quiet Footer with Real User Actions */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {config.schoolName}
            </span>
            <span aria-hidden="true">·</span>
            <span>KANCIL Modern v{config.currentVersion}</span>
            <span aria-hidden="true">·</span>
            <span>
              {config.syncMode === 'online' ? 'Mode Online (GitHub)' : 'Mode Offline (Perangkat)'}
            </span>
            {!networkOnline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  Perangkat Offline (Menggunakan Cache Lokal)
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Mode Terang' : 'Mode Gelap'}
            </button>
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Panel Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Admin Modal */}
      <AdminModal
        isOpen={adminOpen}
        config={config}
        announcements={announcements}
        onClose={() => setAdminOpen(false)}
        onSaveConfig={handleAdminSaveConfig}
        onSaveAnnouncements={handleSaveAnnouncements}
        onManualVersionRelease={handleManualVersionRelease}
      />
    </div>
  );
}
