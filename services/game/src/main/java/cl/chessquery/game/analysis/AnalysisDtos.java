package cl.chessquery.game.analysis;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Contratos de los análisis guardados (espejo en apps/web/src/api/analyses.ts). */
public final class AnalysisDtos {

    private AnalysisDtos() {}

    public record AnalysisRequest(@NotBlank @Size(max = 120) String title,
                                  @NotBlank @Size(max = AnalysisService.MAX_PGN_BYTES) String pgn) {}

    public record AnalysisSummary(Long id, String title, String shareToken, Instant updatedAt) {}

    public record AnalysisView(Long id, String title, String pgn, String shareToken, Instant updatedAt) {}

    /** Lo que ve quien abre el enlace: solo las jugadas. Ni dueño, ni título, ni nombres de los jugadores. */
    public record SharedAnalysis(String pgn) {}
}
