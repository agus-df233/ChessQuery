# Historias de usuario de ChessQuery — MVP fundacional

**Estado:** validado con el fundador (2026-12-13); avance del mismo día marcado en E10. Alimenta la etapa de historias de AI-DLC (`/aidlc mvp`, ADR-0004).

**Para qué sirve.** Dejar claro qué ya funciona y está probado, y qué falta para un **MVP con el que fundar ChessQuery**:
una plataforma que un club, un colegio o un jugador pueda **probar sin compromiso** para validar la idea.

**Cómo leerlo.**

- Formato: *Como [persona] quiero [acción] para [beneficio]*, con criterios de aceptación cuando la historia falta.
- Estado: ✅ hecha y verificada · 🟡 parcial (backend listo sin pantalla, o falta una parte) · ⬜ falta.
- Evidencia: prueba E2E en `apps/web/e2e/`, vista del índice del prototipo (`docs/prototipo/indice-vistas.pdf`, «v5.6»)
  o recorrido de `docs/verificacion/flujos-e2e.md`.
- Prioridad MoSCoW para el MVP fundacional: **M** imprescindible · **S** debería · **C** podría · **W** no por ahora.

## Decisiones de alcance

- **Primero clubes.** El MVP se prueba con clubes de ajedrez (torneos, roster, monitor).
- **Presentable para colegios y liceos** que quieran incorporar ajedrez como **taller extraprogramático**: la sala de
  juego, la pizarra y el proyector (E7) se muestran en la demo y tienen su guía, aunque el piloto parte con clubes.
- **Sin cobro en el MVP.** La plataforma se prueba gratis; el interés por el Plan Club se registra, no se cobra.
- **La organizadora es la árbitra.** No hay una persona «árbitro» aparte: carga resultados, revisa planillas y cierra
  el torneo.

## Personas

| Persona | Quién es | Qué necesita |
|---|---|---|
| **Organizadora de club** | Dirige un club o arma torneos los fines de semana; también arbitra | Inscribir, emparejar, arbitrar y publicar sin Excel ni WhatsApp |
| **Profe de colegio o liceo** | Hace el taller extraprogramático de ajedrez | Una clase dinámica: tableros, pizarra y proyector |
| **Encargado de talleres** | Coordina los extraprogramáticos del colegio o liceo | Ver que la plataforma sirve, es segura para menores y no cuesta |
| **Jugador nuevo** | Recién empieza o vuelve a jugar | Jugar, ver su progreso y encontrar torneos |
| **Jugador federado** | Tiene ELO FIDE o de la Federación | Un perfil que reúna todos sus ratings |
| **Apoderado** | Acompaña a su hijo en un torneo | Saber mesa, rival y resultado sin tener cuenta |

## Resumen

| Épica | ✅ | 🟡 | ⬜ |
|---|---:|---:|---:|
| E1 · Entrar y empezar | 5 | 0 | 1 |
| E2 · Perfil y comunidad | 5 | 1 | 0 |
| E3 · Partidas en línea y planillas | 7 | 1 | 1 |
| E4 · Club y roster | 4 | 0 | 1 |
| E5 · Torneo: organizadora | 8 | 1 | 1 |
| E6 · Torneo: jugador y público | 5 | 0 | 0 |
| E7 · Taller en colegios y liceos | 6 | 0 | 0 |
| E8 · Avisos, cuenta y privacidad | 0 | 1 | 3 |
| E9 · Estados del sistema | 5 | 0 | 1 |
| E10 · Fundación: marca, prueba y validación | 2 | 4 | 4 |
| **Total** | **47** | **8** | **12** |

---

## E1 · Entrar y empezar

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-01 | Como visitante quiero una portada que explique ChessQuery y me deje entrar como jugador u organizador, para saber por dónde empezar | ✅ | M | v1.1, `vistas.spec.ts` |
| HU-02 | Como jugador quiero entrar con mi cuenta de Google, sin crear otra contraseña, para no perder tiempo | ✅ | M | v1.2, Cognito (ADR-0002), `make dev-idp` |
| HU-03 | Como alumno en un taller quiero entrar solo con nombre y apellido desde mi celular por la Wi-Fi, para jugar en un minuto | ✅ | S | v1.3, `make dev-lan`, taller 13-11 |
| HU-04 | Como jugador nuevo quiero un asistente de bienvenida (ritmo favorito, cuentas, región) que pueda omitir, para que la app se adapte a mí | ✅ | M | v1.5, `jugador.spec.ts` |
| HU-05 | Como jugador quiero que mi sesión se renueve sola o me avise antes de vencer, para no perder lo que estaba haciendo | ✅ | M | v9.5, `sesion.spec.ts` |
| HU-06 | Como jugador quiero un inicio que me muestre **lo que sigue** (mi próxima partida, mi mesa, un desafío pendiente) y un botón **Jugar**, para saber qué hacer al abrir la app | ⬜ | M | v1.6 (dirección B) |

