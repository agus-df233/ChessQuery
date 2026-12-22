# Tablero: diseño, piezas y licencias

Todos los tableros de la web (partida 1v1, cuadrícula de la sala, pizarra del docente, visor de partidas, revisión de
planillas y portada) comparten un mismo diseño, definido en un solo lugar.

## Diseño

| Parte | Decisión | Dónde |
|---|---|---|
| Damero | «en-croissant», el de la v2 (ChessQuery_FS3-v2): claro `#e9edf2`, oscuro `#7c8ba1`, fijo en tema claro y oscuro | `packages/ui-lib/src/theme/theme.css` (`--cq-board-*`) |
| Última jugada | verde suave `rgb(120 178 130 / 0.5)` con marco verde oscuro, para distinguirla también en un proyector | mismo archivo |
| Piezas | set **celtic** en SVG, una imagen por pieza | `apps/web/public/piezas/celtic/`, componente `components/chess/ChessPiece.tsx` |
| Color de cada casilla | a1 oscura y h1 clara («blanca a la derecha») | `isDarkSquare` en `components/game/PlayBoard.tsx` |

- Las piezas son archivos estáticos: no pesan en el bundle inicial (presupuesto de 161 KB gzip), el navegador las
  guarda en caché y se ven nítidas a cualquier tamaño.
- `ChessPiece` es el único que conoce el dibujo. Cambiar de set es cambiar `PIECE_SET` y la carpeta en `public/piezas/`.
- La pieza es decorativa (`alt=""`): el nombre accesible lo da la casilla («e4, peón blanco»).
- Una letra que no es pieza FEN no arma una URL (el FEN puede venir de la red).

## Licencias (producto comercial)

ChessQuery se va a comercializar, así que en la web no se usan dibujos ni bibliotecas con licencia no comercial ni GPL.

| Recurso | Autor | Licencia | ¿Se usa? |
|---|---|---|---|
| Piezas celtic | Maurizio Monge (github.com/maurimo/chess-art), versión de lichess | MIT, ver `apps/web/public/piezas/celtic/LICENSE` | ✅ |
| Paleta en-croissant | dos colores y realces; no es una obra protegible | sin restricción | ✅ |
| `chess.js` (reglas en el navegador) | Jeff Hlywa | BSD-2-Clause | ✅ |
| `chessgame` (reglas en el servidor) | wolfraam | MIT | ✅ |
| Fuentes Bricolage Grotesque, Public Sans y DM Mono | sus autores (ver `apps/web/public/fonts/OFL-*.txt`) | SIL OFL 1.1 | ✅ |
| Íconos Phosphor | Phosphor Icons, ver `packages/ui-lib/LICENSE-phosphor-icons.txt` | MIT | ✅ |
| Piezas staunty (las de la v2) | sadsnake1 | CC BY-NC-SA 4.0, **no comercial** | ❌. Se podría usar solo con un permiso comercial escrito del autor |
| Piezas cburnett y merida | Colin M.L. Burnett / Armando H. Marroquín | GPLv2+ | ❌ |
| `chessground`, `chessops` (tablero y reglas de la v2) | lichess | GPL-3.0-or-later | ❌ |
| Stockfish | equipo de Stockfish | GPL-3.0 | ❌ |

Los SVG que se agregan se revisan antes de copiarlos: sin `<script>`, atributos de evento, `foreignObject` ni
referencias externas, porque se sirven desde el mismo origen que la app.

## Pruebas

- `apps/web/src/board.spec.tsx`: damero correcto con blancas y con negras abajo; cada letra apunta a su dibujo; una letra
  inválida no arma URL; pieza decorativa y axe sin violaciones; coronación con el dibujo de cada pieza.
- `e2e/visual.spec.ts`: capturas de referencia de la portada con el tablero.
  - Límite conocido: la comparación tolera cambios de color de luminosidad parecida (umbral 0,2 por píxel). El cambio
    de paleta del 17-12 no la hizo fallar; las referencias se regeneraron a propósito.
