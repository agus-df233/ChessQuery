/**
 * Actualizador de la caché para estados con versión (partida, sala, sala en vivo): conserva el que ya está si es más
 * nuevo. El mismo estado llega por varias vías (respuesta de la acción propia, WebSocket y long polling) y en
 * cualquier orden: una respuesta HTTP atrasada no debe pisar la jugada del rival que ya llegó por el socket.
 */
export const newest = <T extends { version: number }>(latest: T) =>
  (prev: T | undefined): T => (prev && prev.version > latest.version ? prev : latest);
