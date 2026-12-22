package cl.chessquery.game;

import cl.chessquery.auth.PlayerIdentityResolver;
import cl.chessquery.auth.PlayerIdentityResolver.ResolvedIdentity;
import cl.chessquery.common.events.ChessEvent;
import cl.chessquery.common.events.EventPublisher;
import cl.chessquery.game.analysis.AnalysisRepository;
import cl.chessquery.game.events.PlayerAccountConsumer;
import cl.chessquery.game.users.UsersClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;


import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Análisis guardados contra PostgreSQL real: cada uno ve solo los suyos, el enlace se crea y se revoca sin mostrar
 * nombres, hay topes de cantidad y tamaño, y se borran con la cuenta o siguen al perfil que queda.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class AnalysisIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean EventPublisher events;
    @MockitoBean UsersClient users;
    @MockitoBean PlayerIdentityResolver identity;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired AnalysisRepository analyses;
    @Autowired PlayerAccountConsumer consumer;

    static final long ANA = 1, LUIS = 2;
    static final String API = "/api/games/analyses";
    static final String PGN = "[White \"Ana Soto\"]\n[Black \"Luis Paz\"]\n\n1. e4 e5 (1... c5 {Siciliana}) 2. Nf3 *\n";

    @BeforeEach
    void mocks() {
        analyses.deleteAll();
        when(identity.resolve(anyString(), anyMap())).thenAnswer(inv ->
                new ResolvedIdentity(Long.parseLong(inv.getArgument(0, String.class).substring(4)), null));
    }

    static MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder b, long playerId) {
        return b.with(jwt().jwt(j -> j.subject("sub-" + playerId)));
    }

    private MockHttpServletRequestBuilder with(MockHttpServletRequestBuilder b, String title, String pgn) throws Exception {
        return b.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("title", title, "pgn", pgn)));
    }

    private JsonNode body(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private long save(long player, String title) throws Exception {
        return body(mvc.perform(as(with(post(API), title, PGN), player)).andExpect(status().isCreated())).get("id").asLong();
    }

    private static ChessEvent event(String type, Map<String, Object> payload) {
        return ChessEvent.of(type, payload);
    }

    @Test
    void seGuardaSeEditaSeListaSeDescargaYSeBorra() throws Exception {
        long id = save(ANA, "  Italiana  ");
        mvc.perform(as(get(API), ANA)).andExpect(jsonPath("$.length()").value(1))
           .andExpect(jsonPath("$[0].title").value("Italiana"))
           .andExpect(jsonPath("$[0].pgn").doesNotExist()) // la lista no trae las jugadas
           .andExpect(jsonPath("$[0].shareToken").isEmpty());
        mvc.perform(as(get(API + "/" + id), ANA)).andExpect(jsonPath("$.pgn").value(PGN));

        mvc.perform(as(with(put(API + "/" + id), "Siciliana", "1. e4 c5 *"), ANA)).andExpect(status().isOk())
           .andExpect(jsonPath("$.title").value("Siciliana")).andExpect(jsonPath("$.pgn").value("1. e4 c5 *"));
        save(ANA, "Otra");
        String all = mvc.perform(as(get(API + "/export"), ANA)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(all).contains("1. e4 c5 *", "1. e4 e5");

        mvc.perform(as(delete(API + "/" + id), ANA)).andExpect(status().isNoContent());
        mvc.perform(as(get(API + "/" + id), ANA)).andExpect(status().isNotFound());
    }

    @Test
    void sinSesionNoSeEntraYLoAjenoNoExiste() throws Exception {
        long id = save(ANA, "Privado");
        mvc.perform(get(API)).andExpect(status().isUnauthorized());
        mvc.perform(with(post(API), "x", PGN)).andExpect(status().isUnauthorized());
        for (MockHttpServletRequestBuilder intento : new MockHttpServletRequestBuilder[] {
                get(API + "/" + id), delete(API + "/" + id), with(put(API + "/" + id), "robado", PGN),
                post(API + "/" + id + "/share"), delete(API + "/" + id + "/share")}) {
            mvc.perform(as(intento, LUIS)).andExpect(status().isNotFound()).andExpect(jsonPath("$.error").value("ANALYSIS_NOT_FOUND"));
        }
        mvc.perform(as(get(API), LUIS)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(as(get(API + "/" + id), ANA)).andExpect(jsonPath("$.title").value("Privado"));
    }

    @Test
    void elEnlaceNoMuestraDuenoNiNombresYAlRevocarloDejaDeServir() throws Exception {
        long id = save(ANA, "Partida contra Luis Paz");
        String token = body(mvc.perform(as(post(API + "/" + id + "/share"), ANA)).andExpect(status().isOk())).get("shareToken").asText();
        assertThat(token).hasSize(22).matches("[A-Za-z0-9_-]+"); // 128 bits en base64url
        mvc.perform(as(post(API + "/" + id + "/share"), ANA)).andExpect(jsonPath("$.shareToken").value(token));

        String shared = mvc.perform(get("/api/public/games/analyses/" + token)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)).andReturn().getResponse().getContentAsString();
        assertThat(shared).contains("Siciliana").doesNotContain("Ana", "Luis");

        mvc.perform(as(delete(API + "/" + id + "/share"), ANA)).andExpect(jsonPath("$.shareToken").isEmpty());
        mvc.perform(get("/api/public/games/analyses/" + token)).andExpect(status().isNotFound());
        mvc.perform(as(post(API + "/" + id + "/share"), ANA)).andExpect(jsonPath("$.shareToken").value(not(token)));
    }

    @Test
    void hayTopesDeTamanoYCantidadYSeValidanLosDatos() throws Exception {
        String big = "á".repeat(60_000); // menos de 100.000 letras, pero más de 100 KB
        mvc.perform(as(with(post(API), "x", big), ANA)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("PGN_TOO_LARGE"));
        mvc.perform(as(with(post(API), "x", "e".repeat(200_000)), ANA)).andExpect(status().isBadRequest());
        mvc.perform(as(with(post(API), " ", PGN), ANA)).andExpect(status().isBadRequest());
        mvc.perform(as(with(post(API), "x".repeat(121), PGN), ANA)).andExpect(status().isBadRequest());
        mvc.perform(as(with(post(API), "x", "1. e4\0"), ANA)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID_PGN"));
        for (int i = 0; i < 100; i++) save(ANA, "n.º " + i);
        mvc.perform(as(with(post(API), "uno más", PGN), ANA)).andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("TOO_MANY_ANALYSES"));
        save(LUIS, "el tope es por persona");
    }

    @Test
    void seBorranConLaCuentaYSiguenAlPerfilQueQueda() throws Exception {
        save(ANA, "De Ana");
        save(LUIS, "De Luis");
        consumer.onAccountChange(event("player.deleted", Map.of("playerId", ANA)));
        assertThat(analyses.countByOwnerId(ANA)).isZero();
        assertThat(analyses.countByOwnerId(LUIS)).isEqualTo(1);

        ChessEvent merged = event("player.merged", Map.of("fromPlayerId", LUIS, "intoPlayerId", ANA));
        consumer.onAccountChange(merged);
        assertThat(analyses.countByOwnerId(ANA)).isEqualTo(1);
        // SQS puede entregarlo dos veces: la segunda no toca nada, aunque Luis tenga análisis nuevos
        save(LUIS, "Nuevo de Luis");
        consumer.onAccountChange(merged);
        assertThat(analyses.countByOwnerId(LUIS)).isEqualTo(1);

        // Eventos de otro tipo o incompletos no borran nada
        consumer.onAccountChange(event("player.updated", Map.of("playerId", ANA)));
        consumer.onAccountChange(event("player.deleted", Map.of()));
        consumer.onAccountChange(event("player.merged", Map.of("fromPlayerId", ANA)));
        assertThat(analyses.count()).isEqualTo(2);
    }
}
