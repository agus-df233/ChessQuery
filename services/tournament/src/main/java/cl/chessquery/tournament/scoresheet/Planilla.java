package cl.chessquery.tournament.scoresheet;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/**
 * Lo que el modelo de visión lee de una planilla (salida estructurada, ADR-0003). Tal como está escrito: la notación
 * se valida y se corrige después, contra las reglas ({@link ScoresheetValidator}).
 */
public record Planilla(
        @JsonPropertyDescription("Nombre de quien juega con blancas, tal como está escrito; vacío si no se lee")
        String blancas,
        @JsonPropertyDescription("Nombre de quien juega con negras, tal como está escrito; vacío si no se lee")
        String negras,
        @JsonPropertyDescription("Resultado anotado: 1-0, 0-1, 1/2-1/2 o vacío si no está")
        String resultado,
        @JsonPropertyDescription("Las jugadas en orden, una fila por número de jugada")
        List<Jugada> jugadas) {

    public record Jugada(
            @JsonPropertyDescription("Número de la jugada (1, 2, 3...)")
            int numero,
            @JsonPropertyDescription("Jugada de las blancas tal como está escrita, en notación española (R D T A C), sin corregirla")
            String blancas,
            @JsonPropertyDescription("Jugada de las negras tal como está escrita; vacío si no hay")
            String negras) {}

    /** Las medias jugadas en orden (blancas, negras, blancas…), cortando en la primera vacía. */
    public List<String> halfMoves() {
        List<String> out = new java.util.ArrayList<>();
        for (Jugada j : jugadas == null ? List.<Jugada>of() : jugadas) {
            out.add(j.blancas() == null ? "" : j.blancas().strip());
            out.add(j.negras() == null ? "" : j.negras().strip());
        }
        int end = out.indexOf("");
        return end < 0 ? out : out.subList(0, end);
    }
}
