package cl.chessquery.common.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verificaciones del contrato OpenAPI que comparten las pruebas de los servicios ({@code OpenApiContractTest}):
 * <ul>
 *   <li>toda operación de {@code /api/**} pide Bearer, salvo {@code /api/public/**};</li>
 *   <li>toda operación documenta los errores comunes con el cuerpo {@code ErrorResponse};</li>
 *   <li>{@code /internal/**} no se publica;</li>
 *   <li>el contrato coincide con la instantánea versionada en {@code docs/api/<servicio>.openapi.json}. Un cambio no
 *       intencional en la API hace fallar la prueba; uno intencional se acepta regenerándola con
 *       {@code -Dopenapi.update=true}.</li>
 * </ul>
 */
public final class OpenApiContract {

    private OpenApiContract() {}

    public static void verify(String service, String apiDocsJson, ObjectMapper json) throws IOException {
        ObjectNode api = (ObjectNode) json.readTree(apiDocsJson);
        api.remove("servers"); // la URL del servidor de prueba cambia en cada corrida
        assertThat(violations(api)).as("operaciones que no cumplen el contrato de %s", service).isEmpty();
        snapshot(service, api, json);
    }

    static List<String> violations(JsonNode api) {
        List<String> out = new ArrayList<>();
        api.path("paths").fields().forEachRemaining(path -> path.getValue().fields().forEachRemaining(op -> {
            String where = op.getKey().toUpperCase() + " " + path.getKey();
            boolean secured = path.getKey().startsWith("/api/") && !path.getKey().startsWith("/api/public/");
            if (path.getKey().startsWith("/internal")) out.add(where + ": /internal no se publica");
            if (op.getValue().has("security") != secured) out.add(where + (secured ? ": falta el Bearer" : ": no debería pedir token"));
            if (!op.getValue().path("responses").has("400")) out.add(where + ": sin errores comunes documentados");
        }));
        return out;
    }

    private static void snapshot(String service, JsonNode api, ObjectMapper json) throws IOException {
        Path file = Path.of("../../docs/api", service + ".openapi.json");
        String current = json.copy().enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS).writerWithDefaultPrettyPrinter()
                .writeValueAsString(json.treeToValue(api, Object.class)) + "\n";
        if (Boolean.getBoolean("openapi.update")) {
            Files.createDirectories(file.getParent());
            Files.writeString(file, current);
            return;
        }
        assertThat(file).as("falta %s: generarlo con -Dopenapi.update=true", file).exists();
        assertThat(json.readTree(Files.readString(file)))
                .as("el contrato de %s cambió; si es intencional, regenerar con -Dopenapi.update=true", service)
                .isEqualTo(json.readTree(current));
    }
}
