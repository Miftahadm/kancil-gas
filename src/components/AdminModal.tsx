import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Image as ImageIcon,
  KeyRound,
  Plus,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Announcement, AppConfig } from '../types/kancil';
import {
  hashAdminPin,
  isSafeImageSource,
  isSafeSyncUrl,
  verifyAdminPin,
} from '../utils/crypto';
import { saveApkBlob } from '../db/storage';

interface AdminModalProps {
  isOpen: boolean;
  config: AppConfig;
  announcements: Announcement[];
  onClose: () => void;
  onSaveConfig: (
    nextConfig: AppConfig,
    changeSummary: { added?: string[]; changed?: string[]; updated?: string[] }
  ) => void;
  onSaveAnnouncements: (nextAnnouncements: Announcement[]) => void;
  onManualVersionRelease: (params: {
    type: 'major' | 'minor' | 'patch';
    title: string;
    added: string[];
    changed: string[];
    updated: string[];
  }) => void;
}

type AdminSection = 'branding' | 'school' | 'github-apk' | 'release';

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  config,
  announcements,
  onClose,
  onSaveConfig,
  onSaveAnnouncements,
  onManualVersionRelease,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [section, setSection] = useState<AdminSection>('branding');
  const [draft, setDraft] = useState<AppConfig>(config);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Announcement draft
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPriority, setAnnPriority] = useState<'info' | 'penting'>('info');

  // Release notes draft
  const [relType, setRelType] = useState<'major' | 'minor' | 'patch'>('minor');
  const [relTitle, setRelTitle] = useState('');
  const [relAdded, setRelAdded] = useState('');
  const [relChanged, setRelChanged] = useState('');
  const [relUpdated, setRelUpdated] = useState('');

  // PIN change draft
  const [newPin, setNewPin] = useState('');

  if (!isOpen) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyAdminPin(pinInput, config.adminPinHash);
    if (ok) {
      setUnlocked(true);
      setPinError(null);
      setDraft(config);
      setPinInput('');
    } else {
      setPinError('Kata sandi admin tidak sesuai. Silakan periksa kembali.');
    }
  };

  const handleImageFileUpload = (
    field: 'logoUrl' | 'thumbnailUrl' | 'crestUrl',
    file?: File
  ) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setStatusMsg('Ukuran gambar maksimal 2 MB agar penyimpanan perangkat tetap ringan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (isSafeImageSource(result)) {
        setDraft((prev) => ({ ...prev, [field]: result }));
        setStatusMsg('Gambar berhasil dimuat. Tekan Simpan Pengaturan untuk menerapkan.');
      } else {
        setStatusMsg('Format gambar tidak didukung. Gunakan PNG, JPG, atau WebP.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApkFileUpload = async (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setStatusMsg('Harap pilih berkas dengan ekstensi .apk untuk distribusi Android.');
      return;
    }
    await saveApkBlob(file, file.name);
    setDraft((prev) => ({ ...prev, apkFileName: file.name }));
    setStatusMsg(
      `File ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB) tersimpan di perangkat dan siap dibagikan lewat tombol Bagikan APK via WA di Dashboard.`
    );
  };

  const handleSaveAll = () => {
    const changed: string[] = [];
    const updated: string[] = [];

    if (draft.logoUrl !== config.logoUrl) updated.push('Logo aplikasi diperbarui oleh Admin');
    if (draft.thumbnailUrl !== config.thumbnailUrl)
      updated.push('Thumbnail gambar dashboard diperbarui');
    if (draft.appDescription !== config.appDescription)
      changed.push('Deskripsi aplikasi saat online diperbarui');
    if (
      draft.schoolName !== config.schoolName ||
      draft.headmasterName !== config.headmasterName
    ) {
      changed.push('Identitas Kop Surat Sekolah Trubus Iman diperbarui');
    }
    if (
      draft.githubSyncUrl !== config.githubSyncUrl ||
      draft.apkDownloadUrl !== config.apkDownloadUrl
    ) {
      updated.push('Konfigurasi sinkronisasi GitHub / Rilis APK diperbarui');
    }

    if (draft.githubSyncUrl && !isSafeSyncUrl(draft.githubSyncUrl).valid) {
      setStatusMsg('URL Sinkronisasi GitHub harus HTTPS dari domain GitHub atau path lokal /kancil-sync.json.');
      return;
    }

    onSaveConfig(draft, { changed, updated });
    setStatusMsg('Pengaturan Admin berhasil disimpan dan dicatat ke riwayat versi otomatis.');
  };

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    const item: Announcement = {
      id: `ann-${Date.now()}`,
      title: annTitle.trim(),
      body: annBody.trim(),
      date: new Date().toISOString().slice(0, 10),
      priority: annPriority,
      author: `Admin ${draft.schoolName}`,
    };
    onSaveAnnouncements([item, ...announcements]);
    setAnnTitle('');
    setAnnBody('');
    setStatusMsg('Pengumuman baru berhasil dipublikasikan ke Dashboard.');
  };

  const handlePublishVersion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!relTitle.trim()) return;
    const splitLines = (txt: string) =>
      txt
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
    onManualVersionRelease({
      type: relType,
      title: relTitle.trim(),
      added: splitLines(relAdded),
      changed: splitLines(relChanged),
      updated: splitLines(relUpdated),
    });
    setRelTitle('');
    setRelAdded('');
    setRelChanged('');
    setRelUpdated('');
    setStatusMsg('Catatan rilis versi baru berhasil dicatat dalam riwayat versi.');
  };

  const handleUpdatePin = async () => {
    if (newPin.trim().length < 4) {
      setStatusMsg('Kata sandi admin baru minimal 4 karakter.');
      return;
    }
    const nextHash = await hashAdminPin(newPin.trim());
    const nextCfg = { ...draft, adminPinHash: nextHash };
    setDraft(nextCfg);
    onSaveConfig(nextCfg, { changed: ['Kata sandi akses panel Admin diperbarui'] });
    setNewPin('');
    setStatusMsg('Kata sandi Admin berhasil diubah.');
  };

  const handleDownloadSyncTemplate = () => {
    const sample = {
      version: draft.currentVersion,
      releasedAt: new Date().toISOString(),
      releaseNotes: {
        title: `Sinkronisasi Pusat ${draft.schoolName}`,
        added: ['Pembaruan data santri semester berjalan'],
        changed: [],
        updated: ['Thumbnail dan informasi pusat sekolah'],
      },
      appConfig: {
        appDescription: draft.appDescription,
        schoolName: draft.schoolName,
        foundationName: draft.foundationName,
        academicYear: draft.academicYear,
        semester: draft.semester,
        apkDownloadUrl: draft.apkDownloadUrl,
      },
      announcements,
      coreStudents: [],
    };
    const blob = new Blob([JSON.stringify(sample, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kancil-sync.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Panel Pengelola Admin — KANCIL Modern
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel admin"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Auth Gate or Management Workspace */}
        {!unlocked ? (
          <form onSubmit={handleUnlock} className="p-6 sm:p-8 max-w-md mx-auto w-full space-y-4">
            <div className="space-y-1 text-center">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Autentikasi Administrator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Masukkan kata sandi admin untuk mengelola logo aplikasi, thumbnail, deskripsi online, kop surat, serta paket rilis APK.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kata Sandi Admin
              </label>
              <input
                type="password"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan sandi admin..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-700 focus:outline-none"
              />
            </div>
            {pinError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-medium transition-colors"
            >
              Buka Panel Admin
            </button>
          </form>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              {(
                [
                  { id: 'branding', label: 'Logo, Thumbnail & Deskripsi' },
                  { id: 'school', label: 'Kop Surat Sekolah' },
                  { id: 'github-apk', label: 'GitHub Sync, APK & Info' },
                  { id: 'release', label: 'Rilis Versi & Sandi' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSection(t.id)}
                  className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                    section === t.id
                      ? 'border-emerald-700 text-emerald-800 dark:text-emerald-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {statusMsg && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {section === 'branding' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Logo Upload */}
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                        Logo Aplikasi
                      </p>
                      <div className="h-24 w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white overflow-hidden flex items-center justify-center">
                        <img
                          src={draft.logoUrl}
                          alt="Preview Logo"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain p-1"
                        />
                      </div>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                        <Upload className="w-3.5 h-3.5" />
                        Unggah Logo Baru
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => handleImageFileUpload('logoUrl', e.target.files?.[0])}
                        />
                      </label>
                      <input
                        type="text"
                        value={draft.logoUrl}
                        onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                        placeholder="Atau tempel URL HTTPS gambar logo..."
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </div>

                    {/* Thumbnail Upload */}
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                        Thumbnail Gambar (Tampilan Online)
                      </p>
                      <div className="h-24 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 overflow-hidden">
                        <img
                          src={draft.thumbnailUrl}
                          alt="Preview Thumbnail"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                        <Upload className="w-3.5 h-3.5" />
                        Unggah Thumbnail Baru
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) =>
                            handleImageFileUpload('thumbnailUrl', e.target.files?.[0])
                          }
                        />
                      </label>
                      <input
                        type="text"
                        value={draft.thumbnailUrl}
                        onChange={(e) =>
                          setDraft({ ...draft, thumbnailUrl: e.target.value })
                        }
                        placeholder="Atau tempel URL HTTPS thumbnail..."
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Deskripsi Aplikasi (Tampil di Dashboard & Saat Mode Online)
                    </label>
                    <textarea
                      rows={3}
                      value={draft.appDescription}
                      onChange={(e) =>
                        setDraft({ ...draft, appDescription: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {section === 'school' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Nama Yayasan
                    </label>
                    <input
                      type="text"
                      value={draft.foundationName}
                      onChange={(e) =>
                        setDraft({ ...draft, foundationName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Nama Sekolah
                    </label>
                    <input
                      type="text"
                      value={draft.schoolName}
                      onChange={(e) =>
                        setDraft({ ...draft, schoolName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Alamat Resmi Sekolah (Kop PDF/Excel)
                    </label>
                    <input
                      type="text"
                      value={draft.schoolAddress}
                      onChange={(e) =>
                        setDraft({ ...draft, schoolAddress: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Kepala Sekolah
                    </label>
                    <input
                      type="text"
                      value={draft.headmasterName}
                      onChange={(e) =>
                        setDraft({ ...draft, headmasterName: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      NIY / NIP Kepala Sekolah
                    </label>
                    <input
                      type="text"
                      value={draft.headmasterNip}
                      onChange={(e) =>
                        setDraft({ ...draft, headmasterNip: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Tahun Ajaran
                    </label>
                    <input
                      type="text"
                      value={draft.academicYear}
                      onChange={(e) =>
                        setDraft({ ...draft, academicYear: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Semester Aktif
                    </label>
                    <select
                      value={draft.semester}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          semester: e.target.value as 'Ganjil' | 'Genap',
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="Ganjil">Ganjil</option>
                      <option value="Genap">Genap</option>
                    </select>
                  </div>
                </div>
              )}

              {section === 'github-apk' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Repositori GitHub (owner/repo)
                      </label>
                      <input
                        type="text"
                        value={draft.githubRepo}
                        onChange={(e) =>
                          setDraft({ ...draft, githubRepo: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Branch
                      </label>
                      <input
                        type="text"
                        value={draft.githubBranch}
                        onChange={(e) =>
                          setDraft({ ...draft, githubBranch: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                        URL Manifest Sinkronisasi GitHub (kancil-sync.json)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={draft.githubSyncUrl}
                          onChange={(e) =>
                            setDraft({ ...draft, githubSyncUrl: e.target.value })
                          }
                          placeholder="https://raw.githubusercontent.com/owner/repo/main/kancil-sync.json"
                          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={handleDownloadSyncTemplate}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Unduh JSON Repo
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* APK Release Manager */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                      Distribusi File Android (.apk) untuk Tombol Bagikan WhatsApp
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          URL Rilis APK (GitHub Releases)
                        </label>
                        <input
                          type="text"
                          value={draft.apkDownloadUrl}
                          onChange={(e) =>
                            setDraft({ ...draft, apkDownloadUrl: e.target.value })
                          }
                          placeholder="https://github.com/owner/repo/releases/latest/download/kancil.apk"
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          Atau Unggah File .apk ke Perangkat Ini
                        </label>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                          <Upload className="w-3.5 h-3.5" />
                          Pilih File .apk
                          <input
                            type="file"
                            accept=".apk,application/vnd.android.package-archive"
                            className="hidden"
                            onChange={(e) => handleApkFileUpload(e.target.files?.[0])}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Pengumuman Pusat Editor */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Kelola Pengumuman Pusat ({announcements.length})
                    </p>
                    <form onSubmit={handleAddAnnouncement} className="space-y-2.5">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={annTitle}
                          onChange={(e) => setAnnTitle(e.target.value)}
                          placeholder="Judul pengumuman..."
                          className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                        <select
                          value={annPriority}
                          onChange={(e) =>
                            setAnnPriority(e.target.value as 'info' | 'penting')
                          }
                          className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        >
                          <option value="info">Informasi</option>
                          <option value="penting">Penting</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        value={annBody}
                        onChange={(e) => setAnnBody(e.target.value)}
                        placeholder="Isi pengumuman untuk guru dan wali kelas..."
                        className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-800 text-white text-xs font-medium"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Terbitkan Pengumuman
                      </button>
                    </form>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto">
                      {announcements.map((a) => (
                        <div key={a.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-700 dark:text-slate-200">
                            {a.title}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onSaveAnnouncements(announcements.filter((x) => x.id !== a.id))
                            }
                            className="text-rose-600 hover:underline shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {section === 'release' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handlePublishVersion}
                    className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Catat Rilis Versi Baru ke Riwayat Otomatis (Saat Ini: v{config.currentVersion})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          Tipe Kenaikan Versi
                        </label>
                        <select
                          value={relType}
                          onChange={(e) =>
                            setRelType(e.target.value as 'major' | 'minor' | 'patch')
                          }
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        >
                          <option value="patch">Patch (Perbaikan Kecil)</option>
                          <option value="minor">Minor (Fitur Baru)</option>
                          <option value="major">Major (Pembaruan Besar)</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          Judul Rilis
                        </label>
                        <input
                          type="text"
                          required
                          value={relTitle}
                          onChange={(e) => setRelTitle(e.target.value)}
                          placeholder="Contoh: Pembaruan Format e-Rapor Semester Genap"
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          Penambahan (1 baris = 1 poin)
                        </label>
                        <textarea
                          rows={2}
                          value={relAdded}
                          onChange={(e) => setRelAdded(e.target.value)}
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          Perubahan (1 baris = 1 poin)
                        </label>
                        <textarea
                          rows={2}
                          value={relChanged}
                          onChange={(e) => setRelChanged(e.target.value)}
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                          Pembaruan (1 baris = 1 poin)
                        </label>
                        <textarea
                          rows={2}
                          value={relUpdated}
                          onChange={(e) => setRelUpdated(e.target.value)}
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-emerald-800 text-white text-xs font-medium hover:bg-emerald-900"
                    >
                      Terbitkan Catatan Versi
                    </button>
                  </form>

                  {/* Change Admin PIN */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Ubah Kata Sandi Admin Perangkat
                    </p>
                    <div className="flex gap-2 max-w-sm">
                      <input
                        type="password"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="Sandi admin baru (min. 4 karakter)"
                        className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={handleUpdatePin}
                        className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Ubah Sandi
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setUnlocked(false)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Kunci Panel Admin
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  className="px-4 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
