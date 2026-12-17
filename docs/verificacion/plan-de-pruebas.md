# Plan de pruebas de ChessQuery v3

Vigente al 08-10-2026. Qué se prueba, con qué herramienta, dónde está y cómo se corre. Los recorridos de punta a
punta paso a paso están en `flujos-e2e.md`; las decisiones de herramientas, en `docs/adr/0002-despliegue-aws.md`.

**Regla general.** Todo corre en local o en el CI, con datos **sintéticos**. Las pruebas ofensivas se hacen **solo
contra el stack local**; contra la nube, como mucho una revisión pasiva. Ninguna prueba toca la Federación, la FIDE,
Lichess ni Chess.com reales: se usan dobles con el mismo contrato.

```bash
make test         # Java (JaCoCo ≥ 90 % por módulo) + ETL (pytest ≥ 90 %) + web (vitest + axe + presupuesto del bundle)
make e2e          # Playwright: recorridos, seguridad, galería, visual, teclado; escritorio + iPhone + Pixel
make complexity   # CCN ≤ 10 por función (lizard)
make tf-check     # terraform fmt + validate
```

## 1. Caja blanca (el código por dentro)

| Qué | Dónde | Cómo |
|---|---|---|
| Dominio con ramas y casos límite: pareo suizo y round robin, desempates, ELO por ritmo y categoría del ritmo (cortes 180/480/1500 s), reloj, inscripción con cupo y lista de espera, escape del TRF | `services/*/src/test`, `libs/common/src/test` | JUnit 5 + AssertJ |
| Reloj por modalidad: los 7 ritmos de la web (1+0 a 30+0) | `GameFlowIntegrationTest.cadaModalidadDescuentaSumaElIncrementoYCaePorTiempo` (reloj simulado `MutableClock`) | categoría correcta; cada jugada descuenta lo que tardó y suma el incremento; fuera de turno 409 sin tocar el reloj; a 1 ms sigue en juego y al llegar a cero el barrido la cierra por tiempo |
| Jugada optimista en la web | `apps/web/src/optimistic.spec.ts`, `lib/versioned.spec.ts` | la jugada se dibuja con el turno y el reloj correctos; una ilegal no viaja; una respuesta sin cambios no la deshace y la del servidor la reemplaza |
| Persistencia y flujos reales con PostgreSQL | `*IntegrationTest` (Testcontainers, Postgres 16) | carrera del primer ingreso, roster masivo, inscripción, sala en vivo por versión, salas de juego |
| Reglas puras de la web (CSV del roster, ritmos, seguimiento, bienvenida) | `apps/web/src/lib/*.spec.ts`, `welcome.a11y.spec.tsx` | Vitest |
| ETL: parsers, contrato, privacidad (hash igual al de Java), clientes HTTP con ritmo, reintentos y corte | `etl/tests` | pytest con transporte simulado |
| **Cobertura** | JaCoCo y pytest-cov | gate del CI: ≥ 90 % por módulo |
| **Complejidad** | `make complexity` | CCN ≤ 10 y ≤ 100 líneas por función |

## 2. Caja negra funcional (sin mirar el código)

**E2E por historia** (Playwright, `apps/web/e2e/`), con particiones de equivalencia y valores límite:

| Historia | Archivo | Casos límite incluidos |
|---|---|---|
| 1 · Nuevo jugador | `jugador.spec.ts`, `desafio-abierto.spec.ts`, `respaldo.spec.ts` | bienvenida completa; Lichess/Chess.com por Lambda; desafío con el ritmo favorito; sin WebSocket sigue por long polling; enlace abierto sin sesión |
| 2 · Organizador | `organizador.spec.ts`, `torneo-completo.spec.ts`, `roster-invitacion.spec.ts` | CSV con filas inválidas y duplicadas; cupo lleno y lista de espera; aprobación; acreditación repetida; no presentados; retiro a mitad de torneo; invitación usada una vez |
| 1v1 en cada modalidad | `modalidades.spec.ts` | 7 ritmos en dos navegadores: cada una de 12 jugadas se dibuja al instante y le llega al rival en < 1 s; corre un solo reloj; en bala 1+0 la partida termina sola por tiempo en ambas pantallas |
| 3 · Sala en vivo | `sala-apoderado.spec.ts` | dos dispositivos (monitor y celular); se actualiza sin recargar |
| 4 · Clase | `sala.spec.ts` | cupo de la sala; espectadores; cambiar la cantidad de tableros con partidas en curso |
| Todas las vistas | `vistas.spec.ts`, `galeria.spec.ts` | axe WCAG 2 A/AA y sin scroll horizontal en 375 px; la galería (31 vistas en 375, 768 y 1280 px) falla con controles cortados, objetivos táctiles < 24 px o títulos pegados al borde |

