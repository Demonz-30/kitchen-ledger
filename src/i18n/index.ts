import type { Language } from '../types';

const ID_DICT = {
  // Navigation
  'nav.dashboard': 'Dashboard',
  'nav.inventory': 'Inventaris & FIFO',
  'nav.recipes': 'Resep & Menu',
  'nav.procurement': 'Pengadaan & PO',
  'nav.production': 'Produksi & Waste',
  'nav.finance': 'Keuangan & Kas',
  'nav.safety': 'Keamanan Pangan',
  'nav.team': 'Tim & Checklist',
  'nav.reports': 'Laporan & Analitik',
  'nav.settings': 'Pengaturan & Tampilan',
  'nav.about': 'Tentang Aplikasi',
  'nav.support': 'Dukung Developer',
  'nav.feedback': 'Kirim Masukan',
  'nav.privacy': 'Kebijakan Privasi',
  'nav.terms': 'Syarat & Ketentuan',
  'nav.menu': 'Pusat Kontrol Menu',
  'nav.opsGroup': 'Operasional',
  'nav.metaGroup': 'Sistem & Informasi',
  'nav.dock.pulse': 'Pulse',
  'nav.dock.stock': 'Stok',
  'nav.dock.cook': 'Masak',
  'nav.dock.cash': 'Kas',
  'nav.dock.menu': 'Menu',

  // Finance
  'finance.remainingBalance': 'Sisa Uang',
  'finance.title': 'Keuangan & Kas',

  // Settings
  'settings.title': 'Pengaturan & Tampilan',
  'settings.org': 'Organisasi & Profil',
  'settings.identity': 'Identitas Dapur & Bisnis',
  'settings.identityName': 'Nama Dapur / Bisnis',
  'settings.identityCategory': 'Kategori Bisnis',
  'settings.identityContact': 'Kontak (Telepon / Email)',
  'settings.identityAddress': 'Alamat',
  'settings.identityDesc': 'Deskripsi Singkat',
  'settings.identityLogo': 'Logo Dapur',
  'settings.identityCover': 'Gambar Sampul',
  'settings.uploadImage': 'Unggah Gambar',
  'settings.replaceImage': 'Ganti',
  'settings.removeImage': 'Hapus',
  'settings.switchOrg': 'Organisasi Aktif',
  'settings.newOrg': 'Tambah Organisasi',
  'settings.language': 'Bahasa Aplikasi',
  'settings.appearance': 'Appearance Studio',
  'settings.notifications': 'Notifikasi & Suara',
  'settings.security': 'Keamanan & Akses',
  'settings.backup': 'Database, Backup & Restore',
  'settings.architecture': 'Arsitektur Offline & Play Store',
  'settings.info': 'Informasi, Dukungan & Legal',

  // Common
  'common.search': 'Cari cepat...',
  'common.offlineReady': 'Siap Offline & Sinkron',
  'common.offlineActive': 'Mode Offline Aktif',
  'common.save': 'Simpan',
  'common.cancel': 'Batal',
  'common.close': 'Tutup',
} as const;

export type TranslationKey = keyof typeof ID_DICT;

const EN_DICT: Record<TranslationKey, string> = {
  'nav.dashboard': 'Dashboard',
  'nav.inventory': 'Inventory & FIFO',
  'nav.recipes': 'Recipes & Menu',
  'nav.procurement': 'Procurement & PO',
  'nav.production': 'Production & Waste',
  'nav.finance': 'Finance & Cash',
  'nav.safety': 'Food Safety',
  'nav.team': 'Team & Checklists',
  'nav.reports': 'Reports & Analytics',
  'nav.settings': 'Settings & Appearance',
  'nav.about': 'About App',
  'nav.support': 'Support Developer',
  'nav.feedback': 'Send Feedback',
  'nav.privacy': 'Privacy Policy',
  'nav.terms': 'Terms of Service',
  'nav.menu': 'Menu Control Center',
  'nav.opsGroup': 'Operations',
  'nav.metaGroup': 'System & Info',
  'nav.dock.pulse': 'Pulse',
  'nav.dock.stock': 'Stock',
  'nav.dock.cook': 'Cook',
  'nav.dock.cash': 'Cash',
  'nav.dock.menu': 'Menu',

  'finance.remainingBalance': 'Sisa Uang',
  'finance.title': 'Finance & Cash',

  'settings.title': 'Settings & Appearance',
  'settings.org': 'Organization & Profile',
  'settings.identity': 'Kitchen & Business Identity',
  'settings.identityName': 'Kitchen / Business Name',
  'settings.identityCategory': 'Business Category',
  'settings.identityContact': 'Contact (Phone / Email)',
  'settings.identityAddress': 'Address',
  'settings.identityDesc': 'Short Description',
  'settings.identityLogo': 'Kitchen Logo',
  'settings.identityCover': 'Cover Image',
  'settings.uploadImage': 'Upload Image',
  'settings.replaceImage': 'Replace',
  'settings.removeImage': 'Remove',
  'settings.switchOrg': 'Active Organization',
  'settings.newOrg': 'Add Organization',
  'settings.language': 'App Language',
  'settings.appearance': 'Appearance Studio',
  'settings.notifications': 'Notifications & Sound',
  'settings.security': 'Security & Access',
  'settings.backup': 'Database, Backup & Restore',
  'settings.architecture': 'Offline Architecture & Play Store',
  'settings.info': 'Information, Support & Legal',

  'common.search': 'Quick search...',
  'common.offlineReady': 'Offline Ready',
  'common.offlineActive': 'Offline Mode Active',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
};

export function translate(lang: Language | undefined, key: TranslationKey): string {
  const dict = lang === 'en' ? EN_DICT : ID_DICT;
  return dict[key] ?? ID_DICT[key];
}

export function localize(lang: Language | undefined, idText: string, enText: string): string {
  return lang === 'en' ? enText : idText;
}
