import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChefHat,
  FileText,
  HeartHandshake,
  Home,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  MessageSquarePlus,
  Package,
  Search,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CommandPalette } from './components/ui/CommandPalette';
import { NotificationsPopover } from './components/ui/NotificationsPopover';
import { StartupIntro } from './components/StartupIntro';
import { AppProvider, useApp, type PageId } from './context/AppContext';
import type { TranslationKey } from './i18n';
import { AboutPage } from './pages/AboutPage';
import { DashboardPage } from './pages/DashboardPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { FinancePage } from './pages/FinancePage';
import { InventoryPage } from './pages/InventoryPage';
import { MenuPage } from './pages/MenuPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { ProductionPage } from './pages/ProductionPage';
import { RecipesPage } from './pages/RecipesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SafetyPage } from './pages/SafetyPage';
import { SettingsPage } from './pages/SettingsPage';
import { SupportPage } from './pages/SupportPage';
import { TeamPage } from './pages/TeamPage';
import { TermsPage } from './pages/TermsPage';
import { ROLE_LABELS } from './services/auth';
import { computeKitchenInsights } from './services/insights';
import type { Permission } from './types';

interface NavItem {
  id: PageId;
  labelKey: TranslationKey;
  icon: typeof Home;
  perm: Permission;
  group: 'ops' | 'meta';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: Home, perm: 'dashboard:view', group: 'ops' },
  { id: 'inventory', labelKey: 'nav.inventory', icon: Package, perm: 'inventory:view', group: 'ops' },
  { id: 'recipes', labelKey: 'nav.recipes', icon: BookOpen, perm: 'recipes:view', group: 'ops' },
  { id: 'procurement', labelKey: 'nav.procurement', icon: ShoppingBag, perm: 'procurement:view', group: 'ops' },
  { id: 'production', labelKey: 'nav.production', icon: ChefHat, perm: 'production:view', group: 'ops' },
  { id: 'finance', labelKey: 'nav.finance', icon: Wallet, perm: 'finance:view', group: 'ops' },
  { id: 'safety', labelKey: 'nav.safety', icon: ShieldAlert, perm: 'safety:view', group: 'ops' },
  { id: 'team', labelKey: 'nav.team', icon: Users, perm: 'team:view', group: 'ops' },
  { id: 'reports', labelKey: 'nav.reports', icon: BarChart3, perm: 'reports:view', group: 'ops' },
  { id: 'menu', labelKey: 'nav.menu', icon: LayoutGrid, perm: 'dashboard:view', group: 'meta' },
  { id: 'settings', labelKey: 'nav.settings', icon: Settings, perm: 'settings:manage', group: 'meta' },
  { id: 'about', labelKey: 'nav.about', icon: Info, perm: 'dashboard:view', group: 'meta' },
  { id: 'support', labelKey: 'nav.support', icon: HeartHandshake, perm: 'dashboard:view', group: 'meta' },
  { id: 'feedback', labelKey: 'nav.feedback', icon: MessageSquarePlus, perm: 'dashboard:view', group: 'meta' },
  { id: 'privacy', labelKey: 'nav.privacy', icon: Lock, perm: 'dashboard:view', group: 'meta' },
  { id: 'terms', labelKey: 'nav.terms', icon: FileText, perm: 'dashboard:view', group: 'meta' },
];

