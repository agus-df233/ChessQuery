package cl.chessquery.users.interest;

import cl.chessquery.common.api.ApiException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InterestServiceTest {

    private final InterestSignupRepository signups = mock(InterestSignupRepository.class);
    private final InterestService service = new InterestService(signups);

    private static InterestDtos.InterestRequest req(boolean consent, String website) {
        return new InterestDtos.InterestRequest(InterestSignup.Kind.CLUB, "  Club Alfil de Ñuñoa ", " ", " Profe@Club.CL ",
                consent, website);
    }

    @Test
    void guardaElInteresConElCorreoNormalizadoYLaFechaDelConsentimiento() {
        when(signups.findByEmailAndKind("profe@club.cl", InterestSignup.Kind.CLUB)).thenReturn(Optional.empty());

        assertThat(service.register(req(true, null))).isTrue();

        ArgumentCaptor<InterestSignup> saved = ArgumentCaptor.forClass(InterestSignup.class);
        verify(signups).save(saved.capture());
        assertThat(saved.getValue().getEmail()).isEqualTo("profe@club.cl");
        assertThat(saved.getValue().getOrganizationName()).isEqualTo("Club Alfil de Ñuñoa");
        assertThat(saved.getValue().getCommune()).isNull();
        assertThat(saved.getValue().getConsentAt()).isNotNull();
    }

    @Test
    void repetirElEnvioActualizaLaMismaFila() {
        InterestSignup existing = new InterestSignup();
        existing.setId(7L);
        when(signups.findByEmailAndKind("profe@club.cl", InterestSignup.Kind.CLUB)).thenReturn(Optional.of(existing));

        service.register(req(true, ""));

        verify(signups).save(existing);
        assertThat(existing.getOrganizationName()).isEqualTo("Club Alfil de Ñuñoa");
    }

    @Test
    void sinConsentimientoNoGuardaNada() {
        assertThatThrownBy(() -> service.register(req(false, null)))
                .isInstanceOf(ApiException.class).hasMessageContaining("aceptes");
        verify(signups, never()).save(any());
    }

    @Test
    void laTrampaParaBotsLlenaSeIgnoraSinGuardar() {
        assertThat(service.register(req(true, "https://spam.example"))).isFalse();
        verifyNoInteractions(signups);
    }

    @Test
    void laEntidadMarcaLasFechasAlGuardarYAlActualizar() {
        InterestSignup s = new InterestSignup();
        s.onCreate();
        assertThat(s.getCreatedAt()).isNotNull();
        assertThat(s.getUpdatedAt()).isNotNull();
        s.setUpdatedAt(null);
        s.onUpdate();
        assertThat(s.getUpdatedAt()).isNotNull();
    }

    @Test
    void quitaCaracteresDeControlYRechazaUnNombreQueQuedaVacio() {
        assertThat(InterestService.clean("Club\nAlfil\t de\u0000 Ñuñoa ")).isEqualTo("Club Alfil de Ñuñoa");
        assertThat(InterestService.clean(null)).isNull();
        InterestDtos.InterestRequest soloControl = new InterestDtos.InterestRequest(InterestSignup.Kind.SCHOOL, "\n\t",
                null, "a@b.cl", true, null);
        assertThatThrownBy(() -> service.register(soloControl)).isInstanceOf(ApiException.class);
        verify(signups, never()).save(any());
    }
}
