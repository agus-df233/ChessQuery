# Catálogo de eventos — tópico SNS `chess-events` + una cola SQS por consumidor (o Lambda directa)

Fuente de verdad. Todo evento nuevo se documenta aquí **antes** de codificar productor y consumidor.
Decisión de transporte: `docs/adr/0002-despliegue-aws-bajo-costo.md` (reemplaza al exchange RabbitMQ).

Envelope (`cl.chessquery.common.events.ChessEvent`), publicado como cuerpo JSON del mensaje SNS:

```json
{ "eventId": "uuid-v4", "eventType": "game.finished", "timestamp": "2026-09-16T21:00:00Z", "payload": { } }
```

El mensaje lleva además el **atributo SNS `eventType`** (= routing key), que es lo que filtran las
suscripciones.

Reglas:
- Una cola SQS **dedicada por servicio consumidor y flujo** (`<servicio>-<dominio>`, p. ej. `users-elo`),
  suscrita al tópico con **filter policy** `{"eventType": [...]}` y **raw message delivery** (la cola
  recibe el envelope tal cual). Nunca compartir colas.
- Cada cola tiene su **DLQ** `<cola>-dlq` con `maxReceiveCount = 5`; un mensaje en una DLQ dispara alarma.
- **Excepción, Lambdas del ETL:** SNS les entrega el evento **directo**, sin cola (suscripción `lambda` con el mismo
  filter policy). Lambda reintenta 2 veces una invocación que falla y la alarma `<lambda>-errores` avisa. Van en la
  sección `lambdas` de la topología; en local las atiende el receptor `etl/chessquery_etl/local_bus.py` (ADR-0002,
  enmienda 2026-10-07).
- La topología (qué cola recibe qué eventos) vive en **un solo archivo**, `infra/events/topology.json`,
  que leen tanto `infra/localstack/init/ready.d/10-chess-events.sh` (local) como el módulo Terraform
  `messaging` (nube). Los servicios solo publican (`EventPublisher`) y consumen
  (`@SqsListener("${chessquery.events.queues.<flujo>}")`).
- SQS entrega **al menos una vez** y sin orden global: consumidores idempotentes con `IdempotentConsumer`
  + tabla `processed_event` en el schema del servicio:

```sql
CREATE TABLE processed_event (
    event_id     UUID PRIMARY KEY,
    event_type   VARCHAR(80) NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL
);
```

