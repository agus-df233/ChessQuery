# Prototipo de estructura (A · Consola / B · Bolsillo)

Prototipo navegable de las 61 vistas de ChessQuery v3, sin backend. Sirve para elegir la estructura del front antes
del diseño visual. Usa los tokens neutros de `packages/ui-lib/src/theme/theme.css` y datos ficticios.

- **Publicado:** https://claude.ai/artifact/NnZaJJCfXE3TvVfW92WWqU (privado; se comparte desde su menú).
- **En local:** abre `index.html` en el navegador. Es HTML y JS sin compilar; chess.js 0.12.1 se carga desde cdnjs.
- **Links directos:** `#a-v5-6` abre la vista 5.6 en la dirección A; `#b-v5-6`, en la B.

| Archivo | Contenido |
|---|---|
| `nucleo.js` | estado, rutas por hash, shells A y B, diálogos/hojas, toasts, avisos y barra de demo |
| `tablero.js` | tablero accesible, partida en vivo simulada (reloj del «servidor»), visor y gráficos SVG |
| `torneo.js` | suizo simple, Buchholz y Sonneborn-Berger, inscripciones |
| `vistas-*.js` | una vista por `CQ.view({ id, n, flujo, t, ruta, acceso, estado, render })` |
| `arranque.js` | estado inicial, panel de vistas y guion de comparación |

Al agregar o renombrar una vista, regenera el índice con `node docs/prototipo/generar-indice.cjs`. Escribe
`indice-vistas.html` y `indice-vistas.pdf` desde este registro.