**HU-06 · criterios:** el muro ordena por urgencia (partida en curso → mesa asignada → desafío recibido → torneo próximo);
sin nada pendiente, propone jugar o buscar un torneo; en el celular el botón Jugar queda al alcance del pulgar.

## E2 · Perfil y comunidad

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-07 | Como jugador federado quiero vincular mi ficha de la Federación y ver mi ELO nacional, para no cargarlo a mano | ✅ | M | v1.7, `jugador.spec.ts` (ETL por evento) |
| HU-08 | Como jugador quiero vincular Lichess y Chess.com y ver sus ratings en mi perfil, para tener todo en un lugar | ✅ | S | v2.1, `jugador.spec.ts` (Lambda `external-ratings`) |
| HU-09 | Como jugador quiero buscar a otros jugadores y ver su perfil, para conocer a mis rivales | ✅ | M | v2.2, v2.3 |
| HU-10 | Como jugador quiero agregar amigos, para desafiarlos rápido | ✅ | C | v2.4 |
| HU-11 | Como visitante quiero ver el ranking de Chile sin cuenta, para comparar jugadores | ✅ | S | v2.6, `/ranking` |
| HU-12 | Como visitante quiero ver el perfil público de un jugador (con menores abreviados por la Ley 21.719), para compartirlo | 🟡 | S | v2.7: backend listo, falta la pantalla `/jugadores/:id` |

## E3 · Partidas en línea y planillas

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-13 | Como jugador quiero desafiar a otro con un ritmo (bala, relámpago, rápido, clásico) y color, para jugar a mi medida | ✅ | M | v3.2, `jugador.spec.ts` |
| HU-14 | Como jugador quiero ver y aceptar los desafíos que recibo, y que quien desafió se entere solo | ✅ | M | v3.1, v3.3 |
| HU-15 | Como jugador quiero jugar en vivo con reloj, coronación y fin por mate, tiempo o abandono | ✅ | M | v3.4, `jugador.spec.ts` (WebSocket) |
| HU-16 | Como jugador quiero que la partida siga aunque falle el WebSocket, para no perderla | ✅ | M | `respaldo.spec.ts` (long polling) |
| HU-17 | Como jugador quiero un ELO ChessQuery por ritmo que cambie al terminar, para ver mi progreso | ✅ | M | `jugador.spec.ts` (`elo.updated`) |
| HU-18 | Como jugador quiero reproducir mis partidas jugada a jugada y descargar el PGN | ✅ | S | v3.5, visor PGN |
| HU-19 | Como jugador quiero publicar un desafío abierto con enlace y QR, para jugar con alguien que no es mi amigo | ✅ | S | v3.6, v3.7, `desafio-abierto.spec.ts` |
| HU-20 | Como jugador quiero ver claramente que la partida se está reconectando y retomarla sola | ⬜ | S | v3.8 |
| HU-66 | Como jugador, profe u organizadora quiero **escanear con la cámara del celular una planilla** de una partida jugada en papel y obtener su **PGN**, para guardarla, analizarla o compartirla sin transcribirla a mano | 🟡 | M | OCR con Claude ya funciona dentro de un torneo (HU-32, ADR-0003); falta el flujo suelto |

**HU-66 · criterios:**
- se abre desde el celular y usa la cámara trasera (o una foto de la galería); también acepta pegar una imagen en el
  computador;
- lee la notación española (R, D, T, A, C) y la manuscrita, con los nombres, el resultado y las jugadas;
- valida cada jugada contra las reglas: las dudosas se marcan y la persona elige entre las jugadas legales;
- entrega el PGN para **copiar, descargar o compartir**, y permite guardarlo en «Mis partidas» como partida anotada
  (no cuenta para el ELO);
