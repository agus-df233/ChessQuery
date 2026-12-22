package cl.chessquery.game.analysis;

import cl.chessquery.auth.CurrentUser;
import cl.chessquery.auth.UserPrincipal;
import cl.chessquery.game.analysis.AnalysisDtos.AnalysisRequest;
import cl.chessquery.game.analysis.AnalysisDtos.AnalysisSummary;
import cl.chessquery.game.analysis.AnalysisDtos.AnalysisView;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Mis análisis guardados. Cuelga de {@code /api/games} para usar la misma ruta del ALB que las partidas. */
@Tag(name = "Análisis", description = "Tablero de análisis: guardar, editar, compartir y descargar los propios")
@RestController
@RequestMapping("/api/games/analyses")
@RequiredArgsConstructor
public class AnalysisController {

    private final AnalysisService analyses;

    @GetMapping
    public List<AnalysisSummary> listAnalyses(@CurrentUser UserPrincipal me) {
        return analyses.mine(me);
    }

    @GetMapping(value = "/export", produces = "application/x-chess-pgn")
    public ResponseEntity<String> exportAnalyses(@CurrentUser UserPrincipal me) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mis-analisis.pgn\"")
                .contentType(MediaType.parseMediaType("application/x-chess-pgn;charset=UTF-8"))
                .body(analyses.exportAll(me));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AnalysisView createAnalysis(@CurrentUser UserPrincipal me, @Valid @RequestBody AnalysisRequest req) {
        return analyses.create(me, req);
    }

    @GetMapping("/{id}")
    public AnalysisView getAnalysis(@CurrentUser UserPrincipal me, @PathVariable long id) {
        return analyses.get(me, id);
    }

    @PutMapping("/{id}")
    public AnalysisView updateAnalysis(@CurrentUser UserPrincipal me, @PathVariable long id, @Valid @RequestBody AnalysisRequest req) {
        return analyses.update(me, id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAnalysis(@CurrentUser UserPrincipal me, @PathVariable long id) {
        analyses.delete(me, id);
    }

    @PostMapping("/{id}/share")
    public AnalysisView shareAnalysis(@CurrentUser UserPrincipal me, @PathVariable long id) {
        return analyses.share(me, id);
    }

    @DeleteMapping("/{id}/share")
    public AnalysisView unshareAnalysis(@CurrentUser UserPrincipal me, @PathVariable long id) {
        return analyses.unshare(me, id);
    }
}