**Calidad del front** (acompaña el trabajo de diseño; ninguna es una herramienta nueva):

| Qué | Archivo | Qué hace fallar |
|---|---|---|
| Regresión visual | `visual.spec.ts` + `visual.spec.ts-snapshots/` | una captura distinta (> 1 % de píxeles) de la portada, el torneo público (375 y 1280 px) y el monitor (1920 px), con datos fijos y reloj congelado. Un cambio intencional se acepta con `--update-snapshots` y el diff va en el PR |
| Celulares emulados | proyectos `iphone` (WebKit) y `pixel` en `playwright.config.ts` | los recorridos de jugador, desafío abierto, sala en vivo y torneo completo, también en Safari de iPhone y Chrome de Android |
| Solo teclado | `teclado.spec.ts` | «Saltar al contenido», foco atrapado y devuelto en un diálogo, desafío y carga de un resultado sin mouse |
| Preferencias del sistema | `preferencias.spec.ts` | una animación de más de 10 ms con «reducir movimiento» (diálogo que entra y sale, cambio de pantalla, error de un campo); axe con colores forzados (alto contraste de Windows) |
| Formularios y movimiento | `apps/web/src/motion.spec.tsx`, `organizador.spec.ts` | error que no aparece junto al campo, sin `aria-invalid`/`aria-describedby` o sin foco en el primer campo inválido; globo nativo visible; botón que cambia de ancho al cargar; diálogo o aviso que no sale, que sigue anunciado mientras sale o que no se quita |
| Gráficos | `apps/web/src/charts.a11y.spec.tsx` | 0, 1 y muchos puntos sin `NaN`, resumen en texto y axe; pauta para el kit de gráficos |
| Presupuesto del bundle | `apps/web/scripts/bundle-budget.mjs` (`npm run budget -w web`, en el CI y en `make test`) | JS + CSS inicial sobre 161 KB gzip (base del 10-10-2026: 146 KB + 10 %) |

**Hallazgos al correr estas pruebas en serie (10-10-2026, corregidos, cada uno con su prueba de regresión):**

- **El rival podía no recibir el mate por WebSocket** (`jugador.spec.ts`, ~1 de cada 4 corridas). Al terminar la
  partida, el ganador cierra su socket y su conexión se borra. Si eso coincidía con el envío del estado final,
  `deleteById` lanzaba `StaleObjectStateException` y cortaba el envío a las demás conexiones. Ahora se usa
  `WsConnectionRepository.deleteIfPresent`, un delete que no falla si la fila ya no está
  (`LiveApiGatewayIntegrationTest.unaConexionBorradaEnParaleloNoDejaSinMensajeAlRival`).
- **El organizador podía no ver un resultado recién cargado durante 25 s** (`organizador.spec.ts`). El long poll del
  torneo leía dos veces en la misma sesión de Hibernate. Si el resultado se guardaba entre ambas, la segunda lectura
  devolvía la versión nueva con las mesas viejas de la caché. Ahora se vacía la sesión antes de releer
  (`LiveTournamentIntegrationTest.unResultadoQueLlegaMientrasSeRegistraLaEsperaSaleEnLaRespuesta`).
- **Una respuesta atrasada podía pisar un estado más nuevo** en la caché de la web: la de la jugada propia contra la
  jugada del rival ya recibida por el socket. Ahora toda escritura de un estado con versión pasa por `newest`
  (`lib/versioned.ts`, con prueba).

**Contrato de la API:**

- códigos HTTP y formato de error `{status, error, message, timestamp}` en las pruebas de integración;
- 404 y 405 en `seguridad.spec.ts`.

**Frontend:**

- Vitest + Testing Library + **axe** en cada página. El asistente de bienvenida se revisa en cada paso.
- Valores límite de los usernames (2 y 30 caracteres permitidos; 1 y 31, no) y del id federativo (hasta 10 dígitos).

**Contrato de la API (OpenAPI):** `OpenApiContractTest`, una prueba por servicio. Verifica tres cosas:

- toda operación de `/api/**` pide Bearer, salvo `/api/public/**`;
- toda operación documenta los errores comunes;
- `/internal/**` no se publica.

Además compara el contrato con la instantánea versionada en `docs/api/`, así que un cambio de API no intencional
hace fallar el CI. Las validaciones se prueban a mano en Swagger (`make dev` + `make token`).

## 3. Seguridad ofensiva (pentesting web, solo contra el stack local)

**Suite `apps/web/e2e/seguridad.spec.ts`:** corre en cada `make e2e`. Detalle en `flujos-e2e.md`.

