import { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export const EmptyState = ({ icon, title, description, action }: EmptyStateProps) => (
  <div
    style={{
      textAlign: 'center',
      padding: '24px 16px',
      color: 'var(--text-muted)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 8,
    }}
  >
    {icon && <div style={{ fontSize: 32 }}>{icon}</div>}
    <div
      style={{
        fontFamily: 'var(--font-head)',
        fontWeight: 600,
        fontSize: 16,
        color: 'var(--text)',
      }}
    >
      {title}
    </div>
    {description && <div style={{ fontSize: 14, maxWidth: '44ch' }}>{description}</div>}
    {action && <div style={{ marginTop: 8 }}>{action}</div>}
  </div>
);
