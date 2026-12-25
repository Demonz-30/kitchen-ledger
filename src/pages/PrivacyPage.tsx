import { APP_VERSION } from '../version';
import { Camera, Database, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function PrivacyPage() {
  const { setPage, can } = useApp();

  return (
    <div className="stack">
      <section className="glass-panel card-pad stack">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Lock size={18} />
            <div>
              <p className="eyebrow">KEBIJAKAN PRIVASI</p>
              <h2 style={{ margin: 0 }}>Privasi & Kendali Penuh Data Lokal</h2>
            </div>
          </div>
          <span className="badge green">Zero Telemetry</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Berlaku sejak 25 Desember 2026 · Kitchen Ledger v{APP_VERSION}
        </p>
      </section>

      <section className="grid-2">
        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>
            <Database size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            1. Penyimpanan Lokal 100%
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Seluruh data transaksi, inventaris, resep, log suhu, dan foto struk disimpan
            secara eksklusif di perangkat Anda (IndexedDB pada browser atau SQLite &amp;
            Filesystem pada Android). Tidak ada sinkronisasi cloud otomatis atau server pihak ketiga.
          </p>
        </article>

        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>
            <ShieldCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            2. Tanpa Analitik &amp; Pelacakan
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Kitchen Ledger tidak memuat SDK iklan, pelacak perilaku, atau telemetri jarak jauh.
            PIN pengguna di-hash secara lokal menggunakan SHA-256 bersalt di perangkat Anda.
          </p>
        </article>

        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>
            <Camera size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            3. Izin Kamera &amp; Penyimpanan
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Izin kamera dan media hanya digunakan saat Anda memindai barcode bahan baku,
            melampirkan foto struk belanja, atau menyimpan laporan PDF &amp; backup ZIP.
          </p>
        </article>

        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>4. Ekspor &amp; Penghapusan Data</h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Anda memiliki kendali penuh untuk mencadangkan data melalui Backup ZIP,
            memulihkan data, atau menghapus seluruh data dari penyimpanan aplikasi/browser kapan saja.
          </p>
        </article>
      </section>

      <details className="glass-panel card-pad">
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Ringkasan Hak Pengguna &amp; Pengelolaan Backup
        </summary>
        <div className="stack" style={{ marginTop: '0.75rem' }}>
          <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>
            Karena data tidak dikirim ke server kami, penghapusan data browser atau uninstall
            aplikasi akan menghapus data lokal secara permanen kecuali Anda telah membuat Backup ZIP.
          </p>
          {can('settings:manage') && (
            <div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPage('settings')}>
                Buka Pengaturan Backup
              </button>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
