# Contrato de la API (OpenAPI)

Un archivo por servicio, generado por springdoc y verificado por `OpenApiContractTest` (ADR-0001, enmienda del
10-10-2026):

| Servicio | Contrato | Swagger UI en local |
|---|---|---|
| users | [`users.openapi.json`](./users.openapi.json) | http://localhost:8081/swagger-ui.html |
| tournament | [`tournament.openapi.json`](./tournament.openapi.json) | http://localhost:8082/swagger-ui.html |
| game | [`game.openapi.json`](./game.openapi.json) | http://localhost:8083/swagger-ui.html |

## Probar endpoints y validaciones

```bash
make dev                         # el stack local con Swagger encendido
make token                       # token de «jugador» (o: make token QUIEN=organizadora | jugadora)
```

En Swagger: **Authorize** → pegar el token → **Try it out**.

- Los esquemas muestran las validaciones: obligatorios, largos, patrones, mínimos y máximos.
- Una petición inválida responde 400 con `{ status, error: "VALIDATION_ERROR", message: "campo: motivo", timestamp }`.
- Cada operación documenta sus errores comunes (400/401/403/404/409).
- `/api/public/**` no pide token.

## Si cambias la API

`OpenApiContractTest` falla si el contrato generado no coincide con estos archivos. Si el cambio es intencional:

```bash
mvn -pl services/<servicio> test -Dtest=OpenApiContractTest -Dopenapi.update=true
```

y el diff de `docs/api/<servicio>.openapi.json` va en el mismo PR.
