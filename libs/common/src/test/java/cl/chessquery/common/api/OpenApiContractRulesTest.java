package cl.chessquery.common.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Las reglas del contrato detectan cada incumplimiento por separado. */
class OpenApiContractRulesTest {

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void detectaBearerFaltanteSobranteErroresSinDocumentarYRutasInternas() throws Exception {
        var api = json.readTree("""
                {"paths": {
                  "/api/users/me": {"get": {"responses": {"200": {}}}},
                  "/api/public/ranking": {"get": {"security": [{"bearer": []}], "responses": {"400": {}}}},
                  "/api/tournaments": {"post": {"security": [{"bearer": []}], "responses": {"400": {}}}},
                  "/internal/players": {"get": {"responses": {"400": {}}}}
                }}""");
        assertThat(OpenApiContract.violations(api)).containsExactlyInAnyOrder(
                "GET /api/users/me: falta el Bearer",
                "GET /api/users/me: sin errores comunes documentados",
                "GET /api/public/ranking: no debería pedir token",
                "GET /internal/players: /internal no se publica");
    }
}
