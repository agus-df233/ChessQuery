# Carga del taller presencial (17-12-2026)

Pregunta: ¿aguanta el notebook del taller a todo el curso jugando 1v1 a la vez, con jugadas que se sienten al
instante? Criterio de aceptación: jugar 1v1 fluido en tiempo real en todas las modalidades y correr la sala de juego en
vivo con usuarios en el lugar.

## Cómo se mide

- `make carga-taller PARTIDAS=n` (`scripts/carga_taller.py`) con `make dev` corriendo, en un MacBook (Apple Silicon)
  con todo el stack local: Postgres, LocalStack, IdP simulado, users, tournament, game y la web.
- Cada partida tiene dos jugadores nuevos que **entran por primera vez a la vez** (como un curso al que el docente le
  dice «entren todos») y juegan 12 jugadas (Italiana, 3+2). Para cada jugada, el rival ya espera el cambio por long
  polling (`afterVersion`, el mismo aviso que dispara el WebSocket) y se mide desde que sale la jugada hasta que el
  rival la recibe.
- Objetivo: **p95 < 300 ms** (plan de pruebas, sección 5).

## Resultados

| Partidas a la vez | Personas | Jugadas | p50 | p95 | Máximo | Objetivo |
|---|---|---|---|---|---|---|
| 12 | 24 | 144 | 27 ms | 57 ms | 74 ms | ✅ |
| 15 | 30 | 180 | 20 ms | 65 ms | 111 ms | ✅ |
| 30 | 60 | 360 | 42 ms | 90 ms | 178 ms | ✅ (margen ×2) |

En el navegador (`e2e/modalidades.spec.ts`, Playwright con dos navegadores), las 12 jugadas de cada uno de los 7
ritmos (1+0, 3+2, 5+0, 10+0, 10+5, 15+10 y 30+0) se dibujan al instante en el propio tablero (jugada optimista) y le
llegan al rival por WebSocket en menos de 1 s; en bala 1+0 la partida termina sola por tiempo en ambas pantallas.

## Lo que encontró la prueba (corregido)

**Un curso entrando a la vez tumbaba el primer ingreso.** Con 12 partidas, los primeros `GET /api/users/me`
respondían 500 a los 30 s: `HikariPool-1 - Connection is not available (total=10, active=10, waiting=1)`.

- Causa: `IdentityService.resolve` abría una transacción (1.ª conexión) y el insert del jugador nuevo
  (`PlayerProvisioner`, `REQUIRES_NEW`) pedía una 2.ª. Con 10 o más primeros ingresos simultáneos (el pool tiene 10),
  cada request retenía una conexión esperando otra que nunca se liberaba (*pool deadlock*). Además, el evento a SNS
  se publicaba con la conexión tomada.
- Corrección: `resolve` ya no abre una transacción envolvente; cada paso usa una transacción corta del repositorio y
  nunca se retienen dos conexiones a la vez. La carrera del mismo usuario (varios requests al entrar) sigue resuelta:
  el que pierde relee la fila del ganador.
- Regresión: `FirstLoginRaceIntegrationTest.unTallerCompletoEntraPorPrimeraVezAlMismoTiempo` (30 ingresos con un pool
  de 4 conexiones). Se vio fallar antes de la corrección y pasa después.

## Límites

- Medido en el mismo equipo que sirve el stack (sin la red Wi-Fi del lugar). La red del taller suma su propia
  latencia: un Wi-Fi sano agrega del orden de 5 a 30 ms. Si el Wi-Fi aísla a los dispositivos, usar el hotspot o un
  router propio (ver `docs/demo/prueba-en-vivo.md`).
- La web se sirve con el servidor de desarrollo de Vite. Con muchos celulares, la primera carga es más lenta que con el
  build de producción; las jugadas no se ven afectadas.
