/**
 * Piezas de todos los tableros (partida, sala, pizarra, visor, portada): set «celtic» de Maurizio Monge, licencia MIT
 * (ver `public/piezas/celtic/LICENSE` y `docs/arquitectura/tablero-y-motor.md`). Son SVG estáticos en `public/`: no
 * pesan en el bundle inicial, el navegador los guarda en caché y se ven nítidos a cualquier tamaño (celular o
 * proyector).
 *
 * Cambiar de set es cambiar {@link PIECE_SET} y la carpeta en `public/piezas/`: ningún tablero conoce el dibujo.
 */
export const PIECE_SET = 'celtic';

/** Letra de pieza en FEN: mayúscula blancas, minúscula negras. */
const VALID = /^[KQRBNPkqrbnp]$/;

/** URL del dibujo de una pieza FEN («K» → «…/wK.svg», «n» → «…/bN.svg»); null si no es una pieza válida. */
export const pieceUrl = (piece: string): string | null => {
  if (!VALID.test(piece)) return null;
  const color = piece === piece.toUpperCase() ? 'w' : 'b';
  return `${import.meta.env.BASE_URL}piezas/${PIECE_SET}/${color}${piece.toUpperCase()}.svg`;
};

/**
 * Una pieza. Es decorativa (`alt=""`): el nombre accesible lo da la casilla («e4, peón blanco»), así el lector de
 * pantalla no la anuncia dos veces. No se puede arrastrar como imagen ni seleccionar: no interfiere con los clics.
 */
export const ChessPiece = ({ piece, className }: { piece?: string; className?: string }) => {
  const src = piece ? pieceUrl(piece) : null;
  if (!src) return null;
  return <img src={src} alt="" aria-hidden="true" draggable={false} decoding="async"
              className={className ? `cq-piece ${className}` : 'cq-piece'} />;
};
