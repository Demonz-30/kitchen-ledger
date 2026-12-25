import { APP_VERSION } from '../version';
import { AlertCircle, FileText, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function TermsPage() {
  const { setPage } = useApp();

  return (
    <div className="stack">
      <section className="glass-panel card-pad stack">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <FileText size={18} />
            <div>
              <p className="eyebrow">SYARAT &amp; KETENTUAN</p>
              <h2 style={{ margin: 0 }}>Ketentuan Penggunaan Kitchen Ledger</h2>
            </div>
          </div>
          <span className="badge">v{APP_VERSION}</span>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Dengan menggunakan Kitchen Ledger, Anda menyetujui ketentuan operasional berikut.
        </p>
      </section>

      <section className="stack">
        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>1. Penggunaan Aplikasi</h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Kitchen Ledger disediakan sebagai alat bantu pencatatan operasional dapur,
            rumah tangga, inventaris, resep, dan kas secara lokal. Anda bebas menggunakannya
            untuk keperluan pribadi, komunitas, maupun usaha kuliner.
          </p>
        </article>

        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>
            <Shield size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            2. Tanggung Jawab Data &amp; Cadangan
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Seluruh catatan dan PIN tersimpan di perangkat Anda. Anda bertanggung jawab menjaga
            kerahasiaan PIN dan melakukan pencadangan berkala menggunakan fitur Backup ZIP
            sebelum membersihkan cache atau mengganti perangkat.
          </p>
        </article>

        <article className="glass-panel card-pad stack">
          <h3 style={{ margin: 0 }}>
            <AlertCircle size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            3. Batasan Tanggung Jawab
          </h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Perhitungan HPP, stok FIFO, laporan keuangan, dan log keamanan pangan bersifat
            pendukung operasional dan bukan pengganti audit akuntansi resmi atau standar
            sertifikasi keamanan pangan otoritas terkait.
          </p>
        </article>
      </section>

      <section className="glass-panel card-pad row-between">
        <span className="muted">Punya pertanyaan atau usulan perbaikan ketentuan?</span>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setPage('feedback')}>
          Kirim Masukan
        </button>
      </section>
    </div>
  );
}
