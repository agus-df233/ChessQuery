/** Descarga un PGN que ya está en el navegador (sin otra llamada). */
export const downloadPgn = (pgn: string, name: string) => {
  const url = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
