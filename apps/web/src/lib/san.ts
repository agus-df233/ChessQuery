/** Notación en español, aparte de chess.ts para que la partida en vivo la use sin cargar chess.js. */

/** Letra de cada pieza en inglés (SAN) → español: Rey, Dama, Torre, Alfil, Caballo. La «O» del enroque no cambia. */
const ES: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };

/** "Nf3" → "Cf3", "exd8=Q+" → "exd8=D+", "O-O" → "O-O". */
export const sanEs = (san: string) => san.replace(/[KQRBN]/g, (c) => ES[c]);
