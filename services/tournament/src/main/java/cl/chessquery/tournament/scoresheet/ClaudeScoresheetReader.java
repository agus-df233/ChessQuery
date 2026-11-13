package cl.chessquery.tournament.scoresheet;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.errors.AnthropicException;
import com.anthropic.models.messages.Base64ImageSource;
import com.anthropic.models.messages.ContentBlockParam;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.StructuredMessage;
import lombok.extern.slf4j.Slf4j;

import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

/**
 * Lee planillas con Claude (modelo de visión) por la API de Anthropic, con salida estructurada ({@link Planilla}). La
 * imagen se envía en la petición y no se guarda en ningún lado (ADR-0003). La llave llega por configuración
 * ({@code ANTHROPIC_API_KEY}) y nunca se escribe en los logs.
 */
@Slf4j
public class ClaudeScoresheetReader implements ScoresheetReader {

    static final String INSTRUCTIONS = """
            Eres un transcriptor de planillas de ajedrez manuscritas de torneos chilenos.
            La planilla está en notación algebraica española: R = rey, D = dama, T = torre, A = alfil, C = caballo y el
            peón sin letra; las columnas son blancas y negras, una fila por número de jugada; los enroques se anotan
            O-O u O-O-O (a veces con ceros).
            Transcribe exactamente lo escrito, jugada por jugada, sin corregir ni completar con lo que creas que se jugó:
            las jugadas se validan después contra las reglas. Si una jugada no se lee, escribe tu mejor lectura de los
            caracteres. Si una casilla está vacía, déjala vacía. Ignora las tachaduras si hay una jugada reescrita al lado.
            """;

    private final AnthropicClient client;
    private final String model;

    public ClaudeScoresheetReader(String apiKey, String model) {
        this(AnthropicOkHttpClient.builder().apiKey(apiKey).timeout(Duration.ofSeconds(90)).build(), model);
    }

    /** Para las pruebas: un cliente contra un servidor local que imita la API. */
    ClaudeScoresheetReader(AnthropicClient client, String model) {
        this.client = client;
        this.model = model;
    }

    @Override
    public boolean enabled() {
        return true;
    }

    @Override
    public Planilla read(byte[] image, String mediaType) {
        var params = MessageCreateParams.builder()
                .model(model)
                .maxTokens(16_000L)
                .system(INSTRUCTIONS)
                .outputConfig(Planilla.class)
                .addUserMessageOfContentBlockParams(List.of(
                        ContentBlockParam.ofImage(Base64ImageSource.builder()
                                .mediaType(Base64ImageSource.MediaType.of(mediaType))
                                .data(Base64.getEncoder().encodeToString(image))
                                .build()),
                        ContentBlockParam.ofText("Transcribe esta planilla.")))
                .build();
        try {
            StructuredMessage<Planilla> response = client.messages().create(params);
            if (response.stopReason().map(StopReason.REFUSAL::equals).orElse(false)) {
                throw new Unreadable("El modelo no quiso leer esa imagen: carga las jugadas a mano", null);
            }
            return firstPlanilla(response).orElseThrow(() -> new Unreadable("No se pudo leer la planilla", null));
        } catch (AnthropicException e) {
            log.warn("No se pudo leer una planilla con {}: {}", model, e.getClass().getSimpleName());
            throw new Unreadable("El servicio de lectura no respondió: intenta de nuevo o carga las jugadas a mano", e);
        }
    }

    private static Optional<Planilla> firstPlanilla(StructuredMessage<Planilla> response) {
        return response.content().stream().flatMap(block -> block.text().stream()).map(t -> t.text()).findFirst();
    }
}