- la foto **no se guarda** (igual que en ADR-0003) y la planilla no se envía a terceros fuera del modelo de visión;
- tiene un límite de escaneos por cuenta al día para acotar el gasto de la API, con un mensaje claro al llegar al tope;
- reutiliza `ScoresheetReader` y `ScoresheetValidator` del servicio tournament; se deja la decisión de dónde vive el
  flujo suelto (tournament o game) en una enmienda del ADR-0003.

## E4 · Club y roster

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-21 | Como organizadora quiero crear mi club en un paso, para empezar a usar la plataforma | ✅ | M | v4.1, `organizador.spec.ts` |
| HU-22 | Como organizadora quiero cargar a mis jugadores por CSV con vista previa y errores por fila | ✅ | M | v4.3, `organizador.spec.ts` |
| HU-23 | Como organizadora quiero invitar a un jugador del roster a reclamar su perfil (enlace + QR, un solo uso) | ✅ | S | v4.4, `roster-invitacion.spec.ts` |
| HU-24 | Como jugador invitado quiero reclamar mi perfil y que mis torneos pasen a mi cuenta | ✅ | S | v4.5, `roster-invitacion.spec.ts` |
| HU-25 | Como organizadora quiero ver el plan de mi club (gratis o Plan Club) y qué incluye, para decidir si pago | ⬜ | S | v4.6, plan de negocios (Plan Club $14.990) |

**HU-25 · criterios:** muestra el plan actual, sus límites (torneos al mes, jugadores) y el uso; **en el MVP no cobra**: el
botón «Quiero el Plan Club» registra el interés (sirve para validar la disposición a pagar, ver E10).

## E5 · Torneo: organizadora

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-26 | Como organizadora quiero crear un torneo suizo o round robin con cupo, aprobación y acreditación | ✅ | M | v5.1, `torneo-completo.spec.ts` |
| HU-27 | Como organizadora quiero inscribir a mi roster en bloque y aprobar a quienes se inscriben solos, con lista de espera | ✅ | M | v5.2, `torneo-completo.spec.ts` |
| HU-28 | Como organizadora quiero imprimir credenciales con QR y acreditar por código o a mano el día del torneo | ✅ | M | v5.4, v5.5 |
| HU-29 | Como organizadora quiero generar rondas solo con los presentes, con bye y retiros | ✅ | M | v5.6, `torneo-completo.spec.ts` |
| HU-30 | Como organizadora quiero cargar resultados por mesa y que el público los vea al instante | ✅ | M | v5.6, `sala-apoderado.spec.ts` |
| HU-31 | Como organizadora quiero un **modo mesa**: una mesa a la vez y el resultado en dos toques desde el celular | ⬜ | M | v5.6 (dirección B) |
| HU-32 | Como organizadora quiero fotografiar o pegar la planilla de una mesa, revisar las jugadas dudosas y publicar la partida | ✅ | S | v5.7–v5.9, `planilla.spec.ts`, ADR-0003 |
| HU-33 | Como organizadora quiero cerrar el torneo, enviar los ratings y exportar el TRF para la Federación | ✅ | M | `organizador.spec.ts` |
| HU-34 | Como organizadora quiero editar un torneo ya creado (fecha, lugar, cupo, rondas) | 🟡 | M | v5.3: backend listo, falta la pantalla |
| HU-35 | Como organizadora quiero una pantalla de monitor (TV o proyector) con emparejamientos, tabla y QR para seguir el torneo | ✅ | M | v6.5, `sala-apoderado.spec.ts` |

**HU-31 · criterios:** lista de mesas pendientes con la próxima destacada; botones grandes 1-0, ½-½, 0-1; deshacer el
último resultado; funciona en 390 px con una mano; la pantalla y el público se actualizan igual que hoy.

## E6 · Torneo: jugador y público

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-36 | Como jugador quiero ver mis torneos, inscribirme y ver mi QR de acreditación | ✅ | M | v6.1, v6.2 |
| HU-37 | Como jugador quiero ver mi mesa, color y rival de la ronda en curso | ✅ | M | v6.2 |
| HU-38 | Como visitante quiero ver los torneos (del club y el calendario de la Federación) sin cuenta | ✅ | M | v6.3, `organizador.spec.ts` |
| HU-39 | Como apoderado quiero seguir a mi hijo en el torneo desde el celular sin cuenta, y que se actualice solo | ✅ | M | v6.4, `sala-apoderado.spec.ts` |
| HU-40 | Como visitante quiero reproducir una partida anotada del torneo | ✅ | S | v6.6, `planilla.spec.ts` |

