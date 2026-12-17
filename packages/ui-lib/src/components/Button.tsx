import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '../utils/cn';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Recién terminó bien (por ejemplo «guardado»): muestra un ✓ breve. El nombre accesible no cambia. */
  done?: boolean;
  fullWidth?: boolean;
}

const SIZE_STYLES: Record<Size, { height: string; padding: string; fontSize: string }> = {
  sm: { height: '32px', padding: '0 12px', fontSize: '13px' },
  md: { height: '40px', padding: '0 16px', fontSize: '14px' },
  lg: { height: '48px', padding: '0 22px', fontSize: '16px' },
};

/** Estado visible del botón: cargando manda sobre «listo». */
const stateOf = (loading?: boolean, done?: boolean) => (loading ? 'loading' : done ? 'done' : undefined);

/** El spinner va encima de la etiqueta (que se vuelve transparente): el botón no cambia de ancho. Ambos decorativos. */
const StateIcon = ({ state }: { state: ReturnType<typeof stateOf> }) => {
  if (state === 'loading') return <span className="btn-spinner" aria-hidden="true" />;
  if (state === 'done') return <span className="btn-check" aria-hidden="true">✓</span>;
  return null;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, done, fullWidth, className, children, disabled, style, type, ...rest }, ref) => {
    const sz = SIZE_STYLES[size];
    const state = stateOf(loading, done);
    return (
      <button
        ref={ref}
        type={type ?? 'button'}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn('btn', `btn-${variant}`, state && `is-${state}`, className)}
        style={{
          height: sz.height,
          padding: sz.padding,
          fontSize: sz.fontSize,
          width: fullWidth ? '100%' : undefined,
          justifyContent: 'center',
          ...style,
        }}
        {...rest}
      >
        <StateIcon state={state} />
        <span className="btn-label">{children}</span>
      </button>
    );
  },
);
Button.displayName = 'Button';
