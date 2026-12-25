import React, { useMemo, useState } from 'react';
import { Command, Search, X } from 'lucide-react';
import { useApp, type PageId } from '../../context/AppContext';
import type { Permission } from '../../types';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

const PAGE_COMMANDS: Array<{ id: PageId; label: string; perm: Permission }> = [
  { id: 'dashboard', label: 'Buka Dashboard & Kitchen Pulse', perm: 'dashboard:view' },
  { id: 'inventory', label: 'Buka Inventaris & FIFO', perm: 'inventory:view' },
  { id: 'recipes', label: 'Buka Resep & Buku Resep Digital', perm: 'recipes:view' },
  { id: 'procurement', label: 'Buka Pengadaan & Purchase Order', perm: 'procurement:view' },
  { id: 'production', label: 'Buka Produksi & Waste', perm: 'production:view' },
  { id: 'finance', label: 'Buka Keuangan, Kas & Talangan', perm: 'finance:view' },
  { id: 'safety', label: 'Buka Keamanan Pangan & Suhu', perm: 'safety:view' },
  { id: 'team', label: 'Buka Tim, RBAC & Checklist', perm: 'team:view' },
  { id: 'reports', label: 'Buka Laporan & Analitik', perm: 'reports:view' },
  { id: 'settings', label: 'Buka Appearance Studio & Backup', perm: 'settings:manage' },
  { id: 'about', label: 'Buka Tentang Aplikasi', perm: 'dashboard:view' },
  { id: 'support', label: 'Buka Dukung Developer', perm: 'dashboard:view' },
  { id: 'feedback', label: 'Buka Kirim Masukan & Bug', perm: 'dashboard:view' },
  { id: 'privacy', label: 'Buka Kebijakan Privasi', perm: 'dashboard:view' },
  { id: 'terms', label: 'Buka Syarat & Ketentuan', perm: 'dashboard:view' },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { db, repo, currentUser, can, setPage, refreshState, notify } = useApp();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    for (const p of PAGE_COMMANDS) {
      if (can(p.perm)) {
        list.push({
          id: `nav-${p.id}`,
          group: 'Navigasi',
          label: p.label,
          run: () => {
            setPage(p.id);
            onClose();
          },
        });
      }
    }

    if (can('settings:manage') && repo) {
      const themes: Array<{ id: 'dark' | 'light' | 'oled'; label: string }> = [
        { id: 'dark', label: 'Tema: Dark Liquid Glass' },
        { id: 'light', label: 'Tema: Light Liquid Glass' },
        { id: 'oled', label: 'Tema: OLED Pure Black' },
      ];
      for (const t of themes) {
        list.push({
          id: `theme-${t.id}`,
          group: 'Tampilan',
          label: t.label,
          run: async () => {
            const next = await repo.updateAppearance({ ...db.appearance, theme: t.id }, currentUser);
            refreshState(next);
            notify(t.label);
            onClose();
          },
        });
      }
    }

    for (const ing of db.ingredients.slice(0, 12)) {
      list.push({
        id: `ing-${ing.id}`,
        group: 'Bahan Baku',
        label: ing.name,
        hint: `${ing.category} · ${ing.unit}`,
        run: () => {
          setPage('inventory');
          onClose();
        },
      });
    }

    for (const rec of db.recipes.slice(0, 12)) {
      list.push({
        id: `rec-${rec.id}`,
        group: 'Resep',
        label: rec.name,
        hint: `${rec.portions} porsi`,
        run: () => {
          setPage('recipes');
          onClose();
        },
      });
    }

    const q = query.trim().toLowerCase();
    return q
      ? list.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q) ||
            (item.hint || '').toLowerCase().includes(q)
        )
      : list;
  }, [can, currentUser, db.appearance, db.ingredients, db.recipes, notify, onClose, query, refreshState, repo, setPage]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && items[clampedIndex]) {
      e.preventDefault();
      items[clampedIndex].run();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel modal-card stack"
        style={{ maxWidth: 560, padding: '1rem' }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-label="Command Palette"
      >
        <div className="row-between" style={{ gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1 }}>
            <Search size={17} />
            <input
              className="input"
              style={{ border: 0, background: 'transparent', padding: '0.35rem 0' }}
              placeholder="Cari halaman, bahan, resep, atau aksi..."
              value={query}
              onChange={(e) => { setQuery(e.target.value); setActiveIndex(0); }}
              autoFocus
            />
          </div>
          <button className="btn btn-outline btn-sm" onClick={onClose} aria-label="Tutup Command Palette">
            <X size={15} />
          </button>
        </div>

        <div className="stack" style={{ gap: '0.3rem', maxHeight: 320, overflowY: 'auto' }}>
          {items.map((item, idx) => (
            <button
              key={item.id}
              onClick={item.run}
              className="row-between"
              style={{
                padding: '0.58rem 0.75rem',
                borderRadius: 10,
                textAlign: 'left',
                background:
                  idx === clampedIndex
                    ? 'color-mix(in srgb, var(--accent) 22%, transparent)'
                    : 'transparent',
              }}
            >
              <span>
                <span className="muted" style={{ fontSize: '0.7rem', marginRight: 8 }}>
                  {item.group}
                </span>
                <strong style={{ fontSize: '0.84rem' }}>{item.label}</strong>
              </span>
              {item.hint && <span className="muted">{item.hint}</span>}
            </button>
          ))}
          {items.length === 0 && (
            <div className="muted" style={{ padding: '1rem', textAlign: 'center' }}>
              <Command size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Tidak ada hasil untuk "{query}"
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
