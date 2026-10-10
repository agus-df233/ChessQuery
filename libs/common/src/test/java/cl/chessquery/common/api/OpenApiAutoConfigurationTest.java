package cl.chessquery.common.api;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.Paths;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class OpenApiAutoConfigurationTest {

    private final OpenApiAutoConfiguration config = new OpenApiAutoConfiguration();

    private static OpenAPI apiWith(String path, Operation op) {
        return new OpenAPI().paths(new Paths().addPathItem(path, new PathItem().get(op)));
    }

    @Test
    void lasRutasPrivadasPidenBearerYDocumentanLosErroresComunes() {
        OpenAPI api = config.chessQueryOpenApi("users");
        Operation op = new Operation();
        api.paths(new Paths().addPathItem("/api/users/me", new PathItem().get(op)));
        config.chessQueryErrorsAndSecurity().customise(api);

        assertThat(api.getInfo().getTitle()).isEqualTo("ChessQuery · users");
        assertThat(api.getComponents().getSecuritySchemes()).containsKey(OpenApiAutoConfiguration.BEARER);
        assertThat(api.getComponents().getSchemas()).containsKey(OpenApiAutoConfiguration.ERROR_SCHEMA);
        assertThat(op.getSecurity()).hasSize(1);
        assertThat(op.getResponses().keySet()).containsExactly("400", "401", "403", "404", "409");
        assertThat(op.getResponses().get("404").getContent().get("application/json").getSchema().get$ref())
                .isEqualTo("#/components/schemas/ErrorResponse");
    }

    @Test
    void lasRutasPublicasNoPidenTokenYNoSePisaLoQueYaEstaDocumentado() {
        Operation op = new Operation().responses(new ApiResponses().addApiResponse("404", new ApiResponse().description("Torneo inexistente")));
        OpenAPI api = apiWith("/api/public/tournaments/{id}", op);
        OpenApiAutoConfiguration.decorate(api);

        assertThat(op.getSecurity()).isNull();
        assertThat(op.getResponses().keySet()).doesNotContain("401");
        assertThat(op.getResponses().get("404").getDescription()).isEqualTo("Torneo inexistente");
    }

    @Test
    void sinRutasSoloRegistraLosEsquemas() {
        OpenAPI api = new OpenAPI();
        OpenApiAutoConfiguration.decorate(api);
        assertThat(api.getComponents().getSchemas()).containsKey(OpenApiAutoConfiguration.ERROR_SCHEMA);
    }
}