| Ataque | Resultado esperado |
|---|---|
| JWT: sin token, `alg:none`, sujeto cambiado, firma alterada, audiencia o emisor ajenos | 401 |
| IDOR y escalamiento (torneo, ronda, cierre, inscritos y TRF ajenos; tableros de otra sala; roster ajeno; jugar por otro) | 403/404 sin filtrar datos |
| Adivinar tokens de invitación, desafío abierto y acreditación | 404 uniforme; tokens de 128 bits |
| Datos personales en respuestas públicas (Ley 21.719) | sin RUT, `rutHash`, correo, fecha de nacimiento ni género; menores abreviados |
| XSS almacenado en el nombre de un torneo | se muestra como texto (React escapa) |
| Inyección de fórmulas y de líneas en el TRF | `'` delante de `= + - @`; saltos de línea a espacio |
| WebSocket sin token o hacia una sala ajena | cierre 1008 / `NOT_IN_ROOM` |
| Cabeceras de seguridad | `nosniff`, `X-Frame-Options: DENY` |

**Hallazgos de esta suite (corregidos):**

- **El TRF no neutralizaba nombres.** Un nombre que empezaba con `=` se ejecutaba al abrirlo en una planilla, y un
  salto de línea podía inyectar un jugador falso. Se corrigió con `TrfExporter.cell`, con prueba unitaria y E2E.
- **Un método HTTP no soportado respondía 500** y llenaba el log de errores, por ejemplo un GET donde solo existe PUT.
  Ahora responde 405, y también se agregaron 415 y 400 por parámetro faltante. Está en
  `libs/common/GlobalExceptionHandler`, con prueba.

**Se verifica solo en la nube:**

- el throttling de API Gateway;
- la CSP y HSTS de la entrada.

Allí se revisa con pedidos manuales y en modo pasivo, nunca con un escaneo activo contra el lab.

**Pendiente (requiere una enmienda del ADR-0002 antes de entrar al CI):**

- **OWASP ZAP:** baseline pasivo en el CI y escaneo activo local con la sesión del IdP simulado.
- **Mutación con PIT** sobre `pairing/`, `standings/`, `rating/` y `rules/`: medir si las pruebas detectan errores
  reales. Sería informativo, no un gate.

## 4. Integración e interacción con otros sistemas

| Interacción | Cómo se prueba |
|---|---|
| Servicios ↔ PostgreSQL | Testcontainers (Postgres 16) en las pruebas de integración de cada servicio |
| Eventos game/tournament → SNS → SQS → users | LocalStack 4.14 (`UsersEventsIntegrationTest`) y E2E (el ELO se actualiza tras la partida) |
| users → SNS → Lambda → SNS → users | E2E: ficha federativa (`federation.lookup.requested`) y Lichess/Chess.com (`external.ratings.sync.requested`) por el receptor SNS local, que llama al mismo handler que la nube |
| Federación, FIDE, Lichess y Chess.com | dobles locales y transporte simulado en pytest: timeout, 429, 5xx, cuenta inexistente, cambio de esquema; ritmo máximo, reintentos con espera y circuit breaker |
| Entra External ID | IdP simulado en local y en el CI; en la nube, prueba manual con dos cuentas Google reales (login, token vencido, cierre de sesión) cuando esté el tenant |
| Contrato de eventos | `docs/events.md` es la fuente; productores y consumidores tienen pruebas con el JSON del contrato |

## 5. Tiempos de consulta y rendimiento

| Medición | Objetivo | Cómo | Último resultado |
|---|---|---|---|
| Lecturas públicas (ranking, búsqueda), p95 | < 300 ms | `scripts/bench` (1 CPU, 1 GB, 10.000 jugadores) | 166–181 ms (28-09) |
| Evento `elo.updated` → visible en la API | < 1 s | `scripts/bench` (SNS → SQS en LocalStack) | p50 26 ms, máx. 58 ms |
| Jugada → la ve el rival | < 1 s | E2E `modalidades.spec.ts` (mide cada jugada en los 7 ritmos) | ver sección 6 |
| Jugada → rival con un taller lleno (12 a 30 partidas a la vez, todos entrando por primera vez) | p95 < 300 ms | `make carga-taller` (`scripts/carga_taller.py`, long polling) | p95 57–90 ms (17-12, `carga-taller.md`) |
| Bandera en bala sin que nadie mueva | ≤ 250 ms de atraso | barrido `GameSweeper.flagTimeouts` cada `chessquery.games.flag-sweep-ms` (250 ms) | prueba de integración por modalidad |
| Pantalla del monitor tras un resultado | < 3 s | E2E `sala-apoderado.spec.ts` (long polling por versión) | la tabla cambia sin recargar |
| Ratings de Lichess/Chess.com tras vincular | segundos | E2E `jugador.spec.ts` | dentro de la espera de la prueba |

## 6. Resultados de la última verificación

Ver la tabla al final de `flujos-e2e.md`.
