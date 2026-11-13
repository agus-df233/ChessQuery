package cl.chessquery.tournament.scoresheet;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Partida anotada de una mesa (V5__partidas_anotadas.sql): borrador mientras se revisa, luego publicada. */
@Entity
@Table(name = "annotated_game")
@Getter
@Setter
@NoArgsConstructor
public class AnnotatedGame {

    public enum Status { DRAFT, PUBLISHED }

    public enum Source { OCR, MANUAL }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long tournamentId;
    private Long pairingId;
    private int roundNumber;
    private int board;

    @Enumerated(EnumType.STRING)
    private Status status = Status.DRAFT;

    @Enumerated(EnumType.STRING)
    private Source source;

    private String readMoves;
    private String fixes;
    private String moves;
    private Long createdBy;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant publishedAt;

    public boolean published() {
        return status == Status.PUBLISHED;
    }

    public List<String> moveList() {
        return moves == null || moves.isBlank() ? List.of() : List.of(moves.strip().split("\\s+"));
    }

    public interface Repository extends org.springframework.data.jpa.repository.JpaRepository<AnnotatedGame, Long> {
        Optional<AnnotatedGame> findByPairingId(Long pairingId);

        List<AnnotatedGame> findByTournamentIdAndStatusOrderByRoundNumberAscBoardAsc(Long tournamentId, Status status);

        Optional<AnnotatedGame> findFirstByTournamentIdAndStatusOrderByPublishedAtDesc(Long tournamentId, Status status);
    }
}
