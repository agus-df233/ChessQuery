package cl.chessquery.tournament.scoresheet;

import io.github.wolfraam.chessgame.ChessGame;
import io.github.wolfraam.chessgame.move.Move;
import io.github.wolfraam.chessgame.notation.NotationType;
import io.github.wolfraam.chessgame.pgn.PGNExporter;
import io.github.wolfraam.chessgame.pgn.PGNTag;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Reglas del ajedrez para las partidas anotadas (librería {@code chessgame}, MIT, la misma de game): jugadas legales en
 * SAN, la notación de una planilla pasada a SAN y el PGN de la partida.
 */
public final class SanRules {

    private static final Pattern CASTLE_LONG = Pattern.compile("^[0O]-?[0O]-?[0O]$");
    private static final Pattern CASTLE_SHORT = Pattern.compile("^[0O]-?[0O]$");
    /** Letras de pieza en español (planillas chilenas) → inglés: Rey, Dama, Torre, Alfil, Caballo. */
    private static final Map<Character, Character> SPANISH = Map.of('R', 'K', 'D', 'Q', 'T', 'R', 'A', 'B', 'C', 'N');

    private SanRules() {}

    /** Jugadas legales de la posición, en SAN sin {@code +}/{@code #}, con la jugada de la librería. */
    public static Map<String, Move> legal(ChessGame game) {
        Map<String, Move> moves = new LinkedHashMap<>();
        for (Move m : game.getLegalMoves()) moves.put(bare(game.getNotation(NotationType.SAN, m)), m);
        return moves;
    }

    /** SAN sin jaque ni mate ({@code Nf3+} → {@code Nf3}): la planilla a veces los omite o los pone de más. */
    public static String bare(String san) {
        return san.replace("+", "").replace("#", "");
    }

    /**
     * Lo escrito en la planilla, como SAN en inglés: sin espacios ni signos de valoración, enroques con cero u «O»,
     * captura con «:» o «x», y piezas en español (C = caballo, A = alfil, T = torre, D = dama, R = rey; «P» de peón se
     * quita). Vacío si no hay nada escrito.
     */
    public static String normalize(String written) {
        if (written == null) return "";
        String s = written.strip().replaceAll("[\\s!?]", "").replace(':', 'x').replace("e.p.", "").replace("ep", "");
        s = bare(s);
        if (CASTLE_LONG.matcher(s.toUpperCase()).matches()) return "O-O-O";
        if (CASTLE_SHORT.matcher(s.toUpperCase()).matches()) return "O-O";
        return translatePieces(s);
    }

    private static String translatePieces(String s) {
        StringBuilder out = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            boolean piecePosition = i == 0 || s.charAt(i - 1) == '=';
            if (piecePosition && c == 'P') continue;
            out.append(piecePosition && SPANISH.containsKey(c) ? SPANISH.get(c) : c);
        }
        return out.toString();
    }

    /** SAN en inglés → español, para mostrar ({@code Nf3} → {@code Cf3}). */
    public static String spanish(String san) {
        StringBuilder out = new StringBuilder(san.length());
        for (char c : san.toCharArray()) {
            out.append(switch (c) {
                case 'K' -> 'R';
                case 'Q' -> 'D';
                case 'R' -> 'T';
                case 'B' -> 'A';
                case 'N' -> 'C';
                default -> c;
            });
        }
        return out.toString();
    }

    /** Reproduce una partida en SAN desde la posición inicial. Lanza {@link IllegalArgumentException} si una no es legal. */
    public static ChessGame replay(List<String> sanMoves) {
        ChessGame game = new ChessGame();
        for (String san : sanMoves) {
            Move move = legal(game).get(bare(san == null ? "" : san.strip()));
            if (move == null) throw new IllegalArgumentException("Jugada ilegal: " + san);
            game.playMove(move);
        }
        return game;
    }

    /** PGN de la partida con sus encabezados (los null se omiten). */
    public static String pgn(List<String> sanMoves, Map<PGNTag, String> tags) {
        ChessGame game = replay(sanMoves);
        tags.forEach((tag, value) -> { if (value != null) game.getPGNData().setPGNTag(tag, value); });
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        new PGNExporter(out).write(game);
        return out.toString(StandardCharsets.UTF_8);
    }
}
