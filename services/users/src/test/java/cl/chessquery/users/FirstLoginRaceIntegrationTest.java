package cl.chessquery.users;

import cl.chessquery.common.events.EventPublisher;
import cl.chessquery.users.player.PlayerRepository;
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
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/**
 * Regresiones del primer ingreso:
 * <ul>
 *   <li>la web pide varias cosas a la vez y cada request intenta crear el jugador. Uno gana y los demás deben releer
 *   esa fila (antes, el choque con el índice único dejaba la sesión de Hibernate rota y el request respondía 500);</li>
 *   <li>un taller: muchas personas entran por primera vez al mismo tiempo. Antes, cada request retenía una conexión
 *   (la transacción de {@code resolve}) y pedía otra para insertar ({@code REQUIRES_NEW}): con tantos ingresos como
 *   conexiones del pool, todos esperaban una segunda conexión que nunca llegaba (pool deadlock) y respondían 500 a los
 *   30 s. El pool de esta prueba es chico a propósito, para que esa situación se dé siempre.</li>
 * </ul>
 */
@SpringBootTest(properties = {
        "spring.datasource.hikari.maximum-pool-size=4",
        "spring.datasource.hikari.connection-timeout=3000"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class FirstLoginRaceIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean EventPublisher events;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired PlayerRepository players;

    @Test
    void variosRequestsSimultaneosDeUnUsuarioNuevoCreanUnSoloJugador() throws Exception {
        int parallel = 8;
        ExecutorService pool = Executors.newFixedThreadPool(parallel);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<MvcResult>> calls = new ArrayList<>();
        for (int i = 0; i < parallel; i++) {
            calls.add(pool.submit(() -> {
                start.await();
                return mvc.perform(get("/api/users/me").with(jwt().jwt(j -> j.subject("sub-nueva")
                        .claim("given_name", "Nueva").claim("family_name", "Jugadora")))).andReturn();
            }));
        }
        start.countDown();
        Set<Long> ids = new HashSet<>();
        for (Future<MvcResult> call : calls) {
            MvcResult r = call.get();
            assertThat(r.getResponse().getStatus()).isEqualTo(200);
            ids.add(json.readTree(r.getResponse().getContentAsString()).at("/profile/id").asLong());
        }
        pool.shutdown();
        assertThat(ids).hasSize(1);
        assertThat(players.findByExternalSubject("sub-nueva")).isPresent();
    }

    @Test
    void unTallerCompletoEntraPorPrimeraVezAlMismoTiempo() throws Exception {
        int people = 30; // más que las conexiones del pool (4)
        ExecutorService pool = Executors.newFixedThreadPool(people);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<MvcResult>> calls = new ArrayList<>();
        for (int i = 0; i < people; i++) {
            String subject = "sub-taller-" + i;
            calls.add(pool.submit(() -> {
                start.await();
                return mvc.perform(get("/api/users/me").with(jwt().jwt(j -> j.subject(subject)
                        .claim("given_name", "Alumno").claim("family_name", "Taller")))).andReturn();
            }));
        }
        start.countDown();
        Set<Long> ids = new HashSet<>();
        for (Future<MvcResult> call : calls) {
            MvcResult r = call.get();
            assertThat(r.getResponse().getStatus()).as(r.getResponse().getContentAsString()).isEqualTo(200);
            ids.add(json.readTree(r.getResponse().getContentAsString()).at("/profile/id").asLong());
        }
        pool.shutdown();
        assertThat(ids).hasSize(people);
    }
}