## E7 · Taller en colegios y liceos

Pensada para el **taller extraprogramático**: la profe arma la clase y los alumnos entran desde el celular o el
computador de la sala, sin costo para el establecimiento.


| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-41 | Como profe quiero crear una sala con N tableros (1 a 16) y un código de 6 caracteres | ✅ | M | v7.1, `sala.spec.ts` |
| HU-42 | Como profe quiero asignar tableros y que los que sobran queden como espectadores | ✅ | M | v7.2, `sala.spec.ts` |
| HU-43 | Como alumno quiero entrar a la sala con el código y esperar en la antesala mi tablero | ✅ | M | v7.6, v7.7 |
| HU-44 | Como profe quiero proyectar los tableros de la sala (hasta 4 por pantalla) | ✅ | M | v7.4 |
| HU-45 | Como profe quiero una pizarra para armar ejercicios y analizar, que la sala y el proyector ven en vivo | ✅ | S | v7.3, v7.5, `sala-pizarra.spec.ts` |
| HU-46 | Como profe quiero que las partidas de la sala no cuenten para el ELO | ✅ | M | `sala.spec.ts` (rated=false) |

## E8 · Avisos, cuenta y privacidad

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-47 | Como jugador quiero avisos en vivo (desafío recibido, mesa asignada, resultado cargado) sin recargar | ⬜ | S | v8.1; necesita consumidor `notifications` + evento en `docs/events.md` |
| HU-48 | Como jugador quiero un centro de avisos con lo que me perdí | ⬜ | C | v8.2 |
| HU-49 | Como jugador quiero elegir qué avisos recibo y ajustar mi cuenta (tema claro/oscuro, idioma) | ⬜ | C | v8.3, v8.4 |
| HU-50 | Como jugador quiero descargar mis datos y pedir que se borren o se oculten (Ley 21.719) | 🟡 | M | v8.5: backend con `data_suppression`, falta la pantalla |

## E9 · Estados del sistema

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-51 | Como usuario quiero que cada vista se use con teclado, lector de pantalla, alto contraste y movimiento reducido | ✅ | M | `teclado.spec.ts`, `preferencias.spec.ts`, axe |
| HU-52 | Como usuario quiero que las tablas se lean como tarjetas en el celular, sin scroll horizontal | ✅ | M | `galeria.spec.ts`, `vistas.spec.ts` |
| HU-53 | Como usuario quiero una página clara si el enlace no existe (404) | ✅ | M | v9.1, `NotFound.tsx`, `resilience.spec.tsx`, `fallos.spec.ts` |
| HU-54 | Como usuario quiero un mensaje claro y un «reintentar» si el servidor falla | ✅ | M | v9.2, `QueryState.tsx`, `ErrorBoundary.tsx`, `resilience.spec.tsx`, `fallos.spec.ts` |
| HU-55 | Como usuario quiero saber que estoy sin conexión y que la app se recupere sola | ✅ | S | v9.3, `OfflineNotice.tsx`, `resilience.spec.tsx`, `fallos.spec.ts` |
| HU-56 | Como jugador que entra a `/club` sin club quiero que me ofrezca crearlo en vez de un error | ⬜ | S | v9.4 |

## E10 · Fundación: marca, prueba y validación

