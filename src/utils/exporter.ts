import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AppConfig,
  EraporTemplateType,
  GradeEntry,
  GradeSheet,
  Student,
  VersionEntry,
} from '../types/kancil';
import { computeStats, KATROL_METHOD_INFO } from './katrolEngine';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function drawTrubusImanLetterhead(
  doc: jsPDF,
  config: AppConfig,
  docTitle: string,
  subtitleLines: string[]
): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Attempt to embed school crest on top-left
  const crestData = await loadImageAsDataUrl(config.crestUrl || config.logoUrl);
  if (crestData) {
    try {
      const format = crestData.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(crestData, format, marginX, 10, 20, 20);
    } catch {
      // Fallback safely if image decoding fails
    }
  }

  const textCenterX = pageWidth / 2 + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(6, 95, 70);
  doc.text(config.foundationName.toUpperCase(), textCenterX, 14, { align: 'center' });

  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(config.schoolName.toUpperCase(), textCenterX, 20, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(config.schoolAddress, textCenterX, 25, { align: 'center' });
  doc.text(config.schoolPhone, textCenterX, 29, { align: 'center' });

  // Double official letterhead horizontal border
  doc.setDrawColor(6, 95, 70);
  doc.setLineWidth(0.8);
  doc.line(marginX, 33, pageWidth - marginX, 33);
  doc.setLineWidth(0.25);
  doc.line(marginX, 34.2, pageWidth - marginX, 34.2);

  // Document Title & Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(docTitle, pageWidth / 2, 41, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  let y = 46;
  subtitleLines.forEach((line) => {
    doc.text(line, pageWidth / 2, y, { align: 'center' });
    y += 4.3;
  });

  return y + 2;
}

