package cl.chessquery.tournament.scoresheet;

import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * El adaptador de Claude contra un servidor local que imita {@code POST /v1/messages}: sin red ni llave reales.
 * Comprueba qué se envía (modelo, imagen en base64, salida estructurada) y cómo se leen la respuesta y los errores.
 */
class ClaudeScoresheetReaderTest {

    private HttpServer server;
    private final AtomicReference<String> request = new AtomicReference<>();
    private volatile int status = 200;
    private volatile String reply;

    static String message(String stopReason, String text) {
        return """
                {"id":"msg_1","type":"message","role":"assistant","model":"claude-opus-5-5",
                 "content":[{"type":"text","text":%s}],"stop_reason":"%s","stop_sequence":null,
                 "usage":{"input_tokens":10,"output_tokens":20}}""".formatted(text, stopReason);
    }

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/messages", exchange -> {
            request.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] body = reply.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private ClaudeScoresheetReader reader() {
        return new ClaudeScoresheetReader(AnthropicOkHttpClient.builder().apiKey("clave-de-prueba").maxRetries(0)
                .baseUrl("http://127.0.0.1:" + server.getAddress().getPort()).build(), "claude-opus-5-5");
    }

    @Test
    void enviaLaFotoYLeeLaPlanillaEstructurada() {
        reply = message("end_turn", "\"{\\\"blancas\\\":\\\"Ana\\\",\\\"negras\\\":\\\"Luis\\\",\\\"resultado\\\":\\\"1-0\\\","
                + "\\\"jugadas\\\":[{\\\"numero\\\":1,\\\"blancas\\\":\\\"e4\\\",\\\"negras\\\":\\\"e5\\\"}]}\"");
        ClaudeScoresheetReader reader = reader();
        Planilla planilla = reader.read(new byte[] {1, 2, 3}, "image/jpeg");
        assertThat(reader.enabled()).isTrue();
        assertThat(planilla.blancas()).isEqualTo("Ana");
        assertThat(planilla.halfMoves()).containsExactly("e4", "e5");
        assertThat(request.get()).contains("\"model\":\"claude-opus-5-5\"").contains("\"media_type\":\"image/jpeg\"")
                .contains("\"data\":\"AQID\"").contains("notación algebraica española").contains("json_schema");
    }

    @Test
    void unRechazoOUnErrorDelServicioQuedanComoPlanillaIlegible() {
        reply = message("refusal", "\"\"");
        assertThatThrownBy(() -> reader().read(new byte[] {1}, "image/png"))
                .isInstanceOf(ScoresheetReader.Unreadable.class).hasMessageContaining("a mano");
        status = 500;
        reply = "{\"type\":\"error\",\"error\":{\"type\":\"api_error\",\"message\":\"caído\"}}";
        assertThatThrownBy(() -> reader().read(new byte[] {1}, "image/png"))
                .isInstanceOf(ScoresheetReader.Unreadable.class).hasMessageContaining("no respondió");
    }

    @Test
    void sinLlaveNoHayLectorYConLlaveSeUsaClaude() {
        ScoresheetConfig config = new ScoresheetConfig();
        ScoresheetReader disabled = config.scoresheetReader("", "claude-opus-5-5");
        assertThat(disabled.enabled()).isFalse();
        assertThatThrownBy(() -> disabled.read(new byte[] {1}, "image/png")).isInstanceOf(ScoresheetReader.Unreadable.class);
        assertThat(config.scoresheetReader("clave", "claude-opus-5-5")).isInstanceOf(ClaudeScoresheetReader.class);
    }
}
