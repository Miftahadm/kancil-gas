import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppConfig, Student } from '../types/kancil';
import {
  downloadStudentsImportTemplateCsv,
  downloadStudentsImportTemplateExcel,
  exportStudentsExcel,
  exportStudentsPdf,
  parseStudentsFile,
} from '../utils/exporter';

interface DataSantriViewProps {
  config: AppConfig;
  students: Student[];
  onAddStudent: (student: Student) => void;
  onImportStudents: (imported: Student[]) => void;
  onDeleteStudent: (id: string) => void;
}

export const DataSantriView: React.FC<DataSantriViewProps> = ({
  config,
  students,
  onAddStudent,
  onImportStudents,
  onDeleteStudent,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Semua');
  const [showAddForm, setShowAddForm] = useState(false);
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!importMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(event.target as Node)) {
        setImportMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [importMenuOpen]);

  const [formState, setFormState] = useState({
    nis: '',
    nisn: '',
    nama: '',
    kelas: 'IX-A',
    jenisKelamin: 'L' as 'L' | 'P',
    angkatan: '2024',
  });

  const classes = useMemo(() => {
    const set = new Set(students.map((s) => s.kelas));
    return ['Semua', ...Array.from(set).sort()];
  }, [students]);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchClass = classFilter === 'Semua' || s.kelas === classFilter;
      const q = search.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q);
      return matchClass && matchQuery;
    });
  }, [students, classFilter, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.nama.trim() || !formState.nis.trim()) return;
    onAddStudent({
      id: `st-${Date.now()}`,
      nis: formState.nis.trim(),
      nisn: formState.nisn.trim() || '-',
      nama: formState.nama.trim(),
      kelas: formState.kelas.trim() || 'IX-A',
      jenisKelamin: formState.jenisKelamin,
      angkatan: formState.angkatan.trim() || '2026',
      status: 'Aktif',
    });
    setFormState({
      nis: '',
      nisn: '',
      nama: '',
      kelas: formState.kelas,
      jenisKelamin: 'L',
      angkatan: '2026',
    });
    setShowAddForm(false);
    setNotice('Santri baru berhasil ditambahkan ke database perangkat.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await parseStudentsFile(file);
      if (imported.length === 0) {
        setNotice('Tidak ditemukan baris data santri yang valid pada berkas Excel/CSV.');
      } else {
        onImportStudents(imported);
        setNotice(`Berhasil mengimpor ${imported.length} data santri ke database perangkat.`);
      }
    } catch {
      setNotice('Gagal membaca berkas Excel/CSV. Pastikan format kolom memiliki kolom Nama, NIS, Kelas.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Data Master Santri & Kelas
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Tersimpan lokal di perangkat ({students.length} santri) dan dapat diperbarui otomatis saat Mode Online GitHub aktif.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportFile}
              className="hidden"
            />
            <div ref={importMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setImportMenuOpen((prev) => !prev)}
                aria-expanded={importMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Impor Excel/CSV
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {importMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 sm:right-0 sm:left-auto mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 py-1.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setImportMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>Pilih File Excel / CSV...</span>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <p className="px-3.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Unduh Template Siap Isi
                  </p>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      downloadStudentsImportTemplateExcel();
                      setImportMenuOpen(false);
                      setNotice('Template Impor Excel (.xlsx) berhasil diunduh. Silakan isi data santri lalu unggah kembali.');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>Unduh Template Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      downloadStudentsImportTemplateCsv();
                      setImportMenuOpen(false);
                      setNotice('Template Impor CSV (.csv) berhasil diunduh. Silakan isi data santri lalu unggah kembali.');
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>Unduh Template CSV (.csv)</span>
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Santri
            </button>
            <button
              type="button"
              onClick={async () => {
                await exportStudentsPdf(filtered, config, classFilter);
                setNotice('PDF Daftar Santri resmi Sekolah Trubus Iman berhasil diunduh.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              Unduh PDF
            </button>
            <button
              type="button"
              onClick={() => {
                exportStudentsExcel(filtered, config, classFilter);
                setNotice('Excel Daftar Santri resmi Sekolah Trubus Iman berhasil diunduh.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-medium whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Unduh Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Search & Class Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIS, atau NISN santri..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {classes.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassFilter(cls)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  classFilter === cls
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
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

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              NIS *
            </label>
            <input
              type="text"
              required
              value={formState.nis}
              onChange={(e) => setFormState({ ...formState, nis: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              placeholder="260120"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              NISN
            </label>
            <input
              type="text"
              value={formState.nisn}
              onChange={(e) => setFormState({ ...formState, nisn: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              placeholder="011..."
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Nama Lengkap Santri *
            </label>
            <input
              type="text"
              required
              value={formState.nama}
              onChange={(e) => setFormState({ ...formState, nama: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              placeholder="Nama lengkap sesuai ijazah"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Kelas & L/P
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={formState.kelas}
                onChange={(e) => setFormState({ ...formState, kelas: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                placeholder="IX-A"
              />
              <select
                value={formState.jenisKelamin}
                onChange={(e) =>
                  setFormState({ ...formState, jenisKelamin: e.target.value as 'L' | 'P' })
                }
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="L">L</option>
                <option value="P">P</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-800 text-white text-xs font-medium hover:bg-emerald-900"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3 text-center w-10">No</th>
                <th className="py-2.5 px-3">NIS</th>
                <th className="py-2.5 px-3">NISN</th>
                <th className="py-2.5 px-3">Nama Santri</th>
                <th className="py-2.5 px-3 text-center">Kelas</th>
                <th className="py-2.5 px-3 text-center">L/P</th>
                <th className="py-2.5 px-3 text-center">Angkatan</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-500">
                    Tidak ada data santri yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {s.nis}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {s.nisn}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {s.nama}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-700 dark:text-slate-300">
                      {s.kelas}
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs text-slate-600 dark:text-slate-400">
                      {s.jenisKelamin}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono text-xs text-slate-600 dark:text-slate-400">
                      {s.angkatan}
                    </td>
                    <td className="py-2.5 px-3 text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      {s.status}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(s.id)}
                        aria-label={`Hapus ${s.nama}`}
                        className="inline-flex items-center justify-center p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
