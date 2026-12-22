import { useState } from 'react';
import { Button } from '@chessquery/ui-lib';
import { ChessPiece } from '../chess/ChessPiece';
import { EXERCISES, INITIAL_FEN, fenOf, piecesOf, turnOf } from '../../lib/chess';
import { ERASER } from './position';

const PALETTE = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p'];
const PIECE_NAME: Record<string, string> = { k: 'rey', q: 'dama', r: 'torre', b: 'alfil', n: 'caballo', p: 'peón' };
const pieceLabel = (p: string) => `${PIECE_NAME[p.toLowerCase()]} ${p === p.toUpperCase() ? 'blanco' : 'negro'}`;

/** Armar una posición: paleta de piezas, a quién le toca, ejercicios listos y pegar un FEN. */
export const PositionEditor = ({ fen, onPosition, tool, setTool }: {
  fen: string; onPosition: (fen: string) => void; tool: string; setTool: (t: string) => void;
}) => {
  const [fenText, setFenText] = useState('');
  const turn = turnOf(fen);
  return (
    <div className="cq-pizarra-tools">
      <div className="cq-pizarra-palette" role="group" aria-label="Pieza para poner">
        {PALETTE.map((p) => (
          <button key={p} type="button" aria-pressed={tool === p} aria-label={pieceLabel(p)} title={pieceLabel(p)} onClick={() => setTool(p)}>
            <ChessPiece piece={p} />
          </button>
        ))}
        <button type="button" aria-pressed={tool === ERASER} onClick={() => setTool(ERASER)}>Quitar</button>
      </div>
      <div className="cq-actions">
        <Button size="sm" variant="secondary" onClick={() => onPosition(fenOf(piecesOf(fen), turn === 'w' ? 'b' : 'w'))}>
          Juegan {turn === 'w' ? 'blancas' : 'negras'} (cambiar)
        </Button>
        <Button size="sm" variant="secondary" onClick={() => onPosition(INITIAL_FEN)}>Posición inicial</Button>
        <Button size="sm" variant="secondary" onClick={() => onPosition(fenOf({ e1: 'K', e8: 'k' }, 'w'))}>Solo los reyes</Button>
      </div>
      <label className="cq-field">Ejercicio
        <select value="" onChange={(e) => e.target.value && onPosition(e.target.value)}>
          <option value="">Elegir un ejercicio…</option>
          {EXERCISES.map((x) => <option key={x.name} value={x.fen}>{x.name}</option>)}
        </select>
      </label>
      <form className="cq-actions" onSubmit={(e) => { e.preventDefault(); if (fenText.trim()) onPosition(fenText.trim()); setFenText(''); }}>
        <label className="cq-field">Pegar una posición (FEN)
          <input value={fenText} onChange={(e) => setFenText(e.target.value)} spellCheck={false} placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" />
        </label>
        <Button size="sm" type="submit" variant="secondary">Usar</Button>
      </form>
    </div>
  );
};
