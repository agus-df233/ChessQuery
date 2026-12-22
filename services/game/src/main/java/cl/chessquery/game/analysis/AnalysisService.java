package cl.chessquery.game.analysis;

import cl.chessquery.auth.UserPrincipal;
import cl.chessquery.common.api.ApiException;
import cl.chessquery.game.ShareTokens;
import cl.chessquery.game.analysis.AnalysisDtos.AnalysisRequest;
import cl.chessquery.game.analysis.AnalysisDtos.AnalysisSummary;
import cl.chessquery.game.analysis.AnalysisDtos.AnalysisView;
import cl.chessquery.game.analysis.AnalysisDtos.SharedAnalysis;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Análisis guardados de un jugador. Cada uno ve y cambia solo los suyos: lo ajeno responde 404, igual que lo que no
 * existe. El PGN se guarda como texto y el navegador lo valida entero al abrirlo; acá se limitan tamaño y cantidad.
 */
@Service
@RequiredArgsConstructor
public class AnalysisService {

    static final int MAX_PER_PLAYER = 100;
    static final int MAX_PGN_BYTES = 100 * 1024;

    private final AnalysisRepository analyses;
    private final Clock clock;

    @Transactional(readOnly = true)
    public List<AnalysisSummary> mine(UserPrincipal me) {
        return analyses.summariesOf(me.playerId());
    }

    @Transactional(readOnly = true)
    public AnalysisView get(UserPrincipal me, long id) {
        return view(require(me, id));
    }

    /** Todos los análisis en un solo PGN: la copia portable de lo que la persona guardó. */
    @Transactional(readOnly = true)
    public String exportAll(UserPrincipal me) {
        return analyses.findByOwnerIdOrderByUpdatedAtDescIdDesc(me.playerId()).stream()
                .map(a -> a.getPgn().strip()).collect(Collectors.joining("\n\n", "", "\n"));
    }

    @Transactional
    public AnalysisView create(UserPrincipal me, AnalysisRequest req) {
        analyses.lockOwner(me.playerId());
        if (analyses.countByOwnerId(me.playerId()) >= MAX_PER_PLAYER) {
            throw ApiException.conflict("TOO_MANY_ANALYSES",
                    "Ya tienes " + MAX_PER_PLAYER + " análisis guardados: borra alguno para guardar otro");
        }
        Analysis a = new Analysis();
        a.setOwnerId(me.playerId());
        a.setCreatedAt(clock.instant());
        return save(a, req);
    }

    @Transactional
    public AnalysisView update(UserPrincipal me, long id, AnalysisRequest req) {
        return save(require(me, id), req);
    }

    @Transactional
    public void delete(UserPrincipal me, long id) {
        analyses.delete(require(me, id));
    }

    /** Crea el enlace; si ya había uno, devuelve el mismo. */
    @Transactional
    public AnalysisView share(UserPrincipal me, long id) {
        Analysis a = require(me, id);
        if (a.getShareToken() == null) a.setShareToken(ShareTokens.next());
        return view(a);
    }

    /** Deja de compartir: el enlace anterior no vuelve a servir aunque después se comparta de nuevo. */
    @Transactional
    public AnalysisView unshare(UserPrincipal me, long id) {
        Analysis a = require(me, id);
        a.setShareToken(null);
        return view(a);
    }

    @Transactional(readOnly = true)
    public SharedAnalysis shared(String token) {
        return analyses.findByShareToken(token).map(a -> new SharedAnalysis(PgnHeaders.withoutNames(a.getPgn())))
                .orElseThrow(AnalysisService::notFound);
    }

    private AnalysisView save(Analysis a, AnalysisRequest req) {
        if (req.pgn().getBytes(StandardCharsets.UTF_8).length > MAX_PGN_BYTES) {
            throw ApiException.badRequest("PGN_TOO_LARGE", "El análisis es muy grande: el máximo es de 100 KB");
        }
        if (req.pgn().indexOf('\0') >= 0) throw ApiException.badRequest("INVALID_PGN", "El PGN trae caracteres no válidos");
        a.setTitle(req.title().strip());
        a.setPgn(req.pgn());
        a.setUpdatedAt(clock.instant());
        return view(analyses.save(a));
    }

    private Analysis require(UserPrincipal me, long id) {
        return analyses.findByIdAndOwnerId(id, me.playerId()).orElseThrow(AnalysisService::notFound);
    }

    private static ApiException notFound() {
        return ApiException.notFound("ANALYSIS_NOT_FOUND", "Ese análisis no existe");
    }

    private static AnalysisView view(Analysis a) {
        return new AnalysisView(a.getId(), a.getTitle(), a.getPgn(), a.getShareToken(), a.getUpdatedAt());
    }
}
