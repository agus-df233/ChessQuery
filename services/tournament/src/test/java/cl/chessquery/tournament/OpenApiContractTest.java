package cl.chessquery.tournament;

import cl.chessquery.common.api.OpenApiContract;
import cl.chessquery.common.events.EventPublisher;
import cl.chessquery.tournament.users.UsersClient;
import cl.chessquery.auth.PlayerIdentityResolver;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Contrato OpenAPI de tournament (Swagger): seguridad y errores comunes en cada operación, y coincidencia con la instantánea
 * versionada en docs/api/tournament.openapi.json (regenerar con -Dopenapi.update=true si el cambio es intencional).
 */
@SpringBootTest(properties = {"springdoc.api-docs.enabled=true", "spring.application.name=tournament"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class OpenApiContractTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean EventPublisher events;
    @MockitoBean UsersClient users;
    @MockitoBean PlayerIdentityResolver identity;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test
    void elContratoPublicadoCumpleLasReglasYCoincideConLaInstantanea() throws Exception {
        String docs = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        OpenApiContract.verify("tournament", docs, json);
    }
}
