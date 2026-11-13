package cl.chessquery.tournament.scoresheet;

import cl.chessquery.tournament.scoresheet.ScoresheetValidator.State;
import cl.chessquery.tournament.scoresheet.ScoresheetValidator.Validation;
import io.github.wolfraam.chessgame.pgn.PGNTag;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Notación de planillas y validación contra las reglas (ADR-0003), sin base de datos ni proveedor. */
class ScoresheetValidatorTest {

    @Test
    void laNotacionEspanolaYLasVariantesDeLaPlanillaSePasanASan() {
        assertThat(SanRules.normalize("Cf3")).isEqualTo("Nf3");
        assertThat(SanRules.normalize(" Ax c6 ")).isEqualTo("Bxc6");
        assertThat(SanRules.normalize("T:e8+")).isEqualTo("Rxe8");
        assertThat(SanRules.normalize("Rg1")).isEqualTo("Kg1");
        assertThat(SanRules.normalize("Dd1!?")).isEqualTo("Qd1");
        assertThat(SanRules.normalize("e8=D#")).isEqualTo("e8=Q");
        assertThat(SanRules.normalize("Pe4")).isEqualTo("e4");
        assertThat(SanRules.normalize("0-0")).isEqualTo("O-O");
        assertThat(SanRules.normalize("o-o-o")).isEqualTo("O-O-O");
        assertThat(SanRules.normalize("000")).isEqualTo("O-O-O");
        assertThat(SanRules.normalize(null)).isEmpty();
        assertThat(SanRules.spanish("Nbd7")).isEqualTo("Cbd7");
        assertThat(SanRules.spanish("exd8=Q+")).isEqualTo("exd8=D+");
    }

    @Test
    void loLegalPasaUnaLetraConfundidaSeCorrigeSolaYLoDudosoSeDetiene() {
        Validation v = ScoresheetValidator.validate(List.of("e4", "e5", "Cf3", "Gc6", "A4", "Cf6"), Map.of());
        assertThat(v.moves()).extracting(ScoresheetValidator.Checked::state)
                .containsExactly(State.OK, State.OK, State.OK, State.CORRECTED, State.FLAGGED, State.PENDING);
        assertThat(v.moves().get(3).san()).isEqualTo("Nc6");
        assertThat(v.flagged()).isEqualTo(4);
        assertThat(v.complete()).isFalse();
        assertThat(v.candidates()).hasSizeBetween(1, 4);
        assertThat(v.sanMoves()).containsExactly("e4", "e5", "Nf3", "Nc6");

        // El árbitro elige Ab5 (en inglés: Bb5) y sigue; una elección ilegal vuelve a quedar marcada
        Validation fixed = ScoresheetValidator.validate(List.of("e4", "e5", "Cf3", "Gc6", "A4", "Cf6"), Map.of(4, "Bb5"));
        assertThat(fixed.complete()).isTrue();
        assertThat(fixed.moves().get(4).state()).isEqualTo(State.FIXED);
        assertThat(fixed.sanMoves()).endsWith("Bb5", "Nf6");
        Validation wrong = ScoresheetValidator.validate(List.of("e4", "e5"), Map.of(1, "Ke2"));
        assertThat(wrong.flagged()).isEqualTo(1);
        assertThat(wrong.candidates()).isNotEmpty();
    }

    @Test
    void laLecturaTerminaEnLaPrimeraJugadaVaciaYLoAceptadoNoSeRevalida() {
        Validation v = ScoresheetValidator.validate(java.util.Arrays.asList("d4", "", "c4"), Map.of());
        assertThat(v.moves()).hasSize(1);
        assertThat(ScoresheetValidator.validate(java.util.Arrays.asList("d4", null), Map.of()).moves()).hasSize(1);
        Validation accepted = ScoresheetValidator.accepted(List.of("d4", "Nf6"));
        assertThat(accepted.complete()).isTrue();
        assertThat(accepted.moves()).allMatch(m -> m.state() == State.OK);
    }

    @Test
    void laDistanciaPremiaLasConfusionesTipicasYLaCapturaOlvidada() {
        assertThat(ScoresheetValidator.distance("Nf3", "Nf3")).isZero();
        assertThat(ScoresheetValidator.distance("Gf3", "Nf3")).isEqualTo(0.5);
        assertThat(ScoresheetValidator.distance("Nf3", "Nxf3")).isEqualTo(0.3);
        assertThat(ScoresheetValidator.distance("e4", "d5")).isEqualTo(2.0);
        assertThat(ScoresheetValidator.distance("", "e4")).isEqualTo(2.0);
    }

    @Test
    void laPartidaSeReproduceYSeExportaEnPgn() {
        String pgn = SanRules.pgn(List.of("e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7"),
                new java.util.EnumMap<>(Map.of(PGNTag.WHITE, "Ana", PGNTag.RESULT, "1-0")));
        assertThat(pgn).contains("[White \"Ana\"]").contains("4. Qxf7#");
        assertThatThrownBy(() -> SanRules.replay(List.of("e4", "e4"))).isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Jugada ilegal: e4");
        assertThat(Planilla.class).isNotNull();
        assertThat(new Planilla(null, null, null, null).halfMoves()).isEmpty();
        assertThat(new Planilla("a", "b", "1-0", List.of(new Planilla.Jugada(1, "e4", null))).halfMoves()).containsExactly("e4");
    }
}