Historias nuevas: no están en el prototipo porque responden al objetivo de **fundar ChessQuery y validar la idea**.

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-57 | Como visitante quiero ver una marca ChessQuery reconocible y coherente (logo, colores, tono) en la app, el monitor y el material impreso | 🟡 | M | tema «Club» en toda la app, logo y manual en `docs/marca/`; falta el material impreso real |
| HU-58 | Como organizadora curiosa quiero **probar sin compromiso** como jugador o como organizadora con datos de ejemplo, sin registrarme | 🟡 | M | portada con «Probar como organizadora / jugador» (local y red local, `landing.spec.tsx`); falta un entorno de demo en la nube |
| HU-59 | Como organizadora quiero dejar mi interés (club y correo, con consentimiento) para que me contacten o me avisen del lanzamiento | ✅ | M | portada + `POST /api/public/interest` (V6, límite de envíos), `make interesados`, `make interesado-borrar` |
| HU-60 | Como fundador quiero medir el uso de la prueba (vistas clave, torneos creados, partidas jugadas) sin datos personales, para decidir con evidencia | ⬜ | S | métricas agregadas |
| HU-61 | Como fundador quiero la app publicada en una URL estable con login real, para que los pilotos la usen sin el notebook | 🟡 | M | Learner Lab desplegado sin web pública; ADR-0002 |
| HU-62 | Como fundador quiero un pitch con demo (jugador y organizadora) para presentar ChessQuery a clubes, colegios e inversionistas | ✅ | M | `docs/demo/deck/chessquery-deck.html` (12 slides, versión corta `?corto`, capturas reales y modo proyector) |
| HU-63 | Como club piloto quiero una guía corta para usar ChessQuery en mi próximo torneo o clase | ⬜ | S | `docs/demo/prueba-en-vivo.md` como base |
| HU-64 | Como fundador quiero términos de uso y política de privacidad visibles, para operar con clubes y colegios con menores | ⬜ | M | Ley 21.719 |
| HU-65 | Como fundador quiero que el piloto se pueda reiniciar con datos limpios entre una prueba y otra | ⬜ | S | extender `make demo-seed` |
| HU-67 | Como encargado de talleres de un colegio o liceo quiero ver una presentación y una guía del **taller extraprogramático con ChessQuery** (clase tipo, sala, pizarra, proyector, cuidado de menores), para decidir incorporarlo sin costo | 🟡 | S | slide «El taller que engancha» del deck (HU-62); falta la guía para colegios |

**HU-58 · criterios:** botón «Probar como jugador / como organizadora» en la portada; entra a una cuenta de ejemplo con
club, torneo en juego, sala y partidas; un aviso fijo indica que son datos de prueba; solo existe con el IdP simulado
o en un entorno de demo aislado, nunca mezcla datos con cuentas reales.

**HU-59 · criterios:** pide solo nombre del club, comuna y correo; casilla de consentimiento explícita; el correo no se
comparte con terceros; el fundador ve la lista y la exporta.

## E11 · Tablero de análisis

Pedido del 22-12-2026: probar jugadas sin crear un desafío, en el taller y en el uso diario. HU-68 a HU-86 siguen reservadas.

| ID | Historia | Estado | Prioridad | Evidencia |
|---|---|---|---|---|
| HU-87 | Como visitante quiero mover piezas y probar variantes sin crear una cuenta ni un desafío | ✅ | M | `/analisis`, `analisis.spec.ts` (escritorio, iPhone y Pixel), `analisis.a11y.spec.tsx` |
| HU-88 | Como jugador quiero analizar una partida terminada con un toque, y abrir o descargar un PGN con variantes | ✅ | M | `GamePage`, `PublicGamePage`, `lib/pgnTree.ts`, `analisis.spec.ts` |
| HU-89 | Como profe quiero proyectar un análisis, compartirlo con un QR y enviarlo a la pizarra de mi sala | ✅ | M | `/analisis?modo=proyector`, `ShareDialog`, `SendToRoom`, `analisis.spec.ts` |
| HU-90 | Como jugador quiero guardar mis análisis, compartirlos y dejar de compartirlos cuando quiera | ✅ | S | `/api/games/analyses` (V6), `AnalysisIntegrationTest`, `analisis.spec.ts` |

**Criterios comunes:** jugar distinto crea una variante y nunca borra la línea que estaba; una partida en curso no se
puede analizar; el enlace no muestra nombres; borrar la cuenta borra los análisis guardados. **Fuera por ahora:** motor de
evaluación (requiere un ADR y una licencia permisiva, ver `docs/arquitectura/tablero-y-motor.md`).

---

## Corte del MVP fundacional

Imprescindibles que faltan (**M** con ⬜ o 🟡): HU-06 inicio «lo que sigue», HU-31 modo mesa, HU-34 editar torneo,
HU-50 mis datos y privacidad, HU-53/54 estados de error, HU-57 marca, HU-58 probar sin compromiso, HU-59 interés,
HU-61 app publicada, HU-62 pitch, HU-64 términos y privacidad, **HU-66 escanear una planilla y obtener el PGN**.

Debería, para mostrar a colegios y liceos: HU-63 guía para clubes piloto y HU-67 guía y presentación del taller
extraprogramático.

Fuera del MVP (**W** por ahora): **cualquier cobro** (Plan Club, inscripciones pagadas, Flow o Mercado Pago), app nativa,
ligas entre clubes, rol de árbitro separado de la organizadora y transmisión de partidas presenciales con tableros
electrónicos.
