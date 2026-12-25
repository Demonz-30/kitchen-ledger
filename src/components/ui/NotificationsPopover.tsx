import React, { useMemo, useState } from 'react';
import { Bell, Check, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeKitchenInsights } from '../../services/insights';
import { createId, localDateISO } from '../../services/units';

export function NotificationsPopover() {
  const { db, repo, currentUser, setPage, refreshState, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const insights = useMemo(() => computeKitchenInsights(db), [db]);
  const reminders = db.reminders || [];
  const pendingReminders = reminders.filter((r) => !r.done);
  const count = insights.smartAlerts.length + pendingReminders.length;

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repo || !remTitle.trim()) return;
    const next = await repo.upsertReminder(
      {
        id: createId(),
        title: remTitle.trim(),
        dueDate: localDateISO(),
        done: false,
        createdBy: currentUser?.name,
      },
      currentUser
    );
    refreshState(next);
    setRemTitle('');
    notify('Pengingat ditambahkan');
  };

  return (
    <div className="popover-wrap">
      <button
        type="button"
        className="btn btn-outline notification-trigger"
        aria-label={`Notifikasi Operasional${count > 0 ? `, ${count} belum dibaca` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Bell className="notification-icon" size={19} aria-hidden="true" />
        {count > 0 && <span className="badge red notification-badge">{count}</span>}
      </button>

      {open && (
        <div className="glass-panel popover-panel stack">
          <div className="row-between">
            <strong>Pusat Notifikasi ({count})</strong>
            <button type="button" className="muted" onClick={() => setOpen(false)}>
              Tutup
            </button>
          </div>

          {insights.smartAlerts.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              Semua indikator dapur dalam kondisi optimal.
            </p>
          ) : (
            insights.smartAlerts.map((alert) => (
              <button
                key={alert.id}
                type="button"
                onClick={() => {
                  setPage(alert.targetPage);
                  setOpen(false);
                }}
                style={{
                  textAlign: 'left',
                  padding: '0.6rem',
                  borderRadius: 10,
                  background: 'var(--surface-input)',
                  border: '1px solid var(--border-glass)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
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
                    style={{ marginBottom: 4 }}
                  >
                    {alert.severity}
                  </span>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{alert.title}</div>
                  <div className="muted" style={{ fontSize: '0.72rem' }}>
                    {alert.detail}
                  </div>
                </div>
                <ChevronRight size={15} />
              </button>
            ))
          )}

          <div style={{ borderTop: '1px solid var(--border-glass)', paddingTop: '0.5rem' }} className="stack">
            <strong style={{ fontSize: '0.8rem' }}>Pengingat ({pendingReminders.length})</strong>
            <form onSubmit={handleAddReminder} style={{ display: 'flex', gap: '0.35rem' }}>
              <input
                className="input"
                type="text"
                placeholder="Tambah pengingat..."
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                style={{ padding: '0.35rem 0.55rem', fontSize: '0.78rem' }}
              />
              <button type="submit" className="btn btn-primary btn-sm" aria-label="Tambah pengingat">
                <Plus size={14} />
              </button>
            </form>
            {reminders.slice(0, 4).map((r) => (
              <div key={r.id} className="row-between" style={{ fontSize: '0.76rem' }}>
                <button
                  type="button"
                  onClick={async () => {
                    if (!repo) return;
                    const next = await repo.upsertReminder({ ...r, done: !r.done }, currentUser);
                    refreshState(next);
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: 6, textDecoration: r.done ? 'line-through' : 'none', opacity: r.done ? 0.6 : 1 }}
                >
                  <Check size={13} /> {r.title}
                </button>
                <button
                  type="button"
                  aria-label={`Hapus pengingat ${r.title}`}
                  onClick={async () => {
                    if (!repo) return;
                    const next = await repo.deleteReminder(r.id, currentUser);
                    refreshState(next);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
