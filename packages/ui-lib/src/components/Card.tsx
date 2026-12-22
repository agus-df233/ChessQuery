import { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  header?: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
  hover?: boolean;
}

export const Card = ({ header, footer, padded = true, hover, className, children, style, ...rest }: CardProps) => (
  <div className={cn('card', hover && 'card-hover', className)} style={style} {...rest}>
    {header && (
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid var(--border)',
          fontFamily: 'var(--font-head)',
          fontWeight: 600,
          fontSize: 16,
        }}
      >
        {header}
      </div>
    )}
    <div className={padded ? 'card-body' : undefined}>{children}</div>
    {footer && (
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--border)',
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        {footer}
      </div>
    )}
  </div>
);
