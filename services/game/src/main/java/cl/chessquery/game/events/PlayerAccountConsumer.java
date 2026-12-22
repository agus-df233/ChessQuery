package cl.chessquery.game.events;

import cl.chessquery.common.events.ChessEvent;
import cl.chessquery.common.events.IdempotentConsumer;
import cl.chessquery.common.events.Payloads;
import cl.chessquery.game.analysis.AnalysisRepository;
import io.awspring.cloud.sqs.annotation.SqsListener;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Cambios de la cuenta que publica users: con {@code player.deleted} se borran los análisis de la persona (derecho de
 * supresión, Ley 21.719) y con {@code player.merged} pasan al perfil que queda.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PlayerAccountConsumer {

    private final IdempotentConsumer idempotent;
    private final AnalysisRepository analyses;

    @SqsListener("${chessquery.events.queues.players}")
    public void onAccountChange(ChessEvent event) {
        switch (event.eventType()) {
            case GameEvents.PLAYER_DELETED -> idempotent.handle(event, this::erase);
            case GameEvents.PLAYER_MERGED -> idempotent.handle(event, this::merge);
            default -> log.debug("Evento {} ignorado", event.eventType());
        }
    }

    private void erase(ChessEvent event) {
        Long playerId = Payloads.lng(event.payload(), "playerId");
        if (playerId != null) log.info("Cuenta {} suprimida: {} análisis borrados", playerId, analyses.deleteAllOf(playerId));
    }

    private void merge(ChessEvent event) {
        Long from = Payloads.lng(event.payload(), "fromPlayerId");
        Long into = Payloads.lng(event.payload(), "intoPlayerId");
        if (from != null && into != null) log.info("Jugador {} unido a {}: {} análisis reasignados", from, into, analyses.reassign(from, into));
    }
}
