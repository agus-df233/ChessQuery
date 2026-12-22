package cl.chessquery.game.analysis;

import java.util.regex.Pattern;

/** Encabezados de un PGN al compartirlo: solo quedan los de la posición de partida. */
final class PgnHeaders {

    /** Una línea que empieza como encabezado ({@code [White "…}), bien cerrada o no, salvo FEN y SetUp. */
    private static final Pattern IDENTIFYING = Pattern.compile("(?m)^[ \\t]*\\[(?!(?:FEN|SetUp)\\s)\\w+\\s+\"[^\\n]*\\n?");

    private PgnHeaders() {}

    /**
     * Saca White, Black, Event, Site y todo lo que pueda identificar a alguien: se conservan únicamente FEN y SetUp,
     * sin los cuales no se podrían reproducir las jugadas.
     */
    static String withoutNames(String pgn) {
        return IDENTIFYING.matcher(pgn).replaceAll("").strip() + "\n";
    }
}
