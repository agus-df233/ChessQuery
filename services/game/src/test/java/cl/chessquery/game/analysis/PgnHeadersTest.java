package cl.chessquery.game.analysis;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Lo que se comparte no lleva nombres, aunque el PGN venga mal armado; sí la posición de partida. */
class PgnHeadersTest {

    @Test
    void sacaLosNombresYConservaLaPosicionYLasJugadas() {
        String pgn = """
                [Event "Final escolar"]
                [White "Ana \\"la torre\\" Soto"]
                [Black "Luis"]
                [SetUp "1"]
                [FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]

                1. e4 {buena} (1. e3) *
                """;
        assertThat(PgnHeaders.withoutNames(pgn))
                .isEqualTo("[SetUp \"1\"]\n[FEN \"4k3/8/8/8/8/8/4P3/4K3 w - - 0 1\"]\n\n1. e4 {buena} (1. e3) *\n");
    }

    @Test
    void tampocoSeFiltranConEncabezadosMalCerradosOTrasLasJugadas() {
        assertThat(PgnHeaders.withoutNames("[White \"Ana Soto\n[Black\t\"Luis Paz\"]\r\n\n1. e4 *\n\n  [White \"Otra Persona\"]\n1. d4 *"))
                .doesNotContain("Ana", "Luis", "Otra").contains("1. e4", "1. d4");
    }
}
