import { useState } from 'react';
import { Download, FileSpreadsheet, Share2, TrendingDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportExcelReport, exportPdfReport, resolvePeriodRange } from '../services/export';
import { calculateFinancialSummary } from '../services/finance';
import { buildWhatsAppShareUrl } from '../services/sound';
import { rupiah } from '../services/units';

export function ReportsPage() {
  const { db, notify } = useApp();
  const [period, setPeriod] = useState('Semua');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [exporting, setExporting] = useState(false);

  const range = resolvePeriodRange(period, from, to);
  const fin = calculateFinancialSummary(db, { from: range.from || undefined, to: range.to || undefined });

  const wasteMovements = db.movements.filter((m) => m.type === 'waste');
  const totalWastePortions = db.productions.reduce((s, p) => s + p.wastePortions, 0);
  const totalProducedPortions = db.productions.reduce((s, p) => s + p.actualPortions, 0);
  const wasteRate =
    totalProducedPortions > 0 ? ((totalWastePortions / totalProducedPortions) * 100).toFixed(1) : '0.0';

  const handleExcel = async () => {
    try {
      const fileName = await exportExcelReport(db);
      notify(`Excel ${fileName} berhasil dibuat`);
    } catch {
      notify('Gagal membuat file Excel');
    }
  };

  const handlePdf = async () => {
    setExporting(true);
    try {
      const res = await exportPdfReport(db, period, from, to);
      notify(res.path ? `PDF tersimpan di ${res.path}` : `PDF ${res.fileName} diunduh`);
    } catch {
      notify('Gagal membuat PDF');
    } finally {
      setExporting(false);
    }
  };

  const whatsappSummaryUrl = buildWhatsAppShareUrl(
    `*Laporan ${db.appearance.kitchenName || 'Kitchen Ledger'} (${period})*\n` +
      `• Pemasukan: ${rupiah(fin.totalIncome)}\n` +
      `• Pengeluaran Kas: ${rupiah(fin.totalExpenseCash)}\n` +
      `• Sisa Uang: ${rupiah(fin.cashBalance)}\n` +
      `• Laba Bersih: ${rupiah(fin.netProfit)}\n` +
      `• Waste Rate: ${wasteRate}%`
  );

  return (
    <div className="stack">
      <div className="glass-panel card-pad row-between">
        <div>
          <p className="eyebrow">LAPORAN & ANALITIK OPERASIONAL</p>
          <h2>Ringkasan Periode ({period})</h2>
        </div>
        <div className="header-actions">
          <select className="select" style={{ width: 130 }} value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="Semua">Semua</option>
            <option value="Harian">Harian</option>
            <option value="Mingguan">Mingguan</option>
            <option value="Bulanan">Bulanan</option>
            <option value="Rentang">Rentang</option>
          </select>
          {period === 'Rentang' && (
            <>
              <input className="input" style={{ width: 145 }} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <input className="input" style={{ width: 145 }} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </>
          )}
          <button className="btn btn-outline" onClick={handleExcel}>
            <FileSpreadsheet size={16} /> Excel
          </button>
          <a
            href={whatsappSummaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline"
          >
            <Share2 size={16} /> WhatsApp
          </a>
          <button className="btn btn-primary" onClick={handlePdf} disabled={exporting}>
            <Download size={16} /> {exporting ? 'Membuat...' : 'Export PDF'}
          </button>
        </div>
      </div>

      <div className="grid-kpi">
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">Pendapatan</div>
            <div className="kpi-value">{rupiah(fin.totalIncome)}</div>
          </div>
        </div>
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">COGS (FIFO)</div>
            <div className="kpi-value">{rupiah(fin.cogs)}</div>
          </div>
        </div>
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">Biaya Operasional</div>
            <div className="kpi-value">{rupiah(fin.operatingExpenses)}</div>
          </div>
        </div>
        <div className="glass-panel kpi-card">
          <div>
            <div className="kpi-label">Laba Bersih</div>
            <div className="kpi-value">{rupiah(fin.netProfit)}</div>
          </div>
        </div>
      </div>

      <div className="glass-panel card-pad stack">
        <h3><TrendingDown size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />Waste Intelligence & Insight</h3>
        <div className="grid-3">
          <div>
            <div className="muted">Nilai Waste Bahan (FIFO)</div>
            <strong>{rupiah(fin.wasteCost)}</strong>
          </div>
          <div>
            <div className="muted">Rasio Waste Produksi</div>
            <strong>{wasteRate}% ({totalWastePortions} / {totalProducedPortions} porsi)</strong>
          </div>
          <div>
            <div className="muted">Kejadian Waste Bahan</div>
            <strong>{wasteMovements.length} catatan</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
