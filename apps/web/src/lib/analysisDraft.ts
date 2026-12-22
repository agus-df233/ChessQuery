/**
 * Lo mínimo para abrir una partida en el tablero de análisis y para el borrador guardado en el dispositivo. Va aparte
 * de `analysis.ts` porque lo usan pantallas de la carga inicial, que no deben arrastrar chess.js.
 */

const DRAFT_KEY = 'cq-analisis';

/** localStorage puede no estar (modo privado, datos bloqueados): se analiza igual, sin recordar el borrador. */
export const readStoredDraft = (): string | null => { try { return localStorage.getItem(DRAFT_KEY); } catch { return null; } };
export const storeDraft = (value: string) => { try { localStorage.setItem(DRAFT_KEY, value); } catch { /* sin almacenamiento */ } };
/** Al cerrar sesión: en un computador compartido, el análisis de una persona no le queda a la siguiente. */
export const forgetDraft = () => { try { localStorage.removeItem(DRAFT_KEY); } catch { /* sin almacenamiento */ } };
/** Avisa cuando otra ventana de este navegador cambia el borrador (el proyector sigue al tablero). */
export const onDraftChange = (listener: (value: string | null) => void) => {
  const onStorage = (e: StorageEvent) => { if (e.key === DRAFT_KEY) listener(e.newValue); };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
};

/** Partida que se abre en el tablero de análisis: viaja en el estado del enlace, nunca en la URL (trae nombres). */
export interface GameToAnalyze { moves: string[]; white: string; black: string; side?: 'white' | 'black' }
export const analyzeState = (game: GameToAnalyze) => ({ analizar: game });
/** Un análisis compartido por enlace, ya descargado. */
export const sharedState = (pgn: string) => ({ compartido: pgn });
