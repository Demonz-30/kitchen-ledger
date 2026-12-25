import {
  BarChart3,
  BookOpen,
  ChefHat,
  ChevronRight,
  FileText,
  HeartHandshake,
  Info,
  Lock,
  LogOut,
  MessageSquarePlus,
  Package,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_LABELS } from '../services/auth';
import type { PageId, Permission } from '../types';

interface MenuCardItem {
  id: PageId;
  title: string;
  desc: string;
  icon: typeof Settings;
  perm: Permission;
}

export function MenuPage() {
  const { currentUser, setPage, can, logout, activeIdentity, lang } = useApp();

  const opsShortcuts: MenuCardItem[] = [
    { id: 'inventory', title: lang === 'en' ? 'Inventory & FIFO' : 'Inventaris & FIFO', desc: lang === 'en' ? 'Stock & batches' : 'Stok & batch', icon: Package, perm: 'inventory:view' },
    { id: 'recipes', title: lang === 'en' ? 'Recipes & Menu' : 'Resep & Menu', desc: lang === 'en' ? 'COGS & portions' : 'HPP & porsi', icon: BookOpen, perm: 'recipes:view' },
    { id: 'procurement', title: lang === 'en' ? 'Procurement' : 'Pengadaan & PO', desc: lang === 'en' ? 'Suppliers & PO' : 'Supplier & PO', icon: ShoppingBag, perm: 'procurement:view' },
    { id: 'production', title: lang === 'en' ? 'Production' : 'Produksi & Waste', desc: lang === 'en' ? 'Cooking & waste' : 'Masak & waste', icon: ChefHat, perm: 'production:view' },
    { id: 'finance', title: lang === 'en' ? 'Finance' : 'Keuangan & Kas', desc: 'Sisa Uang & kas', icon: Wallet, perm: 'finance:view' },
    { id: 'safety', title: lang === 'en' ? 'Food Safety' : 'Keamanan Pangan', desc: lang === 'en' ? 'Temp & sanitation' : 'Suhu & sanitasi', icon: ShieldAlert, perm: 'safety:view' },
    { id: 'reports', title: lang === 'en' ? 'Reports' : 'Laporan & Analitik', desc: 'PDF, Excel & WA', icon: BarChart3, perm: 'reports:view' },
  ];

  const controlSections: Array<{ group: string; items: MenuCardItem[] }> = [
    {
      group: lang === 'en' ? 'Organization & System' : 'Organisasi & Sistem',
      items: [
        {
          id: 'team',
          title: lang === 'en' ? 'Team & Permissions' : 'Tim & Izin Akses',
          desc: lang === 'en' ? 'Roles, invite codes, checklists, & audit logs' : 'Peran, kode undangan, checklist, & log audit',
          icon: Users,
          perm: 'team:view',
        },
        {
          id: 'settings',
          title: lang === 'en' ? 'Settings & Appearance Studio' : 'Pengaturan & Appearance Studio',
          desc: lang === 'en' ? 'Identity, themes, notifications, language, & backup' : 'Identitas, tema, notifikasi, bahasa, & backup',
          icon: Settings,
          perm: 'settings:manage',
        },
      ],
    },
    {
      group: lang === 'en' ? 'Information & Support' : 'Informasi & Dukungan',
      items: [
        {
          id: 'about',
          title: lang === 'en' ? 'About App' : 'Tentang Aplikasi',
          desc: lang === 'en' ? 'Platform overview & version details' : 'Ringkasan platform & detail versi',
          icon: Info,
          perm: 'dashboard:view',
        },
        {
          id: 'support',
          title: lang === 'en' ? 'Support Developer' : 'Dukung Developer',
          desc: 'Trakteer & GitHub',
          icon: HeartHandshake,
          perm: 'dashboard:view',
        },
        {
          id: 'feedback',
          title: lang === 'en' ? 'Send Feedback' : 'Kirim Masukan',
          desc: lang === 'en' ? 'WhatsApp & email feedback' : 'Masukan via WhatsApp & email',
          icon: MessageSquarePlus,
          perm: 'dashboard:view',
        },
        {
          id: 'privacy',
          title: lang === 'en' ? 'Privacy Policy' : 'Kebijakan Privasi',
          desc: lang === 'en' ? 'Local-first data & PIN security' : 'Data lokal & keamanan PIN',
          icon: Lock,
          perm: 'dashboard:view',
        },
        {
          id: 'terms',
          title: lang === 'en' ? 'Terms of Service' : 'Syarat & Ketentuan',
          desc: lang === 'en' ? 'Usage boundaries & responsibilities' : 'Ketentuan & tanggung jawab',
          icon: FileText,
          perm: 'dashboard:view',
        },
      ],
    },
  ];

  return (
    <div className="stack">
      <section className="glass-panel card-pad row-between">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {activeIdentity.logoDataUrl ? (
            <img src={activeIdentity.logoDataUrl} alt={activeIdentity.name} className="brandmark-img" />
          ) : (
            <div className="brandmark" aria-hidden="true">
              <img src="/branding/kitchen-ledger-symbol-transparent.png" alt="" className="brandmark-symbol" />
            </div>
          )}
          <div>
            <p className="eyebrow">{activeIdentity.name || 'KITCHEN LEDGER'}</p>
            <h2 style={{ margin: 0 }}>{currentUser?.name}</h2>
            <div className="muted">
              <Shield size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {currentUser ? ROLE_LABELS[currentUser.role] : ''}
            </div>
          </div>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={logout}>
          <LogOut size={14} /> {lang === 'en' ? 'Sign Out' : 'Keluar'}
        </button>
      </section>

      <section className="stack">
        <div className="nav-section-label">{lang === 'en' ? 'Operations' : 'Operasional'}</div>
        <div className="grid-3">
          {opsShortcuts.filter((i) => can(i.perm)).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="glass-panel interactive card-pad row-between"
                style={{ textAlign: 'left' }}
                onClick={() => setPage(item.id, { fromMenu: true })}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span className="badge"><Icon size={15} /></span>
                  <div>
                    <strong style={{ fontSize: '0.88rem' }}>{item.title}</strong>
                    <div className="muted" style={{ fontSize: '0.74rem' }}>{item.desc}</div>
                  </div>
                </div>
                <ChevronRight size={15} />
              </button>
            );
          })}
        </div>
      </section>

      {controlSections.map((section) => {
        const visible = section.items.filter((i) => can(i.perm));
        if (visible.length === 0) return null;
        return (
          <section key={section.group} className="stack">
            <div className="nav-section-label">{section.group}</div>
            <div className="grid-2">
              {visible.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="glass-panel interactive card-pad row-between"
                    style={{ textAlign: 'left' }}
                    onClick={() => setPage(item.id, { fromMenu: true })}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span className="badge"><Icon size={16} /></span>
                      <div>
                        <strong style={{ fontSize: '0.9rem' }}>{item.title}</strong>
                        <div className="muted" style={{ fontSize: '0.76rem' }}>{item.desc}</div>
                      </div>
                    </div>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
