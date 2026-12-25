import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  EllipsisVertical,
  Home,
  LayoutGrid,
  LogOut,
  Package,
  Search,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CommandPalette } from './components/ui/CommandPalette';
import { NotificationsPopover } from './components/ui/NotificationsPopover';
import { AppProvider, useApp, type PageId } from './context/AppContext';
import { DashboardPage } from './pages/DashboardPage';
import { FinancePage } from './pages/FinancePage';
import { InventoryPage } from './pages/InventoryPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { ProductionPage } from './pages/ProductionPage';
import { RecipesPage } from './pages/RecipesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SafetyPage } from './pages/SafetyPage';
import { SettingsPage } from './pages/SettingsPage';
import { TeamPage } from './pages/TeamPage';
import { ROLE_LABELS } from './services/auth';
import { computeKitchenInsights } from './services/insights';
import type { Permission } from './types';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof Home;
  perm: Permission;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home, perm: 'dashboard:view' },
  { id: 'inventory', label: 'Inventaris & FIFO', icon: Package, perm: 'inventory:view' },
  { id: 'recipes', label: 'Resep & Menu', icon: BookOpen, perm: 'recipes:view' },
  { id: 'procurement', label: 'Pengadaan & PO', icon: ShoppingBag, perm: 'procurement:view' },
  { id: 'production', label: 'Produksi & Waste', icon: ChefHat, perm: 'production:view' },
  { id: 'finance', label: 'Keuangan & Kas', icon: Wallet, perm: 'finance:view' },
  { id: 'safety', label: 'Keamanan Pangan', icon: ShieldAlert, perm: 'safety:view' },
  { id: 'team', label: 'Tim & Checklist', icon: Users, perm: 'team:view' },
  { id: 'reports', label: 'Laporan & Analitik', icon: BarChart3, perm: 'reports:view' },
  { id: 'settings', label: 'Appearance & Backup', icon: Settings, perm: 'settings:manage' },
];

function AppShell() {
  const { db, ready, currentUser, page, setPage, toast, can, logout, storageKind } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setCmdOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!ready) {
    return (
      <div className="modal-backdrop">
        <div className="glass-panel card-pad">Memuat Kitchen Ledger...</div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthGate />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => can(item.perm));
  const activeNav = visibleNav.find((n) => n.id === page) || visibleNav[0];
  const insights = computeKitchenInsights(db);
  const dockPrimaryIds: PageId[] = ['dashboard', 'inventory', 'production', 'finance'];
  const dockItems = visibleNav.filter((item) => dockPrimaryIds.includes(item.id));

  return (
    <div className="app-shell">
      <aside className={`glass-panel sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brandmark">K</div>
          <div>
            <div className="brand-title">KITCHEN</div>
            <div className="brand-sub">OPERATIONS</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Navigasi utama">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${activeNav?.id === item.id ? 'active' : ''}`}
                onClick={() => {
                  setPage(item.id);
                  setDrawerOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="offline-badge">
          <div>
            <span className="status-dot" />
            {online ? 'Siap Offline & Sinkron' : 'Mode Offline Aktif'}
          </div>
          <div className="muted" style={{ marginTop: 4 }}>
            DB: {storageKind.toUpperCase()}
          </div>
        </div>

        <div className="row-between" style={{ paddingTop: '0.5rem', borderTop: '1px solid var(--border-glass)' }}>
          <div>
            <strong style={{ fontSize: '0.82rem' }}>{currentUser.name}</strong>
            <div className="muted">{ROLE_LABELS[currentUser.role]}</div>
          </div>
          <button className="btn btn-outline btn-sm" onClick={logout} title="Keluar" aria-label="Keluar">
            <LogOut size={14} />
          </button>
        </div>
      </aside>

      {drawerOpen && (
        <div className="drawer-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      )}

      <main className="main-area">
        <header className="top-header">
          <div className="header-leading">
            <button
              className="menu-toggle"
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <EllipsisVertical size={20} />
            </button>
            <div>
              <p className="eyebrow">KITCHEN OPERATIONS PLATFORM</p>
              <h1>{activeNav?.label || 'Dashboard'}</h1>
            </div>
          </div>
          <div className="header-actions">
            <button
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Buka Command Palette"
            >
              <Search size={14} />
              <span>Cari cepat...</span>
              <span className="kbd">Ctrl K</span>
            </button>
            <NotificationsPopover />
          </div>
        </header>

        {activeNav?.id === 'dashboard' && <DashboardPage />}
        {activeNav?.id === 'inventory' && <InventoryPage />}
        {activeNav?.id === 'recipes' && <RecipesPage />}
        {activeNav?.id === 'procurement' && <ProcurementPage />}
        {activeNav?.id === 'production' && <ProductionPage />}
        {activeNav?.id === 'finance' && <FinancePage />}
        {activeNav?.id === 'safety' && <SafetyPage />}
        {activeNav?.id === 'team' && <TeamPage />}
        {activeNav?.id === 'reports' && <ReportsPage />}
        {activeNav?.id === 'settings' && <SettingsPage />}
      </main>

      <nav className="mobile-dock" aria-label="Navigasi cepat mobile">
        {dockItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav?.id === item.id;
          const badgeCount =
            item.id === 'dashboard' ? insights.smartAlerts.length : 0;
          const shortLabel =
            item.id === 'dashboard'
              ? 'Pulse'
              : item.id === 'inventory'
                ? 'Stok'
                : item.id === 'production'
                  ? 'Masak'
                  : 'Kas';
          return (
            <button
              key={item.id}
              className={`dock-item ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setPage(item.id);
                setDrawerOpen(false);
              }}
            >
              {badgeCount > 0 && <span className="dock-badge">{badgeCount}</span>}
              <Icon size={19} />
              <span>{shortLabel}</span>
            </button>
          );
        })}
        <button
          className={`dock-item ${drawerOpen ? 'active' : ''}`}
          aria-label="Menu lainnya"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen((v) => !v)}
        >
          <LayoutGrid size={19} />
          <span>Menu</span>
        </button>
      </nav>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
