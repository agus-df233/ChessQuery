package cl.chessquery.tournament.scoresheet;

import cl.chessquery.auth.UserPrincipal;
import cl.chessquery.common.api.ApiException;
import cl.chessquery.tournament.TournamentLive;
import cl.chessquery.tournament.TournamentLoader;
import cl.chessquery.tournament.TournamentService;
import cl.chessquery.tournament.TournamentState;
import cl.chessquery.tournament.api.TournamentDtos.PlayerRef;
import cl.chessquery.tournament.domain.Pairing;
import cl.chessquery.tournament.domain.Registration;
import cl.chessquery.tournament.domain.Repositories;
import cl.chessquery.tournament.domain.Round;
import cl.chessquery.tournament.domain.Tournament;
import cl.chessquery.tournament.scoresheet.AnnotatedGame.Source;
import cl.chessquery.tournament.scoresheet.AnnotatedGame.Status;
import cl.chessquery.tournament.scoresheet.ScoresheetDtos.*;
import cl.chessquery.tournament.scoresheet.ScoresheetValidator.Validation;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.*;

/**
 * Partidas anotadas de un torneo presencial (ADR-0003): el organizador sube la foto de la planilla de una mesa, el
 * lector la transcribe y {@link ScoresheetValidator} la valida contra las reglas; el organizador corrige lo marcado y
 * publica. También se puede publicar a mano (pegar o tipear las jugadas). Lo publicado se ve en la vista pública del
 * torneo y en la pantalla de la sala (la última publicada, como partida destacada).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ScoresheetService {

    static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    static final int MAX_IMAGE_BYTES = 8 * 1024 * 1024;
    private static final TypeReference<List<String>> READ = new TypeReference<>() {};
    private static final TypeReference<Map<Integer, String>> FIXES = new TypeReference<>() {};

    private final TournamentService tournaments;
    private final TournamentLoader loader;
    private final TournamentLive live;
    private final Repositories.Rounds rounds;
    private final Repositories.Pairings pairings;
    private final AnnotatedGame.Repository games;
    private final ScoresheetReader reader;
    private final ObjectMapper json;
    private final Clock clock;

    public OcrConfig config() {
        return new OcrConfig(reader.enabled());
    }

    /** Lee la foto de la planilla y deja (o reemplaza) el borrador de esa mesa. La foto no se guarda. */
    @Transactional
    public DraftView upload(UserPrincipal me, long id, int round, int board, byte[] image, String mediaType) {
        tournaments.owned(me, id);
        Pairing p = playedBoard(id, round, board);
        if (!reader.enabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "OCR_DISABLED", "La lectura de planillas no está configurada: carga las jugadas a mano");
        }
        requireImage(image, mediaType);
        Planilla planilla;
        try {
            planilla = reader.read(image, mediaType);
        } catch (ScoresheetReader.Unreadable e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "SCORESHEET_UNREADABLE", e.getMessage());
        }
        AnnotatedGame g = games.findByPairingId(p.getId()).orElseGet(() -> fresh(me, id, round, board, p));
        boolean wasPublished = g.published();
        g.setSource(Source.OCR);
        g.setStatus(Status.DRAFT);
        g.setReadMoves(write(planilla.halfMoves()));
        g.setFixes(write(Map.of()));
        g.setMoves(null);
        g.setPublishedAt(null);
        g.setUpdatedAt(clock.instant());
        games.save(g);
        if (wasPublished) live.changed(id);
        log.info("Torneo {}: planilla de la mesa {} de la ronda {} leída ({} medias jugadas)", id, board, round, planilla.halfMoves().size());
        return draftView(loader.state(id), p, g);
    }

    /** El árbitro elige una jugada marcada (o corrige cualquiera): se vuelve a validar todo desde ahí. */
    @Transactional
    public DraftView fix(UserPrincipal me, long id, int round, int board, FixRequest req) {
        tournaments.owned(me, id);
        Pairing p = playedBoard(id, round, board);
        AnnotatedGame g = games.findByPairingId(p.getId()).filter(x -> x.getReadMoves() != null)
                .orElseThrow(() -> ApiException.notFound("DRAFT_NOT_FOUND", "Esa mesa no tiene una planilla leída"));
        Map<Integer, String> fixes = new TreeMap<>(read(g.getFixes(), FIXES));
        fixes.put(req.index(), req.san().strip());
        g.setFixes(write(fixes));
        g.setUpdatedAt(clock.instant());
        return draftView(loader.state(id), p, g);
    }

    /** El borrador o la partida publicada de una mesa (solo el organizador). */
    @Transactional(readOnly = true)
    public DraftView draft(UserPrincipal me, long id, int round, int board) {
        tournaments.owned(me, id);
        Pairing p = playedBoard(id, round, board);
        AnnotatedGame g = games.findByPairingId(p.getId())
                .orElseThrow(() -> ApiException.notFound("GAME_NOT_FOUND", "Esa mesa todavía no tiene partida anotada"));
        return draftView(loader.state(id), p, g);
    }

    /** Publica la partida con estas jugadas (las del borrador ya revisado, o cargadas a mano). */
    @Transactional
    public AnnotatedView publish(UserPrincipal me, long id, int round, int board, PublishRequest req) {
        Tournament t = tournaments.owned(me, id);
        Pairing p = playedBoard(id, round, board);
        try {
            SanRules.replay(req.moves());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_MOVES", e.getMessage());
        }
        AnnotatedGame g = games.findByPairingId(p.getId()).orElseGet(() -> {
            AnnotatedGame created = fresh(me, id, round, board, p);
            created.setSource(Source.MANUAL);
            return created;
        });
        g.setMoves(String.join(" ", req.moves().stream().map(m -> SanRules.bare(m.strip())).toList()));
        g.setStatus(Status.PUBLISHED);
        g.setPublishedAt(clock.instant());
        g.setUpdatedAt(clock.instant());
        games.save(g);
        live.changed(id);
        return AnnotatedViews.of(t, loader.state(id), p, g);
    }

    /** Borra la partida anotada de una mesa (el borrador o lo publicado). */
    @Transactional
    public void delete(UserPrincipal me, long id, int round, int board) {
        tournaments.owned(me, id);
        Pairing p = playedBoard(id, round, board);
        games.findByPairingId(p.getId()).ifPresent(g -> {
            games.delete(g);
            if (g.published()) live.changed(id);
        });
    }

    /** La partida publicada de una mesa (pública: para la sala, los apoderados y el perfil). */
    @Transactional(readOnly = true)
    public AnnotatedView published(long id, int round, int board) {
        Pairing p = playedBoard(id, round, board);
        AnnotatedGame g = games.findByPairingId(p.getId()).filter(AnnotatedGame::published)
                .orElseThrow(() -> ApiException.notFound("GAME_NOT_FOUND", "Esa mesa no tiene partida publicada"));
        TournamentState s = loader.state(id);
        return AnnotatedViews.of(s.tournament(), s, p, g);
    }

    /** Las partidas publicadas del torneo, por ronda y mesa. */
    @Transactional(readOnly = true)
    public List<AnnotatedSummary> list(long id) {
        TournamentState s = loader.state(id);
        Map<Long, Registration> regs = AnnotatedViews.byPlayer(s);
        Map<Long, Pairing> boards = AnnotatedViews.byId(s);
        return games.findByTournamentIdAndStatusOrderByRoundNumberAscBoardAsc(id, Status.PUBLISHED).stream()
                .filter(g -> boards.containsKey(g.getPairingId()))
                .map(g -> {
                    Pairing p = boards.get(g.getPairingId());
                    return new AnnotatedSummary(g.getRoundNumber(), g.getBoard(), AnnotatedViews.name(regs.get(p.getWhitePlayerId())),
                            AnnotatedViews.name(regs.get(p.getBlackPlayerId())), AnnotatedViews.resultOf(p.getResult()));
                }).toList();
    }

    // ---------------------------------------------------------------------------------------------------------------

    private Pairing playedBoard(long id, int round, int board) {
        Round r = rounds.findByTournamentIdAndNumber(id, round)
                .orElseThrow(() -> ApiException.notFound("ROUND_NOT_FOUND", "Ronda " + round + " no existe"));
        Pairing p = pairings.findByRoundIdAndBoard(r.getId(), board)
                .orElseThrow(() -> ApiException.notFound("BOARD_NOT_FOUND", "Mesa " + board + " no existe"));
        if (p.getBlackPlayerId() == null) throw ApiException.badRequest("BYE_BOARD", "En un bye no se juega partida");
        return p;
    }

    private static void requireImage(byte[] image, String mediaType) {
        if (image == null || image.length == 0) throw ApiException.badRequest("EMPTY_IMAGE", "Falta la foto de la planilla");
        if (image.length > MAX_IMAGE_BYTES) throw ApiException.badRequest("IMAGE_TOO_LARGE", "La foto pesa más de 8 MB");
        if (mediaType == null || !IMAGE_TYPES.contains(mediaType)) {
            throw ApiException.badRequest("INVALID_IMAGE", "La foto debe ser JPG, PNG o WEBP");
        }
    }

    private AnnotatedGame fresh(UserPrincipal me, long id, int round, int board, Pairing p) {
        AnnotatedGame g = new AnnotatedGame();
        g.setTournamentId(id);
        g.setPairingId(p.getId());
        g.setRoundNumber(round);
        g.setBoard(board);
        g.setCreatedBy(me.playerId());
        g.setCreatedAt(clock.instant());
        return g;
    }

    private DraftView draftView(TournamentState s, Pairing p, AnnotatedGame g) {
        Map<Long, Registration> regs = AnnotatedViews.byPlayer(s);
        // Lo publicado (o cargado a mano) ya está validado; un borrador se valida desde lo leído y lo corregido
        Validation v = g.published() || g.getReadMoves() == null ? ScoresheetValidator.accepted(g.moveList())
                : ScoresheetValidator.validate(read(g.getReadMoves(), READ), read(g.getFixes(), FIXES));
        List<MoveView> moves = v.moves().stream().map(m -> new MoveView(m.index(), m.index() / 2 + 1,
                m.index() % 2 == 0 ? "WHITE" : "BLACK", m.read(), m.san(), m.state())).toList();
        return new DraftView(s.tournament().getId(), g.getRoundNumber(), g.getBoard(), PlayerRef.of(regs.get(p.getWhitePlayerId())),
                PlayerRef.of(regs.get(p.getBlackPlayerId())), AnnotatedViews.resultOf(p.getResult()), g.getStatus(), g.getSource(), moves,
                v.flagged(), v.candidates(), v.sanMoves());
    }

    private <T> T read(String value, TypeReference<T> type) {
        try {
            return json.readValue(value == null ? (type == FIXES ? "{}" : "[]") : value, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Partida anotada con datos ilegibles", e);
        }
    }

    private String write(Object value) {
        try {
            return json.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
