package cl.chessquery.tournament.scoresheet;

import cl.chessquery.tournament.api.TournamentDtos.PlayerRef;
import cl.chessquery.tournament.scoresheet.ScoresheetValidator.State;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/** Contratos JSON de las partidas anotadas (espejo en apps/web/src/api/tournamentTypes.ts). */
public final class ScoresheetDtos {

    private ScoresheetDtos() {}

    /** Si el servidor puede leer fotos de planillas (si no, la web ofrece solo la carga manual). */
    public record OcrConfig(boolean ocrEnabled) {}

    /** El árbitro elige la jugada {@code index} (SAN en inglés: la web traduce lo que se escribe en español). */
    public record FixRequest(@Min(0) @jakarta.validation.constraints.Max(599) int index, @NotBlank @Size(max = 10) String san) {}

    /** Publicar la partida con estas jugadas (SAN, desde la posición inicial): se validan todas. */
    public record PublishRequest(@NotNull @Size(max = 600) List<@NotBlank @Size(max = 10) String> moves) {}

    /** Una media jugada del borrador: número, color, lo leído, la jugada que quedó y su estado. */
    public record MoveView(int index, int number, String color, String read, String san, State state) {}

    /**
     * Borrador de una mesa: las jugadas leídas y validadas, cuál está marcada (o null si todo calza) y sus candidatos,
     * y las jugadas válidas hasta ahí (las que se publicarían).
     */
    public record DraftView(long tournamentId, int round, int board, PlayerRef white, PlayerRef black, String result,
                            AnnotatedGame.Status status, AnnotatedGame.Source source, List<MoveView> moves,
                            Integer flagged, List<String> candidates, List<String> validMoves) {}

    /** Partida publicada: para la vista pública, el monitor y descargar el PGN. */
    public record AnnotatedView(long tournamentId, int round, int board, PlayerRef white, PlayerRef black, String result,
                                List<String> moves, String pgn, Instant publishedAt) {}

    /** Una partida publicada en la lista del torneo. */
    public record AnnotatedSummary(int round, int board, String white, String black, String result) {}
}
