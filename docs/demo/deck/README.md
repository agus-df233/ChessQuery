# Pitch de fundación de ChessQuery (deck 3D)

Presentación en **un solo archivo HTML** para fundar ChessQuery y validar la idea con clubes y colegios. Se hizo con
la skill `pitch-deck-3d` (transiciones 3D, etapas y recorrido con cursor) y la identidad **Club** del
[manual de marca](../../marca/manual-de-marca.html).

- **Abrir:** `chessquery-deck.html` en el navegador. Funciona sin internet, salvo las fuentes de Google.
- **Navegar:** → avanza (también las etapas internas), ← vuelve, **F** pantalla completa, **P** modo proyector (claro).
- **Versión corta (pitch de 4 minutos):** abrir con `?corto` o `#corto` al final de la dirección. Deja 7 slides: 1, 2, 5, 6, 8,
  10 y 12.

## Qué cuenta cada slide

| # | Slide | Qué muestra |
|---|---|---|
| 1 | El ajedrez de tu club, en un solo lugar | Promesa y tablero 3D |
| 2 | El problema | Carla, organizadora y árbitra (personaje), en 3 etapas: el sábado, la realidad y las cifras del sector |
| 3 | Del WhatsApp al enlace | Chat del grupo del torneo que avanza mensaje a mensaje |
| 4 | El día del torneo en 4 pasos | Inscribe, empareja, resultados (con la planilla a PGN) y publica |
| 5 | Así lo vive la organizadora | Navegador que **se usa solo**: el cursor recorre capturas reales del MVP (torneo, TV de la sala, partida, sala de clase y pizarra) |
| 6 | Así lo vive el jugador | Celular que **se usa solo**: inicio, una partida 1v1 jugada en pantalla (toque, jugada al instante, reloj y respuesta de la rival), ratings y apoderado |
| 7 | El taller que engancha | Colegios y liceos: sala, pizarra en el proyector, sin costo |
| 8 | ¿Por qué no otro sitio de ajedrez? | Diferenciación por categoría (responde la retroalimentación de All In 2026) |
| 9 | No es una idea: ya funciona | Historias hechas, pruebas y lo que ya está probado |
| 10 | Cómo lo vamos a validar | Plan de 8 semanas, metas y criterio de decisión ([validacion.md](../../marca/validacion.md)) |
| 11 | Gratis para probar, sostenible después | Hoy sin cobro; Plan Club como referencia a validar; costos |
| 12 | Cierre | Equipo y pedido: 2–3 clubes y 1 colegio para un piloto gratis |

## Cómo editarlo

1. Edita `deck.fuente.html`. Cada slide empieza con un comentario `SLIDE N` que dice dónde editar (✏️) y cómo se anima
   (🎬). Las capturas van como marcadores entre llaves dobles con el nombre del archivo de `capturas/`.
2. Arma el archivo final: `python3 docs/demo/deck/armar.py` (reemplaza los marcadores por las imágenes en base64).
3. Para regenerar las capturas con la app actual: `make dev`, `make demo-seed` y luego
   `node docs/demo/deck/capturas.cjs` (usa solo cuentas y datos ficticios).
   - **Slide 6 (jugador):** el script juega la partida en pantalla y mide dónde toca. Guarda los pasos, toques y globos
     en `capturas/recorrido-jugador.json`, y `armar.py` los inserta en `PHONE_TOUR`. No se ajusta nada a mano.
   - **Slide 5 (organizadora):** las cajas del cursor (`DEMO_STEPS`) están medidas sobre capturas de 1280 × 720. Si
     cambia mucho una pantalla, hay que medirlas de nuevo (la del tablero se midió el 17-12-2026).

## Fuentes y cifras

- **387 torneos (jul–ago 2026), 102 clubes y 48 % de estudiantes distraídos (PISA 2025):** cifras que el equipo citó en
  la postulación a All In Chile 2026 (Encargo N°1). Ten la fuente exacta a mano al presentar.
- **World Chess:** plataforma oficial de juego en línea de la FIDE
  ([Wikipedia](https://en.wikipedia.org/wiki/World_Chess_Arena)).
- **Odychess:** método y plataforma de enseñanza de ajedrez con IA ([arXiv 2505.06652](https://arxiv.org/abs/2505.06652)).
- **ELOAjedrez.com:** el jurado lo mencionó, pero no encontramos información verificable. El deck no afirma nada sobre
  él; conviene revisarlo a mano antes de presentar.
- **Plan Club $14.990, capital propio e infraestructura de ≈ US$34 al mes:** plan de negocios v2 y plan de arranque
  (oct-2026). Son referencias a validar en el piloto: hoy no se cobra.
- **44 de 67 historias (con este deck), 50 pruebas de punta a punta y cobertura ≥ 90 %:** estado del repositorio al 17-12-2026.
- **«Menos de 0,1 s» con 30 partidas a la vez:** p95 de 90 ms de la jugada al rival en `make carga-taller`
  (17-12-2026, [carga-taller.md](../../verificacion/carga-taller.md)).
