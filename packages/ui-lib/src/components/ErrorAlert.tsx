import { ReactNode } from 'react';
import { Icon } from './Icon';

export interface ErrorAlertProps {
  title?: string;
  message?: ReactNode;
  onRetry?: () => void;
}

export const ErrorAlert = ({ title = 'Ocurrió un error', message, onRetry }: ErrorAlertProps) => (
  <div
    style={{
      border: '1.5px solid var(--cq-err)',
      background: 'var(--cq-err-soft)',
      borderRadius: 'var(--r-sm)',
      padding: '14px 16px',
      color: 'var(--text)',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
    }}
    role="alert"
  >
    <div
      style={{
        fontFamily: 'var(--font-head)',
        fontWeight: 600,
        fontSize: 15,
        color: 'var(--red)',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
      }}
    >
      <Icon name="warning" size={18} /> {title}
    </div>
    {message && <div style={{ fontSize: 14, color: 'var(--text-muted)' }}>{message}</div>}
    {onRetry && (
      <button type="button" className="btn btn-ghost" onClick={onRetry} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
        <Icon name="arrow-clockwise" /> Reintentar
      </button>
    )}
  </div>
);
