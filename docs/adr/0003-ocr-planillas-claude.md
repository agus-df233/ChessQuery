# ADR-0003: Planillas digitalizadas con un modelo de visión (Claude por la API de Anthropic)

- **Estado:** Aceptada para el MVP del taller (2026-11-13)
- **Decide:** Agustín Garrido

## Contexto

En un torneo presencial cada jugador anota sus jugadas en una **planilla de papel**. Hoy ChessQuery guarda solo el
resultado de cada mesa (`pairing.result`), así que una partida presencial no se puede reproducir, publicar en el
perfil del jugador ni mostrar en el monitor de la sala. Para el taller de ajedrez y para ofrecer el servicio a los
clubes queremos este flujo:

1. Se fotografía la planilla.
2. El sistema la transcribe.
3. El árbitro revisa la transcripción.
4. La partida queda publicada y se reproduce en el monitor.

La planilla tiene particularidades:
- es **manuscrita**;
- en Chile se anota en **notación española**: R = rey, D = dama, T = torre, A = alfil, C = caballo, el peón sin letra;
- va en dos columnas por jugada (blancas y negras), con hasta 60 o más filas;
- trae tachaduras y letras parecidas: C/G, 5/S, b/6, O/D.

## Decisión

1. **Transcribir con un modelo de visión multimodal: Claude Opus 5.5** (`claude-opus-5-5`, configurable en
   `chessquery.ocr.model`) por la **API de Anthropic**, con el SDK oficial `com.anthropic:anthropic-java`.
   - Se le pide **salida estructurada** (JSON con nombres, resultado y las jugadas por número), tal como está escrita.
   - En el MVP, la llamada es síncrona desde el servicio **tournament**: es el dueño de las mesas, del organizador y
     de la vista en vivo que consume el monitor.
2. **Nunca se confía en la transcripción: se valida contra las reglas** (librería `chessgame`, la misma de game).
   Cada jugada se pasa a la notación inglesa y se busca entre las jugadas legales de esa posición:
   - si es legal, se acepta;
   - si no, se ordenan las jugadas legales por parecido (distancia de edición más las confusiones típicas);
   - si hay un candidato claro, se corrige solo y queda marcado como «corregida»;
   - si no lo hay, la validación **se detiene** en esa jugada (las siguientes dependen de ella) y el árbitro elige
     entre los candidatos o la escribe.

   **Nada se publica sin revisión.**
3. **La imagen no se guarda.** Se procesa en memoria y se descarta: solo queda la transcripción, que son las jugadas
   leídas, sin firmas. Es lo mínimo necesario (Ley 21.719, principio de minimización). El formulario de subida avisa
   que la foto se envía a un proveedor externo para leerla.
4. **Sin llave no hay OCR, y la app sigue funcionando.** Si `ANTHROPIC_API_KEY` no está definida, la web oculta la
   foto y queda la **carga manual del PGN** (pegar o tipear las jugadas), con la misma validación. La llave nunca va
   en el repo: en local la define cada persona en su terminal; en la nube irá en SSM Parameter Store.
5. **Publicación:** la partida publicada queda asociada a su mesa y aparece en:
   - la vista pública del torneo;
   - la vista en vivo (`LiveView.featured`): la pantalla de la sala la reproduce como «partida destacada».

   Los nombres son los públicos de la inscripción (los menores, abreviados con `PublicNames`).

## Alternativas consideradas

| Opción | Por qué no (por ahora) |
|---|---|
| AWS Textract | Lee manuscritos genéricos, pero no conoce la notación de ajedrez: devolvería texto suelto que habría que corregir mucho más. Su disponibilidad en el Learner Lab está por confirmar. |
| Google Vision / Azure Document Intelligence | La misma limitación que Textract y un proveedor más que administrar. |
| Modelo abierto propio (TrOCR o PaddleOCR afinados con un dataset de planillas manuscritas) | Requiere entrenar, etiquetar datos y una GPU para servirlo. Es una opción a futuro para bajar el costo por planilla si el volumen crece. |
| Apps comerciales de escaneo de planillas | No se integran con ChessQuery ni con sus torneos. |
| Amazon Bedrock con el mismo modelo | Misma calidad, pero en local requiere credenciales de AWS y hay que confirmar el acceso desde el Learner Lab. El adaptador permite cambiar a Bedrock sin tocar el resto. |

## Consecuencias

- **Costo:** ~US$0,05 por planilla (≈ 2-3 mil tokens de entrada por la imagen y ~2 mil de salida, a US$4/US$20 por
  millón). Un torneo de 40 partidas cuesta unos US$2.
- **Tiempo:** la transcripción tarda de 10 a 30 s. En el MVP la espera es síncrona (el árbitro ve «Leyendo la
  planilla…»).
- **En la nube:** el lector pasa a una **Lambda del ETL** (`scoresheet-ocr`, Python con el SDK `anthropic`):
  1. la foto va a S3 con un ciclo de vida de 1 día;
  2. evento `scoresheet.uploaded` en `chess-events`;
  3. la Lambda lee la planilla;
  4. evento `scoresheet.transcribed`;
  5. tournament valida y deja el borrador.

  Los eventos se documentan antes en `docs/events.md` y la topología en `infra/events/topology.json`. Gracias al
  puerto `ScoresheetReader`, el cambio es solo de adaptador.
- **Calidad:** se mide con un conjunto de ~10 planillas reales del taller: porcentaje de jugadas correctas sin
  corregir, en `docs/verificacion/ocr-planillas.md`. Cada corrida real cuesta dinero y se hace con aprobación.