function drawSignatureBlock(
  doc: jsPDF,
  config: AppConfig,
  startY: number,
  rightSignerTitle: string,
  rightSignerName: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY + 10;
  if (y + 34 > pageHeight - 10) {
    doc.addPage();
    y = 20;
  }

  const today = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);

  // Left: Kepala Sekolah
  doc.text('Mengetahui,', 20, y);
  doc.text(`Kepala ${config.schoolName}`, 20, y + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(config.headmasterName, 20, y + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(config.headmasterNip, 20, y + 27.5);

  // Right: Guru / Admin
  const rightX = pageWidth - 75;
  doc.text(`Tanah Grogot, ${today}`, rightX, y);
  doc.text(rightSignerTitle, rightX, y + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.text(rightSignerName, rightX, y + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tahun Ajaran ${config.academicYear} · Smt. ${config.semester}`, rightX, y + 27.5);
}

function getLastTableY(doc: jsPDF, fallbackY: number): number {
  const internal = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return internal.lastAutoTable?.finalY ?? fallbackY;
}

// ============================================================================
// 1. EXPORT DATA SANTRI (PDF & EXCEL RESMI TRUBUS IMAN)
// ============================================================================

export async function exportStudentsPdf(students: Student[], config: AppConfig, filterLabel: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = await drawTrubusImanLetterhead(
    doc,
    config,
    'DAFTAR INDUK SANTRI / PESERTA DIDIK',
    [
      `Filter Kelas: ${filterLabel} · Tahun Ajaran ${config.academicYear} · Semester ${config.semester}`,
      `Total Data: ${students.length} Santri · Dicetak melalui KANCIL Modern v${config.currentVersion}`,
    ]
  );

  autoTable(doc, {
    startY,
    head: [['No', 'NIS', 'NISN', 'Nama Lengkap Santri', 'Kelas', 'L/P', 'Angkatan', 'Status']],
    body: students.map((s, idx) => [
      idx + 1,
      s.nis,
      s.nisn,
      s.nama,
      s.kelas,
      s.jenisKelamin,
      s.angkatan,
      s.status,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', cellWidth: 20 },
      2: { halign: 'center', cellWidth: 25 },
      4: { halign: 'center', cellWidth: 18 },
      5: { halign: 'center', cellWidth: 12 },
      6: { halign: 'center', cellWidth: 20 },
      7: { halign: 'center', cellWidth: 20 },
    },
  });

  drawSignatureBlock(doc, config, getLastTableY(doc, startY + 20), 'Bagian Akademik / Tata Usaha', 'Staf Kurikulum');
  doc.save(`Data-Santri-${config.schoolName.replace(/\s+/g, '-')}.pdf`);
}

export function exportStudentsExcel(students: Student[], config: AppConfig, filterLabel: string) {
  const headerRows = [
    [config.foundationName.toUpperCase()],
    [config.schoolName.toUpperCase()],
    [config.schoolAddress],
    ['DAFTAR INDUK SANTRI / PESERTA DIDIK'],
    [`Filter: ${filterLabel} | Tahun Ajaran ${config.academicYear} | Semester ${config.semester}`],
    [],
    ['No', 'NIS', 'NISN', 'Nama Lengkap Santri', 'Kelas', 'L/P', 'Angkatan', 'Status'],
  ];

  const dataRows = students.map((s, i) => [
    i + 1,
    s.nis,
    s.nisn,
    s.nama,
    s.kelas,
    s.jenisKelamin,
    s.angkatan,
    s.status,
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 12 },
    { wch: 14 },
    { wch: 32 },
    { wch: 10 },
    { wch: 6 },
    { wch: 12 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Santri');
  XLSX.writeFile(wb, `Data-Santri-Trubus-Iman.xlsx`);
}

// ============================================================================
// 2. EXPORT HASIL KATROL NILAI (PDF & EXCEL RESMI TRUBUS IMAN)
// ============================================================================

export async function exportKatrolPdf(sheet: GradeSheet, config: AppConfig) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const rawStats = computeStats(sheet.entries.map((e) => e.nilaiAsli), sheet.kkm);
  const katrolStats = computeStats(sheet.entries.map((e) => e.nilaiAkhir), sheet.kkm);
  const methodLabel = KATROL_METHOD_INFO[sheet.method].name;

  const startY = await drawTrubusImanLetterhead(
    doc,
    config,
    `BERITA ACARA & HASIL KATROL NILAI — ${sheet.mapel.toUpperCase()}`,
    [
      `${sheet.judul} · Kelas ${sheet.kelas} · KKM ${sheet.kkm} · Tahun Ajaran ${config.academicYear} (${config.semester})`,
      `Metode: ${methodLabel} · Rentang Target [${sheet.targetMin} – ${sheet.targetMax}] · Pembulatan: ${sheet.roundingMode}`,
    ]
  );

  autoTable(doc, {
    startY,
    head: [['No', 'NIS', 'Nama Santri', 'Asli', 'Katrol', 'Akhir', 'Selisih', 'Predikat', 'Status KKM']],
    body: sheet.entries.map((e, idx) => [
      idx + 1,
      e.nis,
      e.nama,
      e.nilaiAsli.toFixed(1),
      e.nilaiKatrol.toFixed(2),
      String(e.nilaiAkhir),
      e.selisih >= 0 ? `+${e.selisih}` : String(e.selisih),
      e.predikat,
      e.tuntas ? 'Tuntas' : 'Belum Tuntas',
    ]),
    styles: { fontSize: 8.2, cellPadding: 2.3, textColor: [30, 41, 59] },
    headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 14 },
      4: { halign: 'right', cellWidth: 16 },
      5: { halign: 'right', cellWidth: 15, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 16 },
      7: { halign: 'center', cellWidth: 16 },
      8: { halign: 'center', cellWidth: 24 },
    },
  });

  const tableEndY = getLastTableY(doc, startY + 30) + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Ringkasan Statistik: Rata-rata Asli ${rawStats.mean.toFixed(2)} -> Katrol ${katrolStats.mean.toFixed(2)} | Ketuntasan ${rawStats.passCount}/${rawStats.count} (${rawStats.passRate.toFixed(1)}%) -> ${katrolStats.passCount}/${katrolStats.count} (${katrolStats.passRate.toFixed(1)}%)`,
    14,
    tableEndY
  );

  drawSignatureBlock(doc, config, tableEndY + 2, `Guru Mata Pelajaran ${sheet.mapel}`, sheet.guru);
  doc.save(`Hasil-Katrol-${sheet.mapel}-${sheet.kelas}.pdf`);
}

export function exportKatrolExcel(sheet: GradeSheet, config: AppConfig) {
  const rawStats = computeStats(sheet.entries.map((e) => e.nilaiAsli), sheet.kkm);
  const katrolStats = computeStats(sheet.entries.map((e) => e.nilaiAkhir), sheet.kkm);

  const headerRows = [
    [config.foundationName.toUpperCase()],
    [config.schoolName.toUpperCase()],
    [config.schoolAddress],
    [`HASIL KATROL NILAI CEPAT DAN ADIL (KANCIL) — ${sheet.mapel.toUpperCase()}`],
    [`Kelas: ${sheet.kelas} | KKM: ${sheet.kkm} | Metode: ${KATROL_METHOD_INFO[sheet.method].name} | Guru: ${sheet.guru}`],
    [],
    ['No', 'NIS', 'NISN', 'Nama Santri', 'Nilai Asli', 'Nilai Katrol (Desimal)', 'Nilai Akhir (Dibulatkan)', 'Selisih', 'Predikat', 'Ketuntasan'],
  ];

  const rows = sheet.entries.map((e, idx) => [
    idx + 1,
    e.nis,
    e.nisn,
    e.nama,
    e.nilaiAsli,
    e.nilaiKatrol,
    e.nilaiAkhir,
    e.selisih,
    e.predikat,
    e.tuntas ? 'Tuntas' : 'Belum Tuntas',
  ]);

  const footerRows = [
    [],
    ['Ringkasan Statistik', '', '', 'Rata-rata Kelas', Number(rawStats.mean.toFixed(2)), '', Number(katrolStats.mean.toFixed(2))],
    ['', '', '', 'Persentase Ketuntasan', `${rawStats.passRate.toFixed(1)}%`, '', `${katrolStats.passRate.toFixed(1)}%`],
  ];

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...rows, ...footerRows]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 11 },
    { wch: 13 },
    { wch: 30 },
    { wch: 12 },
    { wch: 20 },
    { wch: 22 },
    { wch: 10 },
    { wch: 10 },
    { wch: 15 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Hasil Katrol');
  XLSX.writeFile(wb, `Hasil-Katrol-${sheet.mapel}-${sheet.kelas}.xlsx`);
}

// ============================================================================
// 3. EXPORT LEMBAR NILAI & TEMPLATE SIAP PAKAI e-RAPOR KEMENDIKDASMEN
// ============================================================================

export async function exportLembarNilaiPdf(
  sheet: GradeSheet,
  config: AppConfig,
  template: EraporTemplateType
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const titleMap: Record<EraporTemplateType, string> = {
    'erapor-kemendikdasmen': `LEMBAR NILAI FORMAT e-RAPOR KEMENDIKDASMEN — ${sheet.mapel.toUpperCase()}`,
    'leger-trubus-iman': `LEGER NILAI RESMI SEKOLAH TRUBUS IMAN — ${sheet.mapel.toUpperCase()}`,
    'ringkas-wali-kelas': `REKAP NILAI RINGKAS WALI KELAS — ${sheet.mapel.toUpperCase()}`,
  };

  const startY = await drawTrubusImanLetterhead(
    doc,
    config,
    titleMap[template],
    [
      `${sheet.judul} · Kelas ${sheet.kelas} · KKM ${sheet.kkm} · Tahun Ajaran ${config.academicYear} (${config.semester})`,
      `Guru Pengampu: ${sheet.guru} · Pembulatan: ${sheet.roundingMode}`,
    ]
  );

  let head: string[][];
  let body: (string | number)[][];

  if (template === 'erapor-kemendikdasmen') {
    head = [['No', 'NIS', 'NISN', 'Nama Peserta Didik', 'Nilai Akhir', 'Predikat', 'Capaian Kompetensi / Deskripsi e-Rapor']];
    body = sheet.entries.map((e, i) => [
      i + 1,
      e.nis,
      e.nisn,
      e.nama,
      Math.round(e.nilaiAkhir),
      e.predikat,
      e.deskripsi,
    ]);
  } else if (template === 'leger-trubus-iman') {
    head = [['No', 'NIS', 'NISN', 'Nama Santri', 'Asli', 'Katrol', 'Nilai Akhir', 'Selisih', 'Predikat', 'Ketuntasan', 'Deskripsi Kompetensi']];
    body = sheet.entries.map((e, i) => [
      i + 1,
      e.nis,
      e.nisn,
      e.nama,
      e.nilaiAsli,
      e.nilaiKatrol.toFixed(2),
      e.nilaiAkhir,
      e.selisih >= 0 ? `+${e.selisih}` : e.selisih,
      e.predikat,
      e.tuntas ? 'Tuntas' : 'Remedial',
      e.deskripsi,
    ]);
  } else {
    head = [['No', 'NIS', 'Nama Santri', 'Nilai Akhir', 'Predikat', 'Status', 'Catatan Wali Kelas']];
    body = sheet.entries.map((e, i) => [
      i + 1,
      e.nis,
      e.nama,
      e.nilaiAkhir,
      e.predikat,
      e.tuntas ? 'Tuntas' : 'Perlu Bimbingan',
      e.catatan || '-',
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  drawSignatureBlock(doc, config, getLastTableY(doc, startY + 25), `Guru Mata Pelajaran ${sheet.mapel}`, sheet.guru);
  doc.save(`Lembar-Nilai-${template}-${sheet.mapel}-${sheet.kelas}.pdf`);
}

export function exportLembarNilaiExcel(
  sheet: GradeSheet,
  config: AppConfig,
  template: EraporTemplateType
) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Template Impor Langsung e-Rapor Kemendikdasmen (tanpa baris kop atas agar langsung bisa diimpor sistem e-Rapor)
  if (template === 'erapor-kemendikdasmen') {
    const eraporHeaders = ['No', 'NIS', 'NISN', 'Nama Peserta Didik', 'Nilai Akhir', 'Capaian Kompetensi'];
    const eraporRows = sheet.entries.map((e, idx) => [
      idx + 1,
      e.nis,
      e.nisn,
      e.nama,
      Math.round(e.nilaiAkhir),
      e.deskripsi,
    ]);
    const wsImpor = XLSX.utils.aoa_to_sheet([eraporHeaders, ...eraporRows]);
    wsImpor['!cols'] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 14 },
      { wch: 32 },
      { wch: 14 },
      { wch: 65 },
    ];
    XLSX.utils.book_append_sheet(wb, wsImpor, 'Format Impor e-Rapor');
  }

  // Sheet 2 (atau Sheet Utama untuk Leger): Format Resmi Sekolah Trubus Iman lengkap dengan Kop
  const officialHeader = [
    [config.foundationName.toUpperCase()],
    [config.schoolName.toUpperCase()],
    [config.schoolAddress],
    [`LEGER NILAI RESMI — ${sheet.mapel.toUpperCase()} (${sheet.kelas})`],
    [`Tahun Ajaran ${config.academicYear} | Semester ${config.semester} | KKM: ${sheet.kkm} | Guru: ${sheet.guru}`],
    [],
    ['No', 'NIS', 'NISN', 'Nama Santri', 'Nilai Asli', 'Nilai Katrol', 'Nilai Akhir', 'Selisih', 'Predikat', 'Ketuntasan', 'Capaian Kompetensi', 'Catatan'],
  ];
  const officialRows = sheet.entries.map((e, idx) => [
    idx + 1,
    e.nis,
    e.nisn,
    e.nama,
    e.nilaiAsli,
    e.nilaiKatrol,
    e.nilaiAkhir,
    e.selisih,
    e.predikat,
    e.tuntas ? 'Tuntas' : 'Belum Tuntas',
    e.deskripsi,
    e.catatan || '',
  ]);
  const wsOfficial = XLSX.utils.aoa_to_sheet([...officialHeader, ...officialRows]);
  wsOfficial['!cols'] = [
    { wch: 5 },
    { wch: 11 },
    { wch: 13 },
    { wch: 30 },
    { wch: 11 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 56 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsOfficial, 'Leger Trubus Iman');

  XLSX.writeFile(wb, `Siap-Impor-${template}-${sheet.mapel}-${sheet.kelas}.xlsx`);
}

// ============================================================================
// 4. EXPORT RIWAYAT VERSI / CHANGELOG (PDF & EXCEL RESMI TRUBUS IMAN)
// ============================================================================

export async function exportVersionHistoryPdf(history: VersionEntry[], config: AppConfig) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = await drawTrubusImanLetterhead(
    doc,
    config,
    'CATATAN RILIS & RIWAYAT VERSI APLIKASI KANCIL MODERN',
    [
      `Versi Terkini: v${config.currentVersion} · Total Rilis Tercatat: ${history.length}`,
      `Repositori Pusat: ${config.githubRepo} (${config.githubBranch})`,
    ]
  );

  autoTable(doc, {
    startY,
    head: [['Versi', 'Tanggal', 'Tipe', 'Sumber', 'Judul & Rincian Perubahan']],
    body: history.map((v) => {
      const details: string[] = [v.title];
      if (v.added.length) details.push(`Penambahan: ${v.added.join('; ')}`);
      if (v.changed.length) details.push(`Perubahan: ${v.changed.join('; ')}`);
      if (v.updated.length) details.push(`Pembaruan: ${v.updated.join('; ')}`);
      return [
        `v${v.version}`,
        new Date(v.date).toLocaleDateString('id-ID'),
        v.type.toUpperCase(),
        v.source,
        details.join('\n'),
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 18, fontStyle: 'bold' },
      1: { cellWidth: 24 },
      2: { cellWidth: 18 },
      3: { cellWidth: 24 },
    },
  });

  drawSignatureBlock(doc, config, getLastTableY(doc, startY + 20), 'Administrator Aplikasi KANCIL', 'Tim Pengembang IT');
  doc.save(`Riwayat-Versi-KANCIL-Modern.pdf`);
}

export function exportVersionHistoryExcel(history: VersionEntry[], config: AppConfig) {
  const headerRows = [
    [config.foundationName.toUpperCase()],
    [config.schoolName.toUpperCase()],
    [config.schoolAddress],
    ['RIWAYAT VERSI & LOG PERUBAHAN OTOMATIS KANCIL MODERN'],
    [`Versi Aktif: v${config.currentVersion} | Tahun Ajaran ${config.academicYear}`],
    [],
    ['Versi', 'Tanggal Rilis', 'Tipe Rilis', 'Sumber Pencatatan', 'Judul Rilis', 'Penambahan (Added)', 'Perubahan (Changed)', 'Pembaruan (Updated)'],
  ];

  const rows = history.map((v) => [
    `v${v.version}`,
    new Date(v.date).toLocaleString('id-ID'),
    v.type,
    v.source,
    v.title,
    v.added.join(' | '),
    v.changed.join(' | '),
    v.updated.join(' | '),
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...rows]);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 22 },
    { wch: 12 },
    { wch: 15 },
    { wch: 36 },
    { wch: 42 },
    { wch: 42 },
    { wch: 42 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Riwayat Versi');
  XLSX.writeFile(wb, `Riwayat-Versi-KANCIL-Modern.xlsx`);
}

// ============================================================================
// 5. EXCEL / CSV IMPORTER (DATA SANTRI & NILAI ASLI)
// ============================================================================

export async function parseStudentsFile(file: File): Promise<Student[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName]);
  const parsed: Student[] = [];

  rows.forEach((row, index) => {
    const keys = Object.keys(row);
    const findVal = (exactCandidates: string[], partialCandidates: string[]): string => {
      for (const k of keys) {
        const lower = k.toLowerCase().trim();
        if (exactCandidates.includes(lower)) {
          return String(row[k] ?? '').trim();
        }
      }
      for (const k of keys) {
        const lower = k.toLowerCase().trim();
        if (partialCandidates.some((c) => lower.includes(c))) {
          return String(row[k] ?? '').trim();
        }
      }
      return '';
    };
    const nama = findVal(['nama', 'nama lengkap', 'nama santri'], ['nama']);
    if (!nama) return;
    const nis = findVal(['nis', 'no induk'], ['nis']) || String(260200 + index);
    const nisn =
      findVal(['nisn'], ['nisn']) || `011${String(260200 + index).padStart(7, '0')}`;
    const kelas = findVal(['kelas', 'rombel'], ['kelas']) || 'IX-A';
    const jkRaw = findVal(['l/p', 'jk', 'jenis kelamin', 'gender'], ['jk', 'kelamin', 'gender', 'l/p']).toUpperCase();
    const jenisKelamin: 'L' | 'P' = jkRaw.startsWith('P') ? 'P' : 'L';
    const angkatan = findVal(['angkatan', 'tahun masuk', 'tahun'], ['angkatan', 'tahun']) || '2026';

    parsed.push({
      id: `st-imp-${Date.now()}-${index}`,
      nis,
      nisn,
      nama,
      kelas,
      jenisKelamin,
      angkatan,
      status: 'Aktif',
    });
  });

  return parsed;
}

