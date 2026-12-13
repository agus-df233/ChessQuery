package cl.chessquery.users.interest;

import cl.chessquery.common.events.EventPublisher;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Formulario de interés de la portada contra PostgreSQL real: sin login, con consentimiento y sin duplicar. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class InterestIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean EventPublisher events;

    @Autowired MockMvc mvc;
    @Autowired InterestSignupRepository signups;

    private static String body(String email, boolean consent) {
        return """
                {"kind":"CLUB","organizationName":"Club Alfil","commune":"Ñuñoa","email":"%s","consent":%s}
                """.formatted(email, consent);
    }

    @Test
    void sinLoginGuardaUnaSolaFilaPorCorreoAunqueSeRepitaElEnvio() throws Exception {
        mvc.perform(post("/api/public/interest").contentType(MediaType.APPLICATION_JSON).content(body("Club@Alfil.cl", true)))
                .andExpect(status().isAccepted());
        mvc.perform(post("/api/public/interest").contentType(MediaType.APPLICATION_JSON).content(body("club@alfil.cl", true)))
                .andExpect(status().isAccepted());

        assertThat(signups.findByEmailAndKind("club@alfil.cl", InterestSignup.Kind.CLUB)).isPresent();
        assertThat(signups.findAll().stream().filter(s -> s.getEmail().equals("club@alfil.cl"))).hasSize(1);
    }

    @Test
    void sinConsentimientoOConCorreoInvalidoResponde400ConElFormatoDeErrores() throws Exception {
        mvc.perform(post("/api/public/interest").contentType(MediaType.APPLICATION_JSON).content(body("otro@club.cl", false)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"))
                .andExpect(jsonPath("$.timestamp").exists());
        mvc.perform(post("/api/public/interest").contentType(MediaType.APPLICATION_JSON).content(body("no-es-correo", true)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
    }
}
