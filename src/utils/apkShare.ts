import { AppConfig } from '../types/kancil';
import { loadApkBlob } from '../db/storage';
import { isSafeSyncUrl } from './crypto';

export interface ShareApkResult {
  downloaded: boolean;
  downloadSource: 'local-apk' | 'remote-apk' | 'portable-installer';
  fileName: string;
  sharedViaNativeSheet: boolean;
  whatsappUrl: string;
  message: string;
}

function triggerBrowserDownload(blobOrUrl: Blob | string, fileName: string) {
  const link = document.createElement('a');
  let revokeAfter = false;
  if (blobOrUrl instanceof Blob) {
    link.href = URL.createObjectURL(blobOrUrl);
    revokeAfter = true;
  } else {
    link.href = blobOrUrl;
  }
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (revokeAfter) {
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
}

/**
 * Generates an Android-ready offline portable launcher HTML package if no signed .apk binary
 * has been attached by the Admin yet, so the download is always valid & usable offline.
 */
function buildPortableAndroidInstallerPackage(config: AppConfig, appUrl: string): Blob {
  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Installer KANCIL Modern v${config.currentVersion} — ${config.schoolName}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
    .card { max-width: 520px; margin: 24px auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; }
    h1 { font-size: 20px; margin: 0 0 8px; color: #065f46; }
    p { font-size: 14px; line-height: 1.6; color: #334155; }
    .btn { display: inline-block; margin-top: 16px; background: #065f46; color: #fff; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600; font-size: 14px; }
    ol { font-size: 13.5px; line-height: 1.6; color: #475569; padding-left: 18px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>KANCIL Modern v${config.currentVersion}</h1>
    <p><strong>${config.schoolName}</strong> — Katrol Nilai Cepat dan Adil (Offline & Online GitHub Sync)</p>
    <p>${config.appDescription}</p>
    <ol>
      <li>Buka tautan aplikasi di Chrome Android dengan menekan tombol di bawah.</li>
      <li>Pilih menu titik tiga Chrome &rarr; <strong>Tambahkan ke Layar Utama / Instal Aplikasi</strong> (WebAPK).</li>
      <li>Setelah terpasang, seluruh database santri & katrol nilai bekerja <strong>100% Offline</strong> di perangkat Android Anda.</li>
    </ol>
    <a class="btn" href="${appUrl}">Buka &amp; Instal KANCIL Modern</a>
  </div>
</body>
</html>`;
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}

export function buildWhatsAppShareUrl(config: AppConfig, appUrl: string): string {
  const apkNote = config.apkDownloadUrl
    ? `\nUnduh APK Android: ${config.apkDownloadUrl}`
    : `\nBuka & Instal Langsung di Android: ${appUrl}`;
  const text =
    `*KANCIL Modern v${config.currentVersion}* (${config.schoolName})\n` +
    `Aplikasi Katrol Nilai Cepat dan Adil + Ekspor Format e-Rapor Kemendikdasmen.\n` +
    `Mendukung Mode Offline di perangkat Android dan Mode Online Sinkronisasi GitHub.` +
    apkNote;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Automatically downloads the Android APK (from local Admin-uploaded APK blob or configured GitHub Release URL)
 * and invokes Web Share API (attaching the APK file directly to WhatsApp on supported Android browsers)
 * or returns the WhatsApp share link for immediate sharing.
 */
export async function downloadAndShareApk(config: AppConfig): Promise<ShareApkResult> {
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const waUrl = buildWhatsAppShareUrl(config, appUrl);
  const safeApkName = config.apkFileName?.endsWith('.apk')
    ? config.apkFileName
    : `KANCIL-Modern-v${config.currentVersion}.apk`;

  // Priority 1: Locally uploaded .apk binary in IndexedDB (from Admin Panel)
  const localApk = await loadApkBlob();
  if (localApk && localApk.blob) {
    const fileName = localApk.fileName || safeApkName;
    triggerBrowserDownload(localApk.blob, fileName);

    let sharedViaNativeSheet = false;
    if (typeof navigator !== 'undefined' && 'share' in navigator && 'canShare' in navigator) {
      try {
        const apkFile = new File([localApk.blob], fileName, {
          type: 'application/vnd.android.package-archive',
        });
        if (navigator.canShare({ files: [apkFile] })) {
          await navigator.share({
            title: `KANCIL Modern v${config.currentVersion}`,
            text: `Bagikan APK KANCIL Modern (${config.schoolName})`,
            files: [apkFile],
          });
          sharedViaNativeSheet = true;
        }
      } catch {
        // User cancelled or native file share unsupported; fallback link provided
      }
    }

    return {
      downloaded: true,
      downloadSource: 'local-apk',
      fileName,
      sharedViaNativeSheet,
      whatsappUrl: waUrl,
      message: `File ${fileName} otomatis terunduh dan siap dibagikan melalui WhatsApp.`,
    };
  }

  // Priority 2: Configured GitHub Releases / HTTPS .apk URL
  if (config.apkDownloadUrl && isSafeSyncUrl(config.apkDownloadUrl).valid) {
    triggerBrowserDownload(config.apkDownloadUrl, safeApkName);
    return {
      downloaded: true,
      downloadSource: 'remote-apk',
      fileName: safeApkName,
      sharedViaNativeSheet: false,
      whatsappUrl: waUrl,
      message: `Mengunduh ${safeApkName} dari repositori rilis. Gunakan tombol Kirim ke WhatsApp di bawah untuk membagikan.`,
    };
  }

  // Priority 3: Portable Android Installer package (no signed .apk uploaded yet)
  const installerBlob = buildPortableAndroidInstallerPackage(config, appUrl);
  const installerName = `KANCIL-Modern-Android-Installer-v${config.currentVersion}.html`;
  triggerBrowserDownload(installerBlob, installerName);

  return {
    downloaded: true,
    downloadSource: 'portable-installer',
    fileName: installerName,
    sharedViaNativeSheet: false,
    whatsappUrl: waUrl,
    message:
      'Paket installer Android PWA otomatis terunduh. Untuk distribusi file .apk biner langsung, Admin (PIN 2011) dapat mengunggah file .apk atau menautkan URL rilis GitHub.',
  };
}
