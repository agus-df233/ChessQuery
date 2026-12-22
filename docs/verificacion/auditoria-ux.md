# Auditoría de experiencia: vista por vista (10-10-2026)

**Cómo se hizo.** `apps/web/e2e/galeria.spec.ts` recorre **31 vistas y estados** (público, jugador, organizador y la
bienvenida) en **375, 768 y 1280 px**. Arma por API un escenario con datos reales:

- un club con roster;
- un torneo abierto con aprobación y QR;
- una liga en la ronda 2;
- una sala con tableros asignados;
- dos amigos con una partida en curso, un desafío abierto y una invitación.

En cada vista guarda la captura en `e2e/capturas/galeria/` (no se versiona), corre axe y mide:

- scroll horizontal;
- controles cortados;
- objetivos táctiles de menos de 24 px;
- títulos pegados al borde.

La salida queda en `hallazgos.json`. Las capturas se revisaron a mano, comparándolas con la v2
(`agusnoopy3000/ChessQuery_FS3`, apps `chess-portal` y `organizer-panel`).

**Resultado de la medición automática:**

- 0 violaciones de axe;
- 0 scroll horizontal del documento;
- 0 controles cortados.

Las tablas se desplazan dentro de su propio contenedor. Lo que sigue es lo que la medición no capta o capta como aviso.

Severidad: **A** = rompe la experiencia o la confianza · **B** = se nota y molesta · **C** = pulido.

## Hallazgos globales (afectan a todas las vistas)

| # | Hallazgo | Sev. | Arreglo |
|---|---|---|---|
| G1 | `<main>` del `Shell` sin padding: en escritorio el contenido queda pegado a la barra lateral y el título se corta arriba; en 768 px los títulos y las tarjetas tocan los bordes (25 vistas marcadas). En móvil lo parchaba `.cq-page` con 12 px | A | Padding en `.main` de la ui-lib (`clamp(16px, 3vw, 32px)`) y se quita el parche de `.cq-page` |
| G2 | La portada no muestra los dos caminos (jugador y organizador); solo hay un botón de Google | A | Hero y dos tarjetas de acceso, como la v2 (`Home.tsx`) |
| G3 | El menú del organizador mezcla todas las secciones del jugador; el rol solo aparece como subtítulo | B | Selector «Jugador \| Organizador» en la cabecera, con un menú por modo |
| G4 | Textos en inglés: pie del menú «Player»/«Organizer»; selector de archivo «Choose File / No file chosen» | B | Español en el pie; control de archivo propio («Elegir archivo CSV») |
| G5 | Íconos del menú mezclados (emojis de color 🔍🏆👥👤 junto a piezas ♔♞) | C | Un solo estilo monocromo (glifos de ajedrez y símbolos simples) |
| G6 | Confirmaciones con `window.confirm` del navegador (abandonar partida, retirar jugador, cerrar sala) | B | `ConfirmDialog` de la ui-lib (accesible, con foco atrapado) |
| G7 | Sin mensajes emergentes: los éxitos y errores de acciones rápidas aparecen lejos de la acción o no aparecen | B | `Toast` en la ui-lib (`role=status`/`alert`) |
| G8 | Sesión vencida: un 401 muestra «El servidor respondió con un error»; no hay aviso de cierre de sesión | A | Renovación silenciosa ante 401; si falla, aviso y login conservando la página; aviso «Cerraste sesión» |
| G9 | `select` e `input` nativos de menos de 24 px de alto en móvil (resultado de mesa, color y ritmo del desafío, coronación, asignación de tableros, buscadores) | B | Estilo común de formularios: alto mínimo de 40 px, fuente de 16 px en móvil (evita el zoom de iOS) |
| G10 | Falta el enlace «Saltar al contenido» | C | Enlace oculto hasta recibir el foco, apuntando a `<main id="contenido">` |

## Hallazgos por vista

