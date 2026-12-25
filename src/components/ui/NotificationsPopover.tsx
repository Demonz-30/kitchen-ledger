import { useState } from 'react';
import { Bell, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeKitchenInsights } from '../../services/insights';

export function NotificationsPopover() {
  const { db, setPage } = useApp();
  const [open, setOpen] = useState(false);
  const insights = computeKitchenInsights(db);
  const count = insights.smartAlerts.length;

  return (
    <div className="popover-wrap">
      <button
        className="btn btn-outline btn-sm"
        aria-label="Notifikasi Operasional"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Bell size={16} />
        {count > 0 && <span className="badge red">{count}</span>}
      </button>

      {open && (
        <div className="glass-panel popover-panel stack">
          <div className="row-between">
            <strong>Peringatan Dapur ({count})</strong>
            <button className="muted" onClick={() => setOpen(false)}>
              Tutup
            </button>
          </div>
          {count === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              Semua indikator dapur dalam kondisi optimal.
            </p>
          ) : (
            insights.smartAlerts.map((alert) => (
              <button
                key={alert.id}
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
        </div>
      )}
    </div>
  );
}
