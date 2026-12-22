package cl.chessquery.game.analysis;

import cl.chessquery.game.analysis.AnalysisDtos.SharedAnalysis;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** Un análisis compartido por enlace: sin login, solo lectura y sin datos de personas. */
@Tag(name = "Público · análisis", description = "Sin login: ver un análisis compartido por enlace")
@RestController
@RequestMapping("/api/public/games/analyses")
@RequiredArgsConstructor
public class PublicAnalysisController {

    private final AnalysisService analyses;

    @GetMapping("/{token}")
    public SharedAnalysis sharedAnalysis(@PathVariable String token) {
        return analyses.shared(token);
    }
}
