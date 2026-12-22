import { ReactNode } from 'react';
import { Icon } from './Icon';

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  width?: number | string;
  align?: 'left' | 'center' | 'right';
  render: (row: T, index: number) => ReactNode;
  /**
   * Cómo se ve la celda en el celular. `hide` la oculta siempre (el dato va entonces en otra celda, con
   * `.only-mobile`). Lo demás es para tablas apiladas (`stackOnMobile`): `full` ocupa todo el ancho de la
   * tarjeta, `order` la reubica (p. ej. el resultado al final) y `label` reemplaza al encabezado.
   */
  mobile?: { full?: boolean; order?: number; hide?: boolean; label?: string };
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string | number;
  emptyMessage?: string;
  /** O6-03: fila resaltada (p.ej. mesa activa para atajos de teclado). */
  activeRowKey?: string | number;
  /**
   * Nombre de la tabla. El contenedor con desplazamiento horizontal (pantallas angostas) es una región enfocable con
   * este nombre, para poder desplazarla con el teclado (WCAG 2.1.1).
   */
  label?: string;
  /**
   * Bajo 600 px cada fila se vuelve una tarjeta con la etiqueta de cada dato (en vez de desplazarse en horizontal).
   * Se conservan los roles de tabla (table/row/cell) para los lectores de pantalla.
   */
  stackOnMobile?: boolean;
  /** Datos por fila de la tarjeta apilada (2 por defecto; 3 para tablas con muchos números, como la clasificación). */
  stackColumns?: 2 | 3;

  // Pagination (optional, server-side)
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}

const cellClass = <T,>(c: TableColumn<T>) =>
  [c.mobile?.full && 'cell-full', c.mobile?.hide && 'cell-hide-mobile'].filter(Boolean).join(' ') || undefined;

const cellStyle = <T,>(c: TableColumn<T>) =>
  ({ textAlign: c.align ?? 'left', ...(c.mobile?.order != null ? { ['--cell-order' as string]: c.mobile.order } : {}) });

/** Roles de tabla explícitos solo cuando se apila (display:grid quita los roles nativos en algunos lectores). */
const roleIf = (stack: boolean) => (role: string) => (stack ? role : undefined);

const ACTIVE_ROW_STYLE = { background: 'var(--cq-accent-soft)', boxShadow: 'inset 3px 0 0 var(--cq-accent)' };

interface RowProps<T> { row: T; index: number; columns: TableColumn<T>[]; rowId: string | number; active: boolean; role: (r: string) => string | undefined }

function TableRow<T>({ row, index, columns, rowId, active, role }: RowProps<T>) {
  return (
    <tr key={rowId} role={role('row')} data-active={active || undefined} style={active ? ACTIVE_ROW_STYLE : undefined}>
      {columns.map((c) => (
        <td key={c.key} role={role('cell')} style={cellStyle(c)}
            data-label={c.mobile?.label ?? (typeof c.header === 'string' ? c.header : '')}
            className={cellClass(c)}>
          {c.render(row, index)}
        </td>
      ))}
    </tr>
  );
}

interface PagerProps { page?: number; totalPages?: number; onPageChange?: (page: number) => void }

/** Paginación del servidor: solo aparece con más de una página. */
const Pager = ({ page, totalPages, onPageChange }: PagerProps) => {
  if (typeof page !== 'number' || typeof totalPages !== 'number' || totalPages <= 1 || !onPageChange) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, padding: '12px 16px', borderTop: '1px solid var(--border)' }}>
      <button type="button" className="btn btn-ghost" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>
        <Icon name="arrow-left" /> Anterior
      </button>
      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Página {page + 1} de {totalPages}</span>
      <button type="button" className="btn btn-ghost" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)}>
        Siguiente <Icon name="arrow-right" />
      </button>
    </div>
  );
};

export function Table<T>({
  columns,
  rows,
  rowKey,
  emptyMessage = 'Sin resultados',
  activeRowKey,
  label = 'Tabla',
  stackOnMobile = false,
  stackColumns = 2,
  page,
  totalPages,
  onPageChange,
}: TableProps<T>) {
  const role = roleIf(stackOnMobile);
  return (
    <div>
      <div style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label={label}>
        <table className={stackOnMobile ? 'table-stack' : undefined} role={role('table')}
               style={stackOnMobile ? ({ ['--stack-cols' as string]: stackColumns }) : undefined}>
          <thead role={role('rowgroup')}>
            <tr role={role('row')}>
              {columns.map((c) => (
                <th key={c.key} role={role('columnheader')} className={cellClass(c)} style={{ width: c.width, textAlign: c.align ?? 'left' }}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role={role('rowgroup')}>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px 16px' }}>
                  {emptyMessage}
                </td>
              </tr>
            ) : rows.map((row, i) => {
              const id = rowKey(row, i);
              return <TableRow key={id} row={row} index={i} columns={columns} rowId={id} role={role}
                               active={activeRowKey != null && id === activeRowKey} />;
            })}
          </tbody>
        </table>
      </div>
      <Pager page={page} totalPages={totalPages} onPageChange={onPageChange} />
    </div>
  );
}
