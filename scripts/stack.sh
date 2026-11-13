#!/usr/bin/env bash
# Stack local completo, compartido por `make dev` (scripts/dev.sh) y `make e2e` (scripts/e2e.sh):
#   Postgres + LocalStack + IdP simulado (hace de Entra) · users/tournament/game · receptor SNS del ETL ·
#   Federación falsa y Lichess/Chess.com falsos (datos ficticios, sin tocar los sitios reales) · web (Vite en :5173).
# Se usa con `source`: define start_stack y un trap que apaga todo lo que se levantó (incluida la infra).

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOGS="$ROOT/.logs"
PIDS=()

# Por defecto, el IdP simulado. Con IDP=1 (make dev-idp) se usa el login real (Cognito con Google, o Entra): el
# issuer, la audiencia y los VITE_OIDC_* de la web llegan desde afuera (salidas de Terraform o apps/web/.env).
if [ "${IDP:-0}" = 1 ]; then
  : "${OIDC_ISSUER_URI:?falta OIDC_ISSUER_URI: ¿se creó el login con make academy-auth?}"
  : "${OIDC_AUDIENCE:?falta OIDC_AUDIENCE: ¿se creó el login con make academy-auth?}"
  [ -n "${VITE_OIDC_AUTHORITY:-}" ] || [ -f "$ROOT/apps/web/.env" ] || { echo "Falta la configuración OIDC de la web"; exit 1; }
elif [ "${LAN:-0}" = 1 ]; then
  # Prueba en vivo (make dev-lan): la web y el IdP simulado se sirven por https://<IP>:5173 para los celulares de la
  # sala. El token sale con ese issuer; los servicios bajan las llaves directo del IdP (sin pasar por el certificado).
  LAN_IP="${LAN_IP:-$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)}"
  [ -n "$LAN_IP" ] || { echo "No se encontró la IP de la red local: conéctate a la Wi-Fi o define LAN_IP=..."; exit 1; }
  WEB_ORIGIN="https://$LAN_IP:5173"
  OIDC_ISSUER_URI="$WEB_ORIGIN/chessquery"
  OIDC_AUDIENCE=default
  export SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://localhost:8090/chessquery/jwks
  export LAN_IP WEB_ORIGIN
else
  OIDC_ISSUER_URI=http://localhost:8090/chessquery
  OIDC_AUDIENCE=default   # audiencia que emite el IdP simulado en el flujo del navegador
fi
WEB_ORIGIN="${WEB_ORIGIN:-http://localhost:5173}"
export OIDC_ISSUER_URI OIDC_AUDIENCE
export AWS_ENDPOINT_URL=http://localhost:4566 AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1
export API_DOCS_ENABLED=true   # Swagger UI y /v3/api-docs en cada servicio (en la nube quedan apagados)
export AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test

stop_stack() {
  echo "== Apagando el stack local"
  # ${PIDS[@]+...}: si falló antes de arrancar algo, PIDS está vacío (con set -u no debe cortar el apagado)
  for pid in ${PIDS[@]+"${PIDS[@]}"}; do pkill -P "$pid" 2>/dev/null || true; kill "$pid" 2>/dev/null || true; done
  docker compose -f "$ROOT/infra/docker-compose.yml" stop >/dev/null
}

wait_http() { # url, nombre (-k: en modo LAN la web usa el certificado local de mkcert)
  for _ in $(seq 1 90); do curl -sfk "$1" >/dev/null && { echo "   $2 listo"; return 0; }; sleep 2; done
  echo "   $2 no respondió (ver $LOGS)"; return 1
}

# Certificado de mkcert para la IP actual (se rehace si cambió la red). mkcert -install deja su CA en el notebook.
lan_certs() {
  command -v mkcert >/dev/null || { echo "Falta mkcert: brew install mkcert && mkcert -install"; exit 1; }
  local dir="$ROOT/.certs"
  mkdir -p "$dir"
  if [ "$(cat "$dir/ip" 2>/dev/null)" != "$LAN_IP" ] || [ ! -f "$dir/lan.pem" ]; then
    mkcert -cert-file "$dir/lan.pem" -key-file "$dir/lan-key.pem" "$LAN_IP" localhost 127.0.0.1 >/dev/null 2>&1
    echo "$LAN_IP" > "$dir/ip"
  fi
}

