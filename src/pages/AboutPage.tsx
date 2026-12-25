import { APP_VERSION } from '../version';
import {
  ChefHat,
  Database,
  FileText,
  HeartHandshake,
  Home,
  Info,
  Lock,
  MessageSquarePlus,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { localize } from '../i18n';

const CAPABILITIES = [
  {
    icon: Home,
    title: 'Universal Kitchen & Household',
    desc: 'Adaptif untuk dapur rumah tangga, komunitas/asrama, maupun operasional kuliner & katering.',
  },
  {
    icon: Database,
    title: '100% Offline-First',
    desc: 'Berjalan di IndexedDB (Web) & SQLite (Android) tanpa ketergantungan server atau internet.',
  },
  {
    icon: ChefHat,
    title: 'FIFO, Resep & Produksi',
    desc: 'Pelacakan stok masuk-keluar FIFO, konversi satuan otomatis, HPP resep, dan kontrol waste.',
  },
  {
    icon: ShieldCheck,
    title: 'Keamanan Pangan & RBAC',
    desc: 'Log suhu, sanitasi, alergen, checklist harian, serta akses PIN lokal berbasis peran.',
  },
];

export function AboutPage() {
  const { db, storageKind, setPage, can, lang, t } = useApp();
  const text = (id: string, en: string) => localize(lang, id, en);
  const modeLabel =
    db.appearance.operationMode === 'household'
      ? text('Rumah Tangga', 'Household')
      : db.appearance.operationMode === 'community'
        ? text('Komunitas & Asrama', 'Community & Dormitory')
        : text('Kuliner & Umum', 'Culinary & General');

  return (
    <div className="stack about-page">
      <section className="glass-panel card-pad stack">
        <div className="row-between">
          <div className="about-brand-identity">
            <img
              src="/branding/kitchen-ledger-logo-transparent.png"
              alt="Kitchen Ledger"
              className="brand-full-logo about-brand-logo"
            />
            <div>
              <p className="eyebrow">{text('TENTANG APLIKASI', 'ABOUT THE APP')}</p>
              <h2 style={{ margin: 0 }}>{db.appearance.kitchenName || 'Kitchen Ledger'}</h2>
              <p className="muted" style={{ margin: '0.2rem 0 0' }}>
                Versi {APP_VERSION} · Mode {modeLabel} · Storage {storageKind.toUpperCase()}
              </p>
            </div>
          </div>
          <span className="badge">
            <Sparkles size={13} /> Liquid Glass v2
          </span>
        </div>

        <p style={{ margin: 0, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          Kitchen Ledger adalah platform manajemen operasional dapur & rumah tangga offline-first.
          Dirancang untuk mencatat arus kas, talangan pribadi, inventaris bahan baku FIFO,
          perencanaan menu, pengadaan, hingga keamanan pangan dalam satu ruang kerja yang cepat dan privat.
        </p>
      </section>

      <section className="grid-2">
        {CAPABILITIES.map((cap) => {
          const Icon = cap.icon;
          return (
            <article key={cap.title} className="glass-panel interactive card-pad stack">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span className="badge">
                  <Icon size={15} />
                </span>
                <h3 style={{ margin: 0 }}>{cap.title}</h3>
              </div>
              <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
                {cap.desc}
              </p>
            </article>
          );
        })}
      </section>

      <section className="glass-panel card-pad stack">
        <h3 style={{ margin: 0 }}>
          <Info size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {text('Navigasi Cepat Informasi & Pengaturan', 'Quick Information & Settings')}
        </h3>
        <div className="header-actions">
          {can('settings:manage') && (
            <button type="button" className="btn btn-outline" onClick={() => setPage('settings')}>
              <Settings size={15} /> {t('settings.title')}
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={() => setPage('support')}>
            <HeartHandshake size={15} /> Dukung Developer
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('feedback')}>
            <MessageSquarePlus size={15} /> Kirim Masukan
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('privacy')}>
            <Lock size={15} /> Kebijakan Privasi
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setPage('terms')}>
            <FileText size={15} /> Syarat & Ketentuan
          </button>
        </div>
      </section>

      <section className="glass-panel card-pad row-between">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Users size={18} />
          <div>
            <strong>DemonzDev · Kitchen Ledger Project</strong>
            <div className="muted">Schema DB v{db.schemaVersion} · {db.transactions.length} transaksi tersimpan lokal</div>
          </div>
        </div>
        <span className="badge green">{t('common.offlineReady')}</span>
      </section>
    </div>
  );
}
