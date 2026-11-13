package cl.chessquery.tournament.scoresheet;

import cl.chessquery.tournament.TournamentState;
import cl.chessquery.tournament.api.TournamentDtos.PlayerRef;
import cl.chessquery.tournament.domain.Pairing;
import cl.chessquery.tournament.domain.Registration;
import cl.chessquery.tournament.domain.Result;
import cl.chessquery.tournament.domain.Tournament;
import cl.chessquery.tournament.scoresheet.AnnotatedGame.Status;
import cl.chessquery.tournament.scoresheet.ScoresheetDtos.AnnotatedView;
import io.github.wolfraam.chessgame.pgn.PGNTag;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Cómo se ve una partida anotada publicada (con su PGN) a partir del estado del torneo. Sin dependencias de servicios:
 * la usan las partidas anotadas y la vista en vivo del torneo (la partida destacada de la pantalla de la sala).
 */
public final class AnnotatedViews {

    private static final DateTimeFormatter PGN_DATE = DateTimeFormatter.ofPattern("yyyy.MM.dd").withZone(ZoneId.of("America/Santiago"));

    private AnnotatedViews() {}

    /** La última partida publicada: la pantalla de la sala la reproduce como partida destacada. */
    public static Optional<AnnotatedView> featured(AnnotatedGame.Repository games, TournamentState s) {
        Map<Long, Pairing> boards = byId(s);
        return games.findFirstByTournamentIdAndStatusOrderByPublishedAtDesc(s.tournament().getId(), Status.PUBLISHED)
                .filter(g -> boards.containsKey(g.getPairingId()))
                .map(g -> of(s.tournament(), s, boards.get(g.getPairingId()), g));
    }

    public static AnnotatedView of(Tournament t, TournamentState s, Pairing p, AnnotatedGame g) {
        Map<Long, Registration> regs = byPlayer(s);
        PlayerRef white = PlayerRef.of(regs.get(p.getWhitePlayerId()));
        PlayerRef black = PlayerRef.of(regs.get(p.getBlackPlayerId()));
        Map<PGNTag, String> tags = new EnumMap<>(PGNTag.class);
        tags.put(PGNTag.EVENT, t.getName());
        tags.put(PGNTag.SITE, t.getCity() == null ? "ChessQuery" : t.getCity());
        tags.put(PGNTag.DATE, g.getPublishedAt() == null ? null : PGN_DATE.format(g.getPublishedAt()));
        tags.put(PGNTag.ROUND, String.valueOf(g.getRoundNumber()));
        tags.put(PGNTag.WHITE, white == null ? null : white.name());
        tags.put(PGNTag.BLACK, black == null ? null : black.name());
        tags.put(PGNTag.RESULT, pgnResult(p.getResult()));
        return new AnnotatedView(t.getId(), g.getRoundNumber(), g.getBoard(), white, black, resultOf(p.getResult()), g.moveList(),
                SanRules.pgn(g.moveList(), tags), g.getPublishedAt());
    }

    static Map<Long, Registration> byPlayer(TournamentState s) {
        Map<Long, Registration> regs = new HashMap<>();
        s.registrations().forEach(r -> regs.put(r.getPlayerId(), r));
        return regs;
    }

    static Map<Long, Pairing> byId(TournamentState s) {
        Map<Long, Pairing> boards = new HashMap<>();
        s.allPairings().forEach(p -> boards.put(p.getId(), p));
        return boards;
    }

    static String name(Registration r) {
        return r == null ? null : r.getFirstName() + " " + r.getLastName();
    }

    static String resultOf(Result r) {
        return r == null ? null : r.label();
    }

    /** Resultado para el encabezado del PGN: 1-0, 0-1, 1/2-1/2 o * (sin resultado o no presentación doble). */
    static String pgnResult(Result r) {
        if (r == null || r == Result.DOUBLE_FORFEIT || r == Result.BYE) return "*";
        return switch (r) {
            case WHITE_WINS, WHITE_FORFEIT_WIN -> "1-0";
            case BLACK_WINS, BLACK_FORFEIT_WIN -> "0-1";
            default -> "1/2-1/2";
        };
    }

}
