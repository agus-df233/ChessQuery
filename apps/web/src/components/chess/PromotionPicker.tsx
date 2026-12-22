import { ChessPiece } from './ChessPiece';

/** Piezas a las que se puede coronar, con su letra FEN (minúscula) y su nombre. */
const PROMOTIONS: [value: string, label: string][] = [['q', 'dama'], ['r', 'torre'], ['b', 'alfil'], ['n', 'caballo']];

/** A qué pieza corona un peón: cuatro botones grandes (táctiles), el elegido con aria-pressed. */
export const PromotionPicker = ({ color, value, onChange }: { color: 'WHITE' | 'BLACK'; value: string; onChange: (v: string) => void }) => (
  <div className="cq-promotion" role="group" aria-label="Coronar a">
    <span className="cq-muted">Coronar a</span>
    {PROMOTIONS.map(([v, label]) => (
      <button key={v} type="button" aria-pressed={value === v} aria-label={label} title={label} onClick={() => onChange(v)}>
        <ChessPiece piece={color === 'WHITE' ? v.toUpperCase() : v} />
      </button>
    ))}
  </div>
);

/** Un peón a una casilla de coronar (séptima de las blancas, segunda de las negras): solo entonces se elige pieza. */
export const canPromoteFrom = (piece: string | undefined, square: string | null) =>
  !!square && ((piece === 'P' && square.endsWith('7')) || (piece === 'p' && square.endsWith('2')));
