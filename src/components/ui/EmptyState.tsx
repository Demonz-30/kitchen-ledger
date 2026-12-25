import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon}</div>
      <strong>{title}</strong>
      <p className="muted" style={{ maxWidth: 420, margin: 0 }}>
        {description}
      </p>
      {action && <div style={{ marginTop: '0.4rem' }}>{action}</div>}
    </div>
  );
}
