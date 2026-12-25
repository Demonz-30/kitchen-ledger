import {
  Activity,
  AlertTriangle,
  BookOpen,
  ChefHat,
  ChevronRight,
  Package,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { CashFlowBarChart, DonutBreakdown, PulseRing } from '../components/ui/Charts';
import { EmptyState } from '../components/ui/EmptyState';
import { useApp } from '../context/AppContext';
import { buildSampleKitchenDatabase } from '../db/sampleData';
import { calculateFinancialSummary } from '../services/finance';
import { computeKitchenInsights } from '../services/insights';
import { localDateISO, rupiah } from '../services/units';

export function DashboardPage() {
  const { db, repo, currentUser, setPage, refreshState, notify, activeIdentity } = useApp();
  const today = localDateISO();
  const fin = calculateFinancialSummary(db);
  const insights = computeKitchenInsights(db, today);

  const isFresh =
    db.transactions.length === 0 &&
    db.ingredients.length === 0 &&
    db.recipes.length === 0;

  const handleLoadSample = async () => {
    if (!repo) return;
    const sample = buildSampleKitchenDatabase(db.users);
    const next = await repo.commit(sample, {
      user: currentUser,
      action: 'seed',
      entity: 'database',
      details: 'Memuat data contoh operasional dapur',
    });
    refreshState(next);
    notify('Data contoh dapur berhasil dimuat');
  };

  return (
    <div className="stack">
      <div className="glass-panel hero-balance">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', flexWrap: 'wrap' }}>
          <PulseRing score={insights.pulseScore} />
          <div>
            <p className="eyebrow">{(activeIdentity.name || 'KITCHEN PULSE').toUpperCase()} · LABA BERSIH AKURAT</p>
            <strong className="tabular">{rupiah(fin.netProfit)}</strong>
            <div className="muted">{activeIdentity.description || insights.pulseSummary}</div>
          </div>
        </div>
        <div className="header-actions">
          <button className="btn btn-outline" onClick={() => setPage('finance')}>
            <Plus size={15} /> Catat Transaksi
          </button>
          <button className="btn btn-primary" onClick={() => setPage('production')}>
            <ChefHat size={15} /> Produksi
          </button>
        </div>
      </div>

      {isFresh && (
        <div className="glass-panel card-pad">
          <EmptyState
            icon={<Sparkles size={24} />}
            title="Selamat Datang di Kitchen Ledger"
            description="Mulai dengan menambahkan bahan baku & transaksi pertama Anda, atau muat data contoh dapur komersial untuk mengeksplorasi analitik dan alur kerja."
            action={
              <div className="header-actions">
                <button className="btn btn-primary" onClick={handleLoadSample}>
                  <Sparkles size={15} /> Muat Data Contoh Dapur
                </button>
                <button className="btn btn-outline" onClick={() => setPage('inventory')}>
                  Tambah Bahan Manual
                </button>
              </div>
            }
          />
        </div>
      )}

      <div className="grid-kpi">
        <div className="glass-panel interactive kpi-card">
          <div className="kpi-icon green">
            <TrendingUp size={20} />
          </div>
          <div>
            <div className="kpi-label">Total Pemasukan</div>
            <div className="kpi-value">{rupiah(fin.totalIncome)}</div>
          </div>
        </div>
        <div className="glass-panel interactive kpi-card">
          <div className="kpi-icon red">
            <Wallet size={20} />
          </div>
          <div>
            <div className="kpi-label">Sisa Uang</div>
            <div className="kpi-value">{rupiah(fin.cashBalance)}</div>
          </div>
        </div>
        <div className="glass-panel interactive kpi-card">
          <div className="kpi-icon blue">
            <Package size={20} />
          </div>
          <div>
            <div className="kpi-label">Valuasi Gudang (FIFO)</div>
            <div className="kpi-value">{rupiah(fin.inventoryValuation)}</div>
          </div>
        </div>
        <div className="glass-panel interactive kpi-card">
          <div className="kpi-icon amber">
            <AlertTriangle size={20} />
          </div>
          <div>
            <div className="kpi-label">Talangan Belum Diganti</div>
            <div className="kpi-value">{rupiah(fin.outstandingTotal)}</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-panel card-pad stack">
          <div className="row-between">
            <h3>Arus Kas 7 Hari Terakhir</h3>
            <span className="muted">Aktual dari transaksi</span>
          </div>
          <CashFlowBarChart data={insights.cashFlow7d} />
        </div>

        <div className="glass-panel card-pad stack">
          <div className="row-between">
            <h3>Distribusi Pengeluaran</h3>
            <span className="muted">Per waktu makan</span>
          </div>
          {insights.mealSlices.length === 0 ? (
            <EmptyState
              icon={<Activity size={22} />}
              title="Belum Ada Pengeluaran"
              description="Catat belanja dapur untuk melihat distribusi per waktu makan."
            />
          ) : (
            <DonutBreakdown slices={insights.mealSlices} centerLabel="Kategori" />
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="glass-panel card-pad stack">
          <div className="row-between">
            <h3>Peringatan & Aksi Prioritas</h3>
            <span className="badge">{insights.smartAlerts.length} aktif</span>
          </div>
          {insights.smartAlerts.length === 0 ? (
            <p className="muted">Semua indikator dapur dalam batas aman.</p>
          ) : (
            insights.smartAlerts.map((alert) => (
              <button
                key={alert.id}
                onClick={() => setPage(alert.targetPage)}
                className="row-between"
                style={{
                  padding: '0.65rem 0.8rem',
                  borderRadius: 10,
                  background: 'var(--surface-input)',
                  border: '1px solid var(--border-glass)',
                  textAlign: 'left',
                }}
              >
                <div>
                  <span
                    className={`badge ${
                      alert.severity === 'critical'
                        ? 'red'
                        : alert.severity === 'warning'
                          ? 'amber'
                          : 'blue'
                    }`}
                  >
                    {alert.title}
                  </span>
                  <div className="muted" style={{ marginTop: 4 }}>{alert.detail}</div>
                </div>
                <ChevronRight size={16} />
              </button>
            ))
          )}
        </div>

        <div className="glass-panel card-pad stack">
          <div className="row-between">
            <h3>Inteligensi Food Cost & Waste</h3>
            <button className="btn btn-outline btn-sm" onClick={() => setPage('recipes')}>
              <BookOpen size={14} /> Menu
            </button>
          </div>
          <div className="grid-2">
            <div>
              <div className="muted">Rata-rata Food Cost</div>
              <strong className="tabular">{insights.avgFoodCostPct}%</strong>
            </div>
            <div>
              <div className="muted">Rasio Waste Produksi</div>
              <strong className="tabular">{insights.wasteRatePct}%</strong>
            </div>
          </div>
          {insights.topValuedIngredients.length > 0 && (
            <div className="stack" style={{ gap: '0.35rem' }}>
              <div className="muted">Aset Bahan Tertinggi:</div>
              {insights.topValuedIngredients.slice(0, 3).map((item) => (
                <div key={item.id} className="row-between" style={{ fontSize: '0.82rem' }}>
                  <span>{item.name}</span>
                  <strong className="tabular">{rupiah(item.valuation)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
