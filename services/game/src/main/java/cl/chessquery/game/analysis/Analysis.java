package cl.chessquery.game.analysis;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** Un análisis guardado: PGN con variantes y comentarios. {@code shareToken} nulo = solo lo ve su dueño. */
@Entity
@Table(name = "analysis")
@Getter
@Setter
@NoArgsConstructor
public class Analysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long ownerId;
    private String title;

    @Column(columnDefinition = "text")
    private String pgn;

    private String shareToken;
    private Instant createdAt;
    private Instant updatedAt;
}