# make demo-seed y make token leen este archivo para entrar por el mismo origen que los celulares.
lan_seed_env() {
  if [ "${LAN:-0}" = 1 ]; then
    printf 'DEMO_BASE_URL="%s"\nDEMO_IDP_URL="%s"\nDEMO_CA_FILE="%s"\n' \
      "$WEB_ORIGIN" "$OIDC_ISSUER_URI" "$(mkcert -CAROOT)/rootCA.pem" > "$LOGS/lan.env"
  else
    rm -f "$LOGS/lan.env"
  fi
}

start_stack() {
  mkdir -p "$LOGS"
  trap stop_stack EXIT
  if [ "${LAN:-0}" = 1 ]; then lan_certs; fi
  lan_seed_env

  echo "== Infra local (Postgres, LocalStack, IdP simulado, Mailpit)"
  docker compose -f "$ROOT/infra/docker-compose.yml" up -d --wait >/dev/null

  echo "== Servicios Java (logs en .logs/)"
  # Sin pruebas ni chequeo de cobertura: eso lo exige `make test`; acá solo se arma lo que se va a levantar
  mvn -B -ntp -q -f "$ROOT/pom.xml" -DskipTests -Djacoco.skip=true install
  for svc in users tournament game; do
    (cd "$ROOT/services/$svc" && exec mvn -B -ntp -q spring-boot:run) > "$LOGS/$svc.log" 2>&1 &
    PIDS+=($!)
  done

  echo "== Federación y Lichess/Chess.com falsos, y receptor SNS del ETL (hace de suscripción SNS → Lambda)"
  python3 "$ROOT/apps/web/e2e/support/federation_stub.py" > "$LOGS/federacion.log" 2>&1 &
  PIDS+=($!)
  python3 "$ROOT/apps/web/e2e/support/platforms_stub.py" > "$LOGS/plataformas.log" 2>&1 &
  PIDS+=($!)
  make -C "$ROOT" etl-setup >/dev/null
  (cd "$ROOT/etl" && FEDERATION_BASE_URL=http://localhost:8099 PRIVACY_PEPPER=dev-only-pepper-no-usar-en-cloud \
    LICHESS_API_BASE=http://localhost:8097 CHESSCOM_API_BASE=http://localhost:8097 \
    PYTHONUNBUFFERED=1 exec .venv/bin/python -m chessquery_etl.local_bus) > "$LOGS/etl-bus.log" 2>&1 &
  PIDS+=($!)

  echo "== Web"
  if [ "${IDP:-0}" = 1 ]; then  # VITE_OIDC_* ya vienen en el entorno (o en apps/web/.env)
    (cd "$ROOT/apps/web" && VITE_WS_URL=ws://localhost:5173/ws exec npx vite --port 5173 --strictPort) > "$LOGS/web.log" 2>&1 &
  elif [ "${LAN:-0}" = 1 ]; then  # vite.config.ts abre la red y el HTTPS con LAN=1
    (cd "$ROOT/apps/web" && LAN=1 VITE_OIDC_AUTHORITY="$OIDC_ISSUER_URI" VITE_OIDC_CLIENT_ID=chessquery-web VITE_OIDC_PROVIDER=taller \
      VITE_OIDC_SCOPE="openid profile email" VITE_WS_URL="wss://$LAN_IP:5173/ws" \
      exec npx vite --port 5173 --strictPort) > "$LOGS/web.log" 2>&1 &
  else
    (cd "$ROOT/apps/web" && VITE_OIDC_AUTHORITY="$OIDC_ISSUER_URI" VITE_OIDC_CLIENT_ID=chessquery-web VITE_OIDC_PROVIDER=taller \
      VITE_OIDC_SCOPE="openid profile email" VITE_WS_URL=ws://localhost:5173/ws \
      exec npx vite --port 5173 --strictPort) > "$LOGS/web.log" 2>&1 &
  fi
  PIDS+=($!)

  wait_http http://localhost:8081/actuator/health users
  wait_http http://localhost:8082/actuator/health tournament
  wait_http http://localhost:8083/actuator/health game
  wait_http "$WEB_ORIGIN" web
}
