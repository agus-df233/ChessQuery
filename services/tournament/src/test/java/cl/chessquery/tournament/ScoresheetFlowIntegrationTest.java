package cl.chessquery.tournament;

import cl.chessquery.auth.PlayerIdentityResolver;
import cl.chessquery.auth.PlayerIdentityResolver.ResolvedIdentity;
import cl.chessquery.common.events.EventPublisher;
import cl.chessquery.tournament.scoresheet.Planilla;
import cl.chessquery.tournament.scoresheet.Planilla.Jugada;
import cl.chessquery.tournament.scoresheet.ScoresheetReader;
import cl.chessquery.tournament.users.UsersClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.Collection;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Partidas anotadas de punta a punta contra PostgreSQL real (ADR-0003). El lector de planillas está simulado, sin
 * llamar a ningún proveedor. El flujo:
 * <ol>
 *   <li>El organizador sube la foto de una mesa.</li>
 *   <li>La validación acepta lo legal, corrige sola una letra confundida y se detiene en una jugada dudosa.</li>
 *   <li>El organizador elige el candidato y publica.</li>
 *   <li>La partida aparece en la vista pública y como destacada en la pantalla de la sala.</li>
 * </ol>
 * También los abusos y la carga manual.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class ScoresheetFlowIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean EventPublisher events;
    @MockitoBean UsersClient users;
    @MockitoBean PlayerIdentityResolver identity;
    @MockitoBean ScoresheetReader reader;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    static final long ORGANIZER = 1, OTHER = 2, ORG_ID = 10;
    static final MockMultipartFile PHOTO = new MockMultipartFile("photo", "planilla.jpg", "image/jpeg", new byte[] {1, 2, 3});

    /** Mate del pastor como lo escribió alguien a mano: «A4» no se entiende y «Gf6» es un Cf6 mal escrito. */
    static final Planilla PASTOR = new Planilla("Jugador12 Apellido12", "Jugador11 Apellido11", "1-0", List.of(
            new Jugada(1, "e4", "e5"), new Jugada(2, "A4", "Cc6"), new Jugada(3, "Dh5", "Gf6"), new Jugada(4, "Dxf7++", "")));

    @BeforeEach
    void mocks() {
        when(identity.resolve(anyString(), anyMap())).thenAnswer(inv -> {
            long id = Long.parseLong(inv.getArgument(0, String.class).substring(4));
            return new ResolvedIdentity(id, id == ORGANIZER ? Long.valueOf(ORG_ID) : id == OTHER ? Long.valueOf(99) : null);
        });
        when(users.planOf(anyLong())).thenReturn(new UsersClient.PlanInfo(ORG_ID, "FREE", 3));
        when(users.player(anyLong())).thenAnswer(inv -> LiveTournamentIntegrationTest.summary(inv.getArgument(0, Long.class)));
        when(users.players(any())).thenAnswer(inv -> ((Collection<Long>) inv.getArgument(0)).stream()
                .map(LiveTournamentIntegrationTest::summary).toList());
        when(reader.enabled()).thenReturn(true);
        when(reader.read(any(), anyString())).thenReturn(PASTOR);
    }

    static MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder b, long playerId) {
        return b.with(jwt().jwt(j -> j.subject("sub-" + playerId)));
    }

    private JsonNode body(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private ResultActions send(MockHttpServletRequestBuilder b, long who, String content) throws Exception {
        return mvc.perform(as(b, who).contentType(MediaType.APPLICATION_JSON).content(content));
    }

    /** Torneo con dos jugadores, ronda 1 generada y el resultado de la mesa 1 cargado. */
    private long tournamentWithOneBoard() throws Exception {
        long id = body(send(post("/api/tournaments"), ORGANIZER,
                "{\"name\":\"Taller de planillas\",\"startDate\":\"2026-11-14\",\"format\":\"SWISS\",\"rounds\":2}")
                .andExpect(status().isCreated())).at("/tournament/id").asLong();
        send(post("/api/tournaments/" + id + "/registrations"), ORGANIZER, "{\"playerId\":11}").andExpect(status().isOk());
        send(post("/api/tournaments/" + id + "/registrations"), ORGANIZER, "{\"playerId\":12}").andExpect(status().isOk());
        mvc.perform(as(post("/api/tournaments/" + id + "/rounds"), ORGANIZER)).andExpect(status().isCreated());
        send(put("/api/tournaments/" + id + "/rounds/1/boards/1"), ORGANIZER, "{\"result\":\"WHITE_WINS\"}").andExpect(status().isOk());
        return id;
    }

    @Test
    void planillaLeidaCorregidaYPublicadaHastaLaPantallaDeLaSala() throws Exception {
        long id = tournamentWithOneBoard();
        String game = "/api/tournaments/" + id + "/rounds/1/boards/1/game";
        mvc.perform(as(get("/api/tournaments/ocr"), ORGANIZER)).andExpect(jsonPath("$.ocrEnabled").value(true));
        mvc.perform(as(get(game), ORGANIZER)).andExpect(status().isNotFound());

        // La foto: e4 e5 pasan; «A4» queda marcada con candidatos y lo que sigue, pendiente
        JsonNode draft = body(mvc.perform(as(multipart(game + "/scoresheet").file(PHOTO), ORGANIZER)).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT")).andExpect(jsonPath("$.source").value("OCR"))
                .andExpect(jsonPath("$.flagged").value(2))
                .andExpect(jsonPath("$.moves[0].state").value("OK"))
                .andExpect(jsonPath("$.moves[2].read").value("A4"))
                .andExpect(jsonPath("$.moves[2].state").value("FLAGGED"))
                .andExpect(jsonPath("$.moves[3].state").value("PENDING"))
                .andExpect(jsonPath("$.validMoves.length()").value(2)));
        assertThat(draft.get("candidates")).hasSizeLessThanOrEqualTo(4).isNotEmpty();
        verify(reader).read(any(), org.mockito.ArgumentMatchers.eq("image/jpeg"));

        // El organizador elige Ac4: sigue la validación; Gf6 se corrige sola a Cf6 y la partida queda completa
        JsonNode fixed = body(send(put(game + "/fix"), ORGANIZER, "{\"index\":2,\"san\":\"Bc4\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.flagged").doesNotExist())
                .andExpect(jsonPath("$.moves[2].state").value("FIXED"))
                .andExpect(jsonPath("$.moves[5].read").value("Gf6"))
                .andExpect(jsonPath("$.moves[5].san").value("Nf6"))
                .andExpect(jsonPath("$.moves[5].state").value("CORRECTED"))
                .andExpect(jsonPath("$.moves[6].san").value("Qxf7")));
        mvc.perform(as(get(game), ORGANIZER)).andExpect(jsonPath("$.moves[2].san").value("Bc4"));

        // Publicar: la vista pública trae el PGN y la pantalla de la sala la destaca
        send(post(game + "/publish"), ORGANIZER, "{\"moves\":" + fixed.get("validMoves") + "}").andExpect(status().isOk())
           .andExpect(jsonPath("$.pgn").value(containsString("4. Qxf7#")))
           .andExpect(jsonPath("$.pgn").value(containsString("[Result \"1-0\"]")))
           .andExpect(jsonPath("$.pgn").value(containsString("[Event \"Taller de planillas\"]")));
        mvc.perform(get("/api/public/tournaments/" + id + "/games/1/1"))
           .andExpect(jsonPath("$.moves.length()").value(7)).andExpect(jsonPath("$.result").value("1-0"));
        mvc.perform(get("/api/public/tournaments/" + id + "/games")).andExpect(jsonPath("$[0].board").value(1));
        mvc.perform(get("/api/public/tournaments/" + id + "/live")).andExpect(jsonPath("$.featured.board").value(1))
           .andExpect(jsonPath("$.featured.moves[6]").value("Qxf7"));
        mvc.perform(as(get(game), ORGANIZER)).andExpect(jsonPath("$.status").value("PUBLISHED"))
           .andExpect(jsonPath("$.moves[6].state").value("OK"));

        // Abusos: otro organizador no toca la mesa; jugadas ilegales, foto que no es imagen y mesas que no existen
        mvc.perform(as(multipart(game + "/scoresheet").file(PHOTO), OTHER)).andExpect(status().isForbidden());
        send(post(game + "/publish"), ORGANIZER, "{\"moves\":[\"e4\",\"e4\"]}").andExpect(status().isBadRequest())
           .andExpect(jsonPath("$.error").value("INVALID_MOVES"));
        mvc.perform(as(multipart(game + "/scoresheet").file(new MockMultipartFile("photo", "x.txt", "text/plain", new byte[] {1})), ORGANIZER))
           .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("INVALID_IMAGE"));
        mvc.perform(get("/api/public/tournaments/" + id + "/games/1/9")).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/tournaments/" + id + "/games/7/1")).andExpect(status().isNotFound());

        // Borrar: deja de estar publicada y la pantalla deja de destacarla
        mvc.perform(as(delete(game), ORGANIZER)).andExpect(status().isNoContent());
        mvc.perform(get("/api/public/tournaments/" + id + "/games/1/1")).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/tournaments/" + id + "/live")).andExpect(jsonPath("$.featured").doesNotExist());
    }

    @Test
    void sinLectorConfiguradoSeCargaAManoYUnaFotoIlegibleSeAvisa() throws Exception {
        long id = tournamentWithOneBoard();
        String game = "/api/tournaments/" + id + "/rounds/1/boards/1/game";

        when(reader.read(any(), anyString())).thenThrow(new ScoresheetReader.Unreadable("No se pudo leer la planilla", null));
        mvc.perform(as(multipart(game + "/scoresheet").file(PHOTO), ORGANIZER)).andExpect(status().isBadGateway())
           .andExpect(jsonPath("$.error").value("SCORESHEET_UNREADABLE"));

        when(reader.enabled()).thenReturn(false);
        mvc.perform(as(get("/api/tournaments/ocr"), ORGANIZER)).andExpect(jsonPath("$.ocrEnabled").value(false));
        mvc.perform(as(multipart(game + "/scoresheet").file(PHOTO), ORGANIZER)).andExpect(status().isServiceUnavailable())
           .andExpect(jsonPath("$.error").value("OCR_DISABLED"));

        // A mano (lo que la web arma desde un PGN pegado o lo tipeado): queda publicada como MANUAL
        send(post(game + "/publish"), ORGANIZER, "{\"moves\":[\"d4\",\"d5\",\"c4\"]}").andExpect(status().isOk())
           .andExpect(jsonPath("$.moves.length()").value(3));
        mvc.perform(as(get(game), ORGANIZER)).andExpect(jsonPath("$.source").value("MANUAL"))
           .andExpect(jsonPath("$.moves[2].san").value("c4"));
        send(put(game + "/fix"), ORGANIZER, "{\"index\":0,\"san\":\"e4\"}").andExpect(status().isNotFound());
    }
}