| Routing key | Productor | Consumidores | Payload | Estado |
|---|---|---|---|---|
| `player.provisioned` | users | notifications | `{ playerId, email, fullName }` — primer acceso de una cuenta nueva | ✅ |
| `player.claimed` | users | tournament, notifications | `{ playerId, email, fullName, organizerId }` — un provisorio del roster reclamado por su dueño (mismo `playerId`, sin re-vinculación) | ✅ |
| `player.provisional.created` | users | notifications | `{ playerId, organizerId, email }` | ✅ |
| `player.updated` | users | — | `{ playerId, fields: [...] }` | ✅ |
| `player.merged` | users | tournament (`tournament-players`), game (`game-players`) | `{ fromPlayerId, intoPlayerId }` — el titular reclamó una ficha federada sin dueño tras verificar su identidad (RUT o año + nombre), **o un perfil del roster de su club con la invitación del organizador** (enlace o QR con token de un solo uso, 30 días): ids, ratings, historial y títulos pasan a su cuenta y `fromPlayerId` queda inactivo; cada servicio reasigna sus referencias (tournament: inscripciones y mesas; game: análisis guardados, las partidas todavía no) | ✅ |
| `federation.lookup.requested` | users | etl (Lambda `federation-lookup`, SNS directo) | `{ playerId, federationId }` — el jugador vinculó su id federativo (consentimiento): el ETL consulta **solo esa ficha** y responde con `rating.updated` (source `FEDERACION`) | ✅ |
| `external.ratings.sync.requested` | users | etl (Lambda `external-ratings`, SNS directo) | `{ accounts: [ { lichessUsername?, chesscomUsername? } ] }` (hasta 100 cuentas por evento) — pedir los ratings públicos de cuentas vinculadas por sus titulares: al vincular una cuenta, al apretar «Sincronizar» y una vez al día. Solo usernames (dato público que el jugador declaró): ni ids ni datos personales. El ETL consulta Lichess (en bloque) y Chess.com (en serie, con ritmo máximo) y responde con `rating.updated` (source `LICHESS` / `CHESSCOM`) | ✅ |
| `player.deleted` | users | game (`game-players`); tournament y notifications (futuro) | `{ playerId }` — el titular ejerció supresión: la fila quedó anonimizada (el id se conserva por integridad); cada servicio borra o anonimiza lo suyo (game: borra los análisis guardados y sus enlaces) | ✅ (game) |
| `subscription.changed` | users | notifications | `{ organizationId, ownerId, oldPlan, newPlan, status, gateway, reason }` | paso 6 |
| `rating.updated` | etl | users (`users-rating`) | `{ source: FIDE\|FEDERACION\|LICHESS\|CHESSCOM, period?, players: [ { firstName, lastName, federationId?, fideId?, title?, rutHash?, birthYear?, clubName?, sourceUrl?, period?, eloNational?, eloFideStandard?, eloFideRapid?, eloFideBlitz? } \| { lichessUsername, eloLichess* } \| { chesscomUsername, eloChesscom* } ] }` — el RUT viaja **solo como `rutHash`** (HMAC con el pepper compartido); de la fecha de nacimiento, solo el año | ✅ (FIDE y Federación) |
| `federation.tournament.published` | etl | tournament (`tournament-federation`) | `{ source: FEDERACION, tournaments: [ { federationTournamentId, title, city?, region?, clubName?, startDate, endDate, type?, rounds?, timeControl?, category?, ratedNational, ratedFide } ] }` — solo datos del evento, sin participantes (requieren convenio); se publican los nuevos o modificados | ✅ |
| `elo.updated` | game, tournament | users (`users-elo`) | `{ playerId, oldElo, newElo, delta, ratingType, source?: GAME\|TOURNAMENT, gameId?, tournamentId? }` — uno por jugador; game lo emite al terminar una partida por rating con al menos una jugada por lado; tournament lo emite al cerrar un torneo válido para rating (ELO sobre el rating previo al torneo). `ratingType` es el ELO ChessQuery **del ritmo** de la partida o del torneo: `PLATFORM_BULLET` · `PLATFORM_BLITZ` · `PLATFORM_RAPID` · `PLATFORM_CLASSICAL` (`TimeControlCategory`: base + 40 × incremento; < 3 min, < 8, < 25, ≥ 25). Desde el 07-10-2026 ya no existe `PLATFORM` | ✅ (game y tournament) |
| `game.finished` | game | notifications (futuro) | `{ gameId, whitePlayerId, blackPlayerId, result: WHITE_WINS\|BLACK_WINS\|DRAW, termination, rated }` — el PGN queda en `GET /api/public/games/{id}/pgn` | ✅ productor |
| `tournament.round.generated` | tournament | notifications (futuro) | `{ tournamentId, round, pairings: [ { board, whitePlayerId, blackPlayerId? } ] }` — `blackPlayerId` nulo = bye | ✅ productor |
| `tournament.finished` | tournament | notifications (futuro) | `{ tournamentId, name, standings: [ { playerId, position, points } ] }` | ✅ productor |
| `friend.request.created` | users | notifications | `{ requestId, fromPlayerId, fromName, toPlayerId }` | ✅ |
| `friend.request.accepted` | users | notifications | `{ requestId, fromPlayerId, toPlayerId, acceptedName }` | ✅ |

Los payloads exactos se completan al portar cada servicio, a partir de `docs/events.md` de la v2.