| Vista | Hallazgo | Sev. | Arreglo |
|---|---|---|---|
| Portada | Ver G2. En 375 px ocupa poco y no dice para quién es | A | Hero, tarjetas por rol y enlaces públicos (ranking, torneos, seguir un torneo) |
| Torneo (organizador y público), rondas | En 375 px la columna de **negras** se corta y obliga a desplazar dentro de la tabla | A | Bajo 600 px, una **tarjeta por mesa**: «Mesa 1 · Blancas – Negras» y el resultado a todo el ancho |
| Clasificación | En 375 px se cortan las columnas de desempate (SB, V) | B | En móvil: #, jugador y puntos; los desempates se despliegan por fila |
| Inscritos, roster, ranking | Tablas anchas en 375 px | B | Lista compacta en móvil (nombre, ELO y acción) |
| Partida | Título pegado a la barra superior; «Coronar a» es un `select` nativo diminuto | B | Margen superior (G1); coronación con 4 botones de pieza al mover un peón a la última fila |
| Sala (organizador) | Asignación con `select` nativos chicos; etiquetas en línea; 4 tableros grandes en columna en el celular | B | Selectores con el estilo común y etiqueta arriba; en el celular, tableros en 2×2 compactos con «ver en grande» |
| Desafío (formulario) | Ritmo y color con `select` chicos | C | Botones de ritmo (presets) como chips seleccionables |
| Club | Carga masiva con el control de archivo nativo en inglés | B | Ver G4 |
| Inicio del jugador | Sin datos, cuatro tarjetas vacías seguidas («Todavía no hay ratings», «Sin historial») | C | Estado vacío con la próxima acción: «Juega tu primera partida», «Vincula tu ficha» |
| Menú móvil | Funciona (foco, Escape, cierre al navegar); el pie dice «Player» | C | G4 |
| Pantalla de la sala (TV) | Correcta en 1920 px; en 768 px los paneles se apilan | C | Sin cambios: es para monitor |

## Orden de trabajo

1. **G1–G4 y G8:** márgenes, portada, roles, textos y sesión. Es lo que más se nota en la demo.
2. **G6, G7 y G9:** diálogos, avisos y formularios.
3. **Responsive por vista:** rondas, clasificación, tablas, partida y sala.
4. **G5, G10** y estados vacíos.

La galería se vuelve a correr después de cada bloque. Al final, sus avisos de títulos pegados y de objetivos chicos
pasan a ser obligatorios (`expect`, ya no `expect.soft`).

## Taller (13-11-2026): prueba en vivo con celulares por la Wi-Fi y proyector

**Cómo se hizo.**
- `make dev-lan` con un navegador real por HTTPS en la IP de la red.
- Capturas a 1024×768, 1280×720 y 1920×1080 en modo proyector y TV, con un torneo de 24 jugadores y nombres largos.
- La galería se amplió a **36 vistas**: pizarra en el proyector, partida terminada en el visor, planilla nueva y
  publicada, y partida anotada pública.
- **Resultado: 108 medidas sin avisos y 43/43 E2E en verde.** En la corrida completa fallaron solo las dos capturas
  de `torneo-publico`, por el cambio de orden del fixture; se regrabaron.

| # | Hallazgo | Sev. | Arreglo |
|---|---|---|---|
| T1 | Los celulares no podían entrar: la app y el IdP simulado escuchaban solo en localhost, y sin HTTPS no hay PKCE ni cámara | A | `make dev-lan`: HTTPS con mkcert en la IP de la red y el IdP por el mismo origen |
| T2 | El login local pedía un sujeto y un JSON de claims | A | Página de login del taller: nombre y apellido (el mismo nombre vuelve a la misma cuenta) |
| T3 | La pantalla de la sala nunca tuvo letra grande: la ui-lib fija `td` en 13 px y `th` en 10 px | A | Las celdas heredan el tamaño de la pantalla (34 px en TV, ≥ 28 px en proyector) |
| T4 | En proyector, el fondo negro se lavaba y las 12 filas fijas se cortaban a 768 px de alto | A | Modo proyector (fondo claro, bordes de 2 px y margen del 5 %) y filas medidas con el alto real |
| T5 | La pantalla no avisaba cuando perdía la conexión | B | «Reconectando…» hasta la siguiente respuesta |
| T6 | Con 12 mesas, la segunda página mostraba una sola fila | C | Páginas repartidas en partes iguales |
| T7 | El fixture visual tenía las rondas al revés y la referencia mostraba la ronda 1 arriba | B | Fixture en el orden de la API; la pantalla elige la ronda por número |
| T8 | La pizarra abierta en otra pestaña pedía entrar de nuevo (la sesión vive en `sessionStorage`) | A | «Abrir en el proyector ↗» usa `window.open`, que copia la sesión a la ventana nueva |
| T9 | Las piezas blancas en contorno (♙) se perdían en el proyector | B | Glifos rellenos con relleno blanco y borde oscuro |
| T10 | Una partida terminada se veía solo como lista de jugadas | B | Visor para reproducirla jugada por jugada (botones, teclado y reproducción automática) |

**Pendiente:**
- el ensayo general con celulares reales en la red del lugar;
- una corrida real del OCR con planillas del taller, para medir el porcentaje de jugadas leídas sin corregir
  (ADR-0003).

## Pulido unslop · fase 1 (22-12-2026): errores honestos