function AppShell() {
  const { db, ready, startupError, retryStartup, currentUser, page, cameFromMenu, setPage, toast, can, logout, storageKind, t, activeIdentity, lang } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const mainRef = useRef<HTMLElement>(null);
  const prevPageRef = useRef<PageId>(page);

  useEffect(() => {
    if (prevPageRef.current === page) return;
    prevPageRef.current = page;
    const behavior: ScrollBehavior = db.appearance.reducedMotion ? 'auto' : 'smooth';
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior });
    }
    if (mainRef.current && typeof mainRef.current.scrollTo === 'function') {
      mainRef.current.scrollTo({ top: 0, behavior });
    }
  }, [page, db.appearance.reducedMotion]);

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

  const insights = useMemo(() => computeKitchenInsights(db), [db]);

  if (startupError) {
    return (
      <div className="modal-backdrop">
        <div className="glass-panel modal-card stack" role="alert" style={{ maxWidth: 460 }}>
          <p className="eyebrow">PENYIMPANAN LOKAL</p>
          <h2>Gagal Memuat Data Dapur</h2>
          <p className="muted">
            {startupError}. Data Anda tidak diubah. Periksa ruang penyimpanan atau izin
            peramban, lalu coba lagi.
          </p>
          <button type="button" className="btn btn-primary" onClick={retryStartup}>
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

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
  const opsNav = visibleNav.filter((item) => item.group === 'ops');
  const metaNav = visibleNav.filter((item) => item.group === 'meta');
  const activeNav = visibleNav.find((n) => n.id === page) || visibleNav[0];
  const dockPrimaryIds: PageId[] = ['dashboard', 'inventory', 'production', 'finance'];
  const dockItems = visibleNav.filter((item) => dockPrimaryIds.includes(item.id));
  const kitchenTitle = activeIdentity.name?.trim() || 'KITCHEN';

  return (
    <div className="app-shell">
      <aside className={`glass-panel sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="row-between">
          <div className="brand">
            {activeIdentity.logoDataUrl ? (
              <img
                src={activeIdentity.logoDataUrl}
                alt={kitchenTitle}
                className="brandmark-img"
                data-startup-logo-target=""
                data-startup-logo-kind="image"
              />
            ) : (
              <div
                className="brandmark"
                aria-hidden="true"
                data-startup-logo-target=""
                data-startup-logo-kind="brandmark"
              >
                <img src="/branding/kitchen-ledger-symbol-transparent.png" alt="" className="brandmark-symbol" />
              </div>
            )}
            <div>
              <div className="brand-title">{kitchenTitle.toUpperCase()}</div>
              <div className="brand-sub">{activeIdentity.category || 'OPERATIONS'}</div>
            </div>
          </div>
          <button
            type="button"
            className="drawer-close"
            aria-label="Tutup menu navigasi"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav-list" aria-label="Navigasi utama">
          <div className="nav-section-label">{t('nav.opsGroup')}</div>
          {opsNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav?.id === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setPage(item.id);
                  setDrawerOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}

          <div className="nav-section-label">{t('nav.metaGroup')}</div>
          {metaNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav?.id === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setPage(item.id);
                  setDrawerOpen(false);
                }}
              >
                <Icon size={18} />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="offline-badge">
          <div>
            <span className="status-dot" />
            {online ? t('common.offlineReady') : t('common.offlineActive')}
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

      <main ref={mainRef} className="main-area">
        <header className="top-header">
          <div className="header-leading">
            {cameFromMenu && activeNav?.id !== 'menu' && activeNav?.id !== 'dashboard' && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                aria-label={lang === 'en' ? 'Back to Menu' : 'Kembali ke Menu'}
                title={lang === 'en' ? 'Back to Menu' : 'Kembali ke Menu'}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.history.length > 1) {
                    window.history.back();
                  } else {
                    setPage('menu');
                  }
                }}
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div>
              <p className="eyebrow">KITCHEN OPERATIONS PLATFORM</p>
              <h1>{activeNav ? t(activeNav.labelKey) : t('nav.dashboard')}</h1>
            </div>
          </div>
          <div className="header-actions">
            <button
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Buka Command Palette"
            >
              <Search size={14} />
              <span>{t('common.search')}</span>
              <span className="kbd">Ctrl K</span>
            </button>
            <NotificationsPopover />
          </div>
        </header>

        <div key={activeNav?.id} className="page-transition">
          {activeNav?.id === 'dashboard' && <DashboardPage />}
          {activeNav?.id === 'inventory' && <InventoryPage />}
          {activeNav?.id === 'recipes' && <RecipesPage />}
          {activeNav?.id === 'procurement' && <ProcurementPage />}
          {activeNav?.id === 'production' && <ProductionPage />}
          {activeNav?.id === 'finance' && <FinancePage />}
          {activeNav?.id === 'safety' && <SafetyPage />}
          {activeNav?.id === 'team' && <TeamPage />}
          {activeNav?.id === 'reports' && <ReportsPage />}
          {activeNav?.id === 'menu' && <MenuPage />}
          {activeNav?.id === 'settings' && <SettingsPage />}
          {activeNav?.id === 'about' && <AboutPage />}
          {activeNav?.id === 'support' && <SupportPage />}
          {activeNav?.id === 'feedback' && <FeedbackPage />}
          {activeNav?.id === 'privacy' && <PrivacyPage />}
          {activeNav?.id === 'terms' && <TermsPage />}
        </div>
      </main>

      <nav className="mobile-dock" aria-label="Navigasi cepat mobile">
        {dockItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav?.id === item.id;
          const badgeCount =
            item.id === 'dashboard' ? insights.smartAlerts.length : 0;
          const shortLabel =
            item.id === 'dashboard'
              ? t('nav.dock.pulse')
              : item.id === 'inventory'
                ? t('nav.dock.stock')
                : item.id === 'production'
                  ? t('nav.dock.cook')
                  : t('nav.dock.cash');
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
          className={`dock-item ${activeNav?.id === 'menu' ? 'active' : ''}`}
          aria-label="Menu lainnya"
          aria-current={activeNav?.id === 'menu' ? 'page' : undefined}
          onClick={() => setPage('menu')}
        >
          <LayoutGrid size={19} />
          <span>{t('nav.dock.menu')}</span>
        </button>
      </nav>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function AppStartup() {
  const { ready, db } = useApp();
  const reducedMotion =
    db.appearance.reducedMotion ||
    !db.appearance.animations ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [introMounted, setIntroMounted] = useState(true);
  const finishIntro = useCallback(() => {
    document.documentElement.style.removeProperty('background');
    document.body.style.removeProperty('background');
    document.body.dataset.startupComplete = 'true';
    setIntroMounted(false);
  }, []);

  return (
    <>
      <AppShell />
      {introMounted && (
        <StartupIntro
          ready={ready}
          reducedMotion={reducedMotion}
          onTransitionEnd={finishIntro}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppStartup />
    </AppProvider>
  );
}
