# Kitchen Ledger v2.0.6 — Paket Tugas Akhir

Kitchen Ledger adalah aplikasi offline-first untuk pencatatan dan operasi dapur rumah tangga, komunitas, katering, serta usaha kuliner.

## Identitas dan rilis

- **Versi:** 2.0.6 · **Android version code:** 8
- **Package ID:** `com.demonzdev.kitchenledger`
- **Source commit:** `db6ac36`
- **Source repository:** [Demonz-30/kitchen-ledger](https://github.com/Demonz-30/kitchen-ledger)
- **Release resmi:** [Kitchen Ledger v2.0.6](https://github.com/Demonz-30/kitchen-ledger-downloads/releases/tag/v2.0.6)
- **Halaman download publik:** [kitchen-ledger-downloads](https://github.com/Demonz-30/kitchen-ledger-downloads)

## Isi paket

- `Kitchen-Ledger-v2.0.6.pdf` — dokumentasi konsolidasi produk, teknis, dan panduan pengguna.
- `Kitchen-Ledger-v2.0.6.apk` — APK resmi yang diunduh dari GitHub Release v2.0.6.

## Fitur utama

Dashboard Kitchen Pulse; inventaris, batch, FIFO, stock opname, waste, barcode/SKU; resep dan recipe book; supplier, purchase order, receiving, serta shopping list; produksi dan konsumsi bahan; keuangan, anggaran, talangan, reimbursement, dan laporan; keamanan pangan; tim, peran, undangan, tugas, checklist, audit log; backup/restore ZIP dan pemeriksaan integritas.

Pengaturan mencakup tema dark/light/system/scheduled/OLED, aksen, intensitas kaca, blur, density, skala teks, kontras, reduced motion, bahasa Indonesia/English, serta suara notifikasi. Layout Settings, About, dan Feedback memiliki perlakuan responsif mobile. Android system back dan gesture back mengikuti riwayat halaman aplikasi.

## Teknologi

React 19, TypeScript, Vite 8, Capacitor 8, IndexedDB pada web, SQLite melalui `@capacitor-community/sqlite` pada Android, Capacitor Filesystem, jsPDF, XLSX, dan Electron 45 dengan NSIS untuk installer Windows x64.

## Instalasi Android

1. Unduh `Kitchen-Ledger-v2.0.6.apk` dari folder ini atau release resmi.
2. Cocokkan SHA-256 berikut sebelum instalasi:

   `067bb2ea3b98c189122a80912bb206c5cb986153a188c7e514603ffb678d26af`

3. Jika diminta, izinkan instalasi dari browser atau file manager yang digunakan.
4. Buka APK, instal, lalu jalankan Kitchen Ledger.

APK mempertahankan package ID dan signing identity rilis v2.0.5 sehingga dirancang untuk pembaruan tanpa mengganti identitas aplikasi. Backup data sebelum pembaruan tetap disarankan.

## Windows

Installer Windows x64 resmi tidak disalin ke folder pengumpulan. Unduh `Kitchen-Ledger-v2.0.6-Windows-x64-Setup.exe` dari [release resmi](https://github.com/Demonz-30/kitchen-ledger-downloads/releases/tag/v2.0.6). SHA-256 installer:

`db9c24d814fca772d04584f221224b0513f5df73fd198652998d1cbaade9ad9f`

## Verifikasi dan keterbatasan

Lint, TypeScript, 45/45 test, production build, signed Android release, package/version metadata, signature, checksum, dan Windows NSIS build diverifikasi. GitHub Actions v2.0.6 juga berhasil.

Screenshot dalam PDF adalah screenshot asli dari production web build pada browser desktop dan responsive mobile viewport. Belum ada perangkat Android fisik atau emulator yang terhubung; instalasi dan tampilan langsung pada perangkat Android belum diklaim berhasil.

Animasi splash menggunakan aset MP4/WebM yang sudah ada. Tidak ditemukan Lottie JSON yang dapat menggantikan gerakan asli secara akurat, sehingga desain splash tidak diganti.
