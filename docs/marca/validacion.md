# Plan de validación de ChessQuery

**Estado:** propuesta (2026-12-13). **Objetivo:** saber en **8 semanas**, con evidencia, si vale la pena fundar
ChessQuery y en qué segmento empezar. Se usa el **MVP real** (la app de este repositorio) como herramienta de
validación, sin cobrar.

## 1. Hipótesis más riesgosas

Ordenadas de mayor a menor riesgo: si la primera falla, las demás importan poco.

| # | Hipótesis | Por qué es riesgosa | Señal de que es cierta |
|---|---|---|---|
| H1 | Una organizadora de club **prefiere ChessQuery** a su Excel y WhatsApp para un torneo real | Cambiar de hábito el día del torneo da miedo | Usa ChessQuery en un torneo completo y lo **vuelve a usar** en el siguiente |
| H2 | El **día del torneo** la app es más rápida que el papel (resultados, rondas, tabla) | Si algo falla en la sala, se pierde la confianza | Torneo sin volver al papel; ≤ 1 min por ronda para cargar los resultados |
| H3 | Los **jugadores y apoderados** usan la vista pública y el monitor | Sin ellos, el club no percibe valor «hacia afuera» | ≥ 30 % de los inscritos abre la vista pública o sigue a alguien |
| H4 | Un club **pagaría** por el Plan Club (referencia del plan de negocios: $14.990 al mes) | Clubes chicos con poco presupuesto | ≥ 2 de 5 clubes piloto dicen «sí» a un precio concreto, o dejan su correo en «Quiero el Plan Club» |
| H5 | Un **colegio o liceo** incorpora ChessQuery a su taller extraprogramático sin costo | Decide el encargado de talleres, no el profe | 1 colegio usa la sala en ≥ 3 clases seguidas |
| H6 | Leer la planilla con la cámara (OCR) **ahorra tiempo real** | Los errores de lectura pueden costar más que transcribir | ≥ 80 % de las jugadas sin corrección y < 2 min por planilla |

## 2. Experimentos

| Semana | Experimento | Para qué hipótesis | Qué necesita del producto |
|---|---|---|---|
| 1–2 | **Entrevistas** a 8–10 organizadoras de club y 3–4 profes o encargados de talleres (guion abajo) | H1, H4, H5 | Nada: solo el pitch y la demo |
| 1–8 | **Portada con «Probar sin compromiso»** y formulario de interés | H1, H4 | HU-57, HU-58, HU-59 |
| 3–6 | **Piloto con 2–3 clubes**: un torneo real cada uno, con acompañamiento en la sala | H1, H2, H3, H6 | Modo mesa (HU-31), monitor, planillas (HU-32/66), app publicada (HU-61) o el notebook en red local |
| 4–8 | **Piloto con 1 colegio o liceo**: 3 clases del taller con la sala y la pizarra | H5 | Sala, pizarra y proyector (E7), guía para colegios (HU-67) |
| 6–8 | **Prueba de precio** con los clubes del piloto: Van Westendorp corto o «¿lo pagarías a $X?» | H4 | Pantalla «Plan del club» (HU-25) sin cobro |

## 3. Guion de entrevista para organizadoras de club (20 minutos)

**Antes de mostrar nada** (sobre su realidad, no sobre la idea):

1. Cuéntame cómo fue el último torneo que organizaste, desde que lo anunciaste hasta que publicaste los resultados.
2. ¿Qué parte te quitó más tiempo? ¿Qué parte te estresó más el mismo día?
3. ¿Con qué herramientas lo hiciste? (WhatsApp, Excel, Swiss-Manager, papel, otra)
4. ¿Cómo se enteran los jugadores y los apoderados de las rondas y los resultados?
5. ¿Qué haces con las planillas cuando termina el torneo?
6. ¿Cuánto gasta hoy el club en organizar un torneo? ¿Quién decide ese gasto?

**Después de la demo** (5 minutos con la app real):

7. ¿Qué es lo primero que usarías? ¿Qué no usarías nunca?
8. ¿Lo usarías en tu próximo torneo? ¿Qué tendría que pasar para que dijeras que sí?
9. Si costara $14.990 al mes, ¿lo pagaría el club? ¿Y a $9.990? ¿Y a $24.990?
10. ¿A qué otra organizadora o profe le mostrarías esto?

**Regla:** se anotan frases textuales; no se defiende el producto durante la entrevista.

## 4. Guion corto para colegios y liceos (15 minutos)

1. ¿Cómo funciona hoy el taller de ajedrez? (alumnos, cursos, tableros, horario)
2. ¿Qué es lo más difícil de mantener el interés de los alumnos?
3. ¿Quién decide si el colegio adopta una plataforma? ¿Qué le preocupa (costo, datos de menores, celulares en clase)?
4. Demo de la sala y la pizarra en el proyector.
5. ¿Lo probarían en 3 clases este semestre? ¿Qué necesitan para decir que sí?

## 5. Métricas

Todas son **agregadas y sin datos personales**: conteos por club o por torneo, nunca por persona identificada.

| Métrica | Meta del piloto |
|---|---|
| Clubes que terminan un torneo completo en ChessQuery | ≥ 2 de 3 |
| Clubes que repiten en un segundo torneo | ≥ 1 |
| Tiempo de carga de resultados por ronda | ≤ 1 minuto |
| Inscritos que abren la vista pública o el monitor | ≥ 30 % |
| Jugadas de planilla leídas sin corrección | ≥ 80 % |
| Clases seguidas del colegio usando la sala | ≥ 3 |
| Correos en «Quiero el Plan Club» o «Quiero usarlo en mi club» | ≥ 15 |
| Organizadoras que recomiendan ChessQuery a otra (NPS ≥ 9) | ≥ 50 % |

## 6. Criterio de decisión (semana 8)

- **Seguir con clubes:** se cumplen H1 y H2, más H3 o H4. Se pasa a la nube con login real y se registra `chessquery.cl`.
- **Girar a colegios:** H1 o H2 fallan, pero H5 se cumple con fuerza. El producto se centra en la sala y la pizarra.
- **Repensar:** fallan H1 y H5. Antes de escribir más código se vuelve a las entrevistas.

## 7. Cuidados

- Datos de **menores**: en el piloto con colegios se usan nombres abreviados y no se piden RUT ni correo a los alumnos.
  Se respeta la Ley 21.719 y `data_suppression`.
- Las pruebas con datos reales se hacen solo con **consentimiento** del club o del colegio.
- Lo que se aprende se registra en `docs/marca/aprendizajes.md` al cierre de cada semana del piloto.
