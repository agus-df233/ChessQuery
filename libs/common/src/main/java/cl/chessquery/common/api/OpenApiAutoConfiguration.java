package cl.chessquery.common.api;

import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Contrato OpenAPI común de los servicios (Swagger UI en {@code /swagger-ui.html}). Solo existe si springdoc está
 * encendido ({@code springdoc.api-docs.enabled=true}, que en local pone {@code API_DOCS_ENABLED}); en la nube queda
 * apagado y el ALB tampoco enruta esas rutas.
 *
 * <p>Agrega a cada operación lo que el código ya garantiza pero las anotaciones no dicen: el Bearer del IdP en todo
 * {@code /api/**} salvo {@code /api/public/**}, y las respuestas de error con el cuerpo común
 * {@code { status, error, message, timestamp }}.
 */
@AutoConfiguration
@ConditionalOnClass(OpenApiCustomizer.class)
@ConditionalOnProperty(name = "springdoc.api-docs.enabled", havingValue = "true")
public class OpenApiAutoConfiguration {

    static final String BEARER = "bearer";
    static final String ERROR_SCHEMA = "ErrorResponse";

    static final String UNAUTHORIZED = "Sin token o con un token vencido o de otro emisor";

    /** Errores que puede dar cualquier operación, en orden fijo (el 401 solo en las rutas que piden token). */
    static Map<String, String> commonErrors(boolean secured) {
        Map<String, String> errors = new LinkedHashMap<>();
        errors.put("400", "Datos inválidos: el mensaje dice qué campo y por qué");
        if (secured) errors.put("401", UNAUTHORIZED);
        errors.put("403", "Sin permiso sobre ese recurso");
        errors.put("404", "No existe");
        errors.put("409", "Conflicto con el estado actual (otro cambio llegó primero, duplicado)");
        return errors;
    }

    @Bean
    public OpenAPI chessQueryOpenApi(@Value("${spring.application.name:servicio}") String service) {
        return new OpenAPI()
                .info(new Info().title("ChessQuery · " + service).version("v3")
                        .description("Contrato del servicio " + service + ". Errores con { status, error, message, timestamp }."))
                .components(new Components().addSecuritySchemes(BEARER, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")
                        .description("Token del IdP: Cognito con Google en el lab; en local, `make token`.")));
    }

    @Bean
    public OpenApiCustomizer chessQueryErrorsAndSecurity() {
        return OpenApiAutoConfiguration::decorate;
    }

    /** Seguridad y errores comunes en cada operación (sin pisar lo que una operación ya documente). */
    static void decorate(OpenAPI api) {
        Components components = api.getComponents() == null ? new Components() : api.getComponents();
        api.setComponents(components);
        Map<String, Schema> errorSchemas = ModelConverters.getInstance().read(ErrorResponse.class);
        errorSchemas.forEach(components::addSchemas);
        if (api.getPaths() == null) return;
        api.getPaths().forEach((path, item) -> item.readOperations().forEach(op -> decorate(path, op)));
    }

    private static void decorate(String path, Operation op) {
        boolean secured = path.startsWith("/api/") && !path.startsWith("/api/public/");
        if (secured) op.addSecurityItem(new SecurityRequirement().addList(BEARER));
        ApiResponses responses = op.getResponses() == null ? new ApiResponses() : op.getResponses();
        op.setResponses(responses);
        commonErrors(secured).forEach((code, text) -> responses.computeIfAbsent(code, c -> errorResponse(text)));
    }

    private static ApiResponse errorResponse(String description) {
        Schema<?> ref = new Schema<>().$ref("#/components/schemas/" + ERROR_SCHEMA);
        return new ApiResponse().description(description)
                .content(new Content().addMediaType("application/json", new MediaType().schema(ref)));
    }
}
