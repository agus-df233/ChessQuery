package cl.chessquery.tournament.scoresheet;

import io.github.wolfraam.chessgame.ChessGame;
import io.github.wolfraam.chessgame.move.Move;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Valida lo leído de una planilla contra las reglas, jugada por jugada (ADR-0003). Nunca se confía en la lectura:
 * <ul>
 *   <li>Si lo escrito (pasado a SAN) es una jugada legal, se acepta ({@link State#OK}).</li>
 *   <li>Si no, se ordenan las jugadas legales por parecido. Con un candidato claro se corrige sola
 *       ({@link State#CORRECTED}); si no, queda {@link State#FLAGGED} con los candidatos y la validación se detiene:
 *       las jugadas siguientes dependen de esta ({@link State#PENDING}).</li>
 *   <li>Lo que eligió el árbitro ({@code fixes}: índice → SAN) manda sobre lo leído.</li>
 * </ul>
 * La lectura termina en la primera media jugada vacía (la partida terminó ahí).
 */
public final class ScoresheetValidator {

    public enum State { OK, CORRECTED, FIXED, FLAGGED, PENDING }

    /** Una media jugada: lo que decía la planilla y la jugada que quedó (null si está marcada o pendiente). */
    public record Checked(int index, String read, String san, State state) {}

    /** Resultado: las jugadas, cuál quedó marcada (o null) y sus candidatos, y las jugadas válidas hasta ahí. */
    public record Validation(List<Checked> moves, Integer flagged, List<String> candidates, List<String> sanMoves) {
        public boolean complete() { return flagged == null; }
    }

    static final int MAX_CANDIDATES = 4;
    /** Distancia máxima para corregir sola, y ventaja mínima sobre el segundo candidato. */
    static final double AUTO_MAX = 1.0;
    static final double AUTO_MARGIN = 0.5;

    /** Letras que se confunden al escribir a mano (cuesta media sustitución cambiar una por otra). */
    private static final Set<String> CONFUSABLE = Set.of("NG", "GN", "5S", "S5", "b6", "6b", "QO", "OQ", "1l", "l1",
            "17", "71", "g9", "9g", "a4", "4a", "BR", "RB", "KR", "RK", "c4", "4c");

    private ScoresheetValidator() {}

    public static Validation validate(List<String> read, Map<Integer, String> fixes) {
        ChessGame game = new ChessGame();
        List<Checked> out = new ArrayList<>();
        List<String> san = new ArrayList<>();
        int end = endOf(read);
        for (int i = 0; i < end; i++) {
            Step step = step(game, read.get(i), fixes.get(i));
            if (step.move == null) {
                out.add(new Checked(i, read.get(i), null, State.FLAGGED));
                for (int j = i + 1; j < end; j++) out.add(new Checked(j, read.get(j), null, State.PENDING));
                return new Validation(out, i, step.candidates, san);
            }
            String played = SanRules.bare(step.san);
            game.playMove(step.move);
            san.add(played);
            out.add(new Checked(i, read.get(i), played, step.state));
        }
        return new Validation(out, null, List.of(), san);
    }

    /** Jugadas ya aceptadas (publicadas o cargadas a mano, en SAN): todas {@link State#OK}. */
    public static Validation accepted(List<String> san) {
        List<Checked> out = new ArrayList<>();
        for (int i = 0; i < san.size(); i++) out.add(new Checked(i, san.get(i), san.get(i), State.OK));
        return new Validation(out, null, List.of(), san);
    }

    private record Step(Move move, String san, State state, List<String> candidates) {}

    private static int endOf(List<String> read) {
        for (int i = 0; i < read.size(); i++) if (read.get(i) == null || read.get(i).isBlank()) return i;
        return read.size();
    }

    private static Step step(ChessGame game, String written, String fix) {
        Map<String, Move> legal = SanRules.legal(game);
        if (fix != null) {
            Move fixed = legal.get(SanRules.bare(fix.strip()));
            return fixed != null ? new Step(fixed, fix.strip(), State.FIXED, List.of()) : flagged(legal, fix);
        }
        String normalized = SanRules.normalize(written);
        Move exact = legal.get(normalized);
        if (exact != null) return new Step(exact, normalized, State.OK, List.of());
        return guess(legal, normalized);
    }

    private static Step guess(Map<String, Move> legal, String normalized) {
        List<Map.Entry<String, Double>> ranked = rank(legal.keySet(), normalized);
        boolean clear = !ranked.isEmpty() && ranked.get(0).getValue() <= AUTO_MAX
                && (ranked.size() == 1 || ranked.get(1).getValue() - ranked.get(0).getValue() >= AUTO_MARGIN);
        if (clear) {
            String best = ranked.get(0).getKey();
            return new Step(legal.get(best), best, State.CORRECTED, List.of());
        }
        return new Step(null, null, State.FLAGGED, top(ranked));
    }

    private static Step flagged(Map<String, Move> legal, String written) {
        return new Step(null, null, State.FLAGGED, top(rank(legal.keySet(), SanRules.normalize(written))));
    }

    private static List<String> top(List<Map.Entry<String, Double>> ranked) {
        return ranked.stream().limit(MAX_CANDIDATES).map(Map.Entry::getKey).toList();
    }

    static List<Map.Entry<String, Double>> rank(Set<String> legal, String normalized) {
        return legal.stream().map(s -> Map.entry(s, distance(normalized, s)))
                .sorted(Comparator.<Map.Entry<String, Double>>comparingDouble(Map.Entry::getValue).thenComparing(Map.Entry::getKey))
                .toList();
    }

    /**
     * Distancia de edición con costos pensados para planillas: confundir letras parecidas cuesta 0,5 y olvidar o
     * agregar la «x» de captura, 0,3. Lo demás cuesta 1.
     */
    static double distance(String a, String b) {
        double[] prev = new double[b.length() + 1];
        double[] cur = new double[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) prev[j] = insertCost(b, j);
        for (int i = 1; i <= a.length(); i++) {
            cur[0] = prev[0] + gapCost(a.charAt(i - 1));
            for (int j = 1; j <= b.length(); j++) {
                double sub = prev[j - 1] + substitution(a.charAt(i - 1), b.charAt(j - 1));
                cur[j] = Math.min(sub, Math.min(prev[j] + gapCost(a.charAt(i - 1)), cur[j - 1] + gapCost(b.charAt(j - 1))));
            }
            double[] swap = prev;
            prev = cur;
            cur = swap;
        }
        return prev[b.length()];
    }

    private static double insertCost(String b, int upto) {
        double cost = 0;
        for (int k = 0; k < upto; k++) cost += gapCost(b.charAt(k));
        return cost;
    }

    private static double gapCost(char c) {
        return c == 'x' ? 0.3 : 1.0;
    }

    private static double substitution(char a, char b) {
        if (a == b) return 0;
        return CONFUSABLE.contains("" + a + b) ? 0.5 : 1.0;
    }
}