| # | Hallazgo | Sev. | Arreglo |
|---|---|---|---|
| U1 | Un fallo de carga se veía como lista vacía (amigos, calendario, inscripciones, tabla y rondas) | A | `QueryState`: cargando, error con «Reintentar», vacío o contenido |
| U2 | Partidas y torneos quedaban en el esqueleto para siempre si fallaba la carga | A | Igual que U1 |
| U3 | Si fallaba mi perfil, «Mi club» ofrecía crear un club; si fallaba mi inscripción, ofrecía inscribirse | A | Solo se ofrece cuando la API lo confirma |
| U4 | Un enlace inexistente redirigía en silencio | A | Página 404 con salida según haya sesión (HU-53) |
| U5 | Un error al dibujar dejaba la pantalla en blanco | A | `ErrorBoundary` en la raíz y dentro del menú (HU-54) |
| U6 | Sin red no se avisaba nada | B | Franja «Sin conexión» y recarga al volver (HU-55) |

Las páginas de `/club/**` se descargan al abrirlas: el bundle inicial baja de 160,7 a 153,0 KB (la meta era 150).

## Pulido unslop · fase 2 (22-12-2026): recorrido general

Se capturaron 21 vistas a 390 y 1280 px antes y después. `detect.js` de unslop-anything bajó de 29 a 13 avisos; los que quedan
son datos unidos con «·», el saludo «Hola, Ana» (voz de marca) y movimientos ya probados con «reducir movimiento».

| # | Hallazgo | Sev. | Arreglo |
|---|---|---|---|
| U7 | Las fuentes se pedían a Google dos veces: la app dependía de internet y enviaba la IP de quien la usa | A | Fuentes propias (OFL) en `public/fonts`; sin solicitudes externas en la portada ni en las vistas públicas |
| U8 | En el celular cada fila de una tabla ocupaba una tarjeta de 3 o 4 líneas | A | Una fila por jugador o mesa; los datos secundarios van bajo el nombre |
| U9 | El menú usaba ocho piezas Unicode que no decían qué era cada sección | B | Íconos Phosphor (MIT) en `ui-lib/components/Icon.tsx` |
| U10 | Etiquetas de 10 px en mayúsculas espaciadas | B | Mínimo 12 px, sin mayúsculas forzadas |
| U11 | Portada con tres tarjetas iguales, cuatro botones principales y una etiqueta sobre el tablero | B | Filas con capturas reales (datos ficticios), un botón principal por bloque y la leyenda bajo el tablero |
| U12 | `/torneos` listaba todo, con los terminados más antiguos primero | B | En juego, abiertos y terminados; de a 20, con buscador si la lista es larga |
| U13 | Textos internos a la vista: «ADULTO», «Plan FREE», «Email», `Nf3` en la partida en vivo | C | «Adulto», «Plan gratis», «Correo», notación en español |
| U14 | Acreditar repetía el nombre en cada botón y ocupaba dos líneas por persona | C | Una fila por persona; el nombre completo sigue en la etiqueta accesible |

| Alto en 390 px | Antes | Después |
|---|---|---|
| Torneo del organizador (8 jugadores) | 4.679 | 2.943 |
| Ranking (100 jugadores) | 14.231 | 6.622 |
| Mis torneos (base local con muchos torneos) | 8.642 | 3.420 |

**Pendiente:**
- El bundle inicial quedó en 156,3 KB por los íconos en línea (límite 161, meta 150).
- `GET /api/public/tournaments` dice ordenar por estado y solo ordena por fecha, y hace dos consultas por torneo; la web ordena por su cuenta.

## Tablero de análisis (22-12-2026)

- Recorridos E2E en escritorio, iPhone y Pixel: portada → primera jugada, variante, PGN, enlace, proyector y partida terminada →
  análisis. Guardar, revocar el enlace, enviar a la sala y borrar la cuenta, de punta a punta con SNS y SQS.
- axe AA sin faltas en el tablero, el armado de posiciones, los diálogos, la lista de guardados y el proyector.
- Un comentario de PGN con HTML se muestra como texto; un enlace o borrador alterado no rompe la página.
- La pizarra del docente usa las mismas herramientas y ahora también deja elegir a qué pieza se corona.

**Límites conocidos:**
- El borrador vive en el navegador: con dos pestañas abiertas queda el de la última que se usó. Se borra al cerrar sesión.
- El enlace rápido no lleva comentarios; el de un análisis guardado sí (la pantalla lo avisa).
- Las partidas ya jugadas todavía no reaccionan a `player.deleted` ni a `player.merged` en `game`.
- **Antes de desplegar esta versión de `game` hay que aplicar Terraform:** agrega la cola `game-players`.