export function downloadStudentsImportTemplateExcel() {
  const headers = ['NIS', 'NISN', 'Nama', 'Kelas', 'L/P', 'Angkatan'];
  const sampleRows = [
    ['260201', '0115000101', 'Contoh: Abdullah Azzam', 'IX-A', 'L', '2026'],
    ['260202', '0115000102', 'Contoh: Maryam Khadijah', 'IX-A', 'P', '2026'],
  ];

  const wsData = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  wsData['!cols'] = [
    { wch: 12 },
    { wch: 15 },
    { wch: 32 },
    { wch: 10 },
    { wch: 8 },
    { wch: 12 },
  ];

  const wsGuide = XLSX.utils.aoa_to_sheet([
    ['PETUNJUK PENGISIAN TEMPLATE IMPOR DATA SANTRI — SEKOLAH TRUBUS IMAN'],
    [],
    ['Kolom', 'Keterangan', 'Contoh'],
    ['NIS', 'Nomor Induk Santri (wajib unik per santri)', '260201'],
    ['NISN', 'Nomor Induk Siswa Nasional (10 digit)', '0115000101'],
    ['Nama', 'Nama lengkap santri (wajib diisi)', 'Abdullah Azzam'],
    ['Kelas', 'Nama kelas / rombel santri', 'IX-A'],
    ['L/P', 'Jenis kelamin: isi L (Laki-laki) atau P (Perempuan)', 'L'],
    ['Angkatan', 'Tahun angkatan masuk', '2026'],
    [],
    ['Catatan: Anda dapat menghapus baris contoh pada sheet "Template Santri" sebelum mengimpor.'],
  ]);
  wsGuide['!cols'] = [{ wch: 14 }, { wch: 52 }, { wch: 20 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsData, 'Template Santri');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');
  XLSX.writeFile(wb, 'Template-Impor-Santri-Trubus-Iman.xlsx');
}

export function downloadStudentsImportTemplateCsv() {
  const rows = [
    ['NIS', 'NISN', 'Nama', 'Kelas', 'L/P', 'Angkatan'],
    ['260201', '0115000101', 'Abdullah Azzam', 'IX-A', 'L', '2026'],
    ['260202', '0115000102', 'Maryam Khadijah', 'IX-A', 'P', '2026'],
  ];
  const csvContent = '\uFEFF' + rows.map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Template-Impor-Santri-Trubus-Iman.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
