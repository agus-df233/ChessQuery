#!/usr/bin/env bash
# La app completa en local para desarrollar o mostrarla, sin tenant de Entra ni servicios reales.
# Uso: make dev   → abrir http://localhost:5173 · Ctrl+C apaga todo (servicios, web e infra).
set -euo pipefail
source "$(dirname "$0")/stack.sh"

start_stack

if [ "${IDP:-0}" = 1 ]; then
  cat <<EOF

== Listo con el login real: http://localhost:5173  ("Continuar con Google")
   Issuer: $OIDC_ISSUER_URI
   Si algo responde 401, revisar el token en https://jwt.ms (iss, aud, email). Logs: .logs/ · Ctrl+C apaga todo.
EOF
elif [ "${LAN:-0}" = 1 ]; then
  cat <<EOF

== Listo para la prueba en vivo: $WEB_ORIGIN  (celulares en la misma Wi-Fi)
   El público escanea este QR. La primera vez el celular avisa del certificado local: «Ver detalles» → «Visitar».
EOF
  # QR en la terminal con la misma librería que usa la web (qrcode)
  (cd "$ROOT/apps/web" && node -e "require('qrcode').toString(process.argv[1], {type: 'terminal', small: true}).then(console.log)" "$WEB_ORIGIN")
  cat <<EOF
   Entrar: "Entrar como jugador" → nombre y apellido (el mismo nombre vuelve a la misma cuenta). Solo en una Wi-Fi
   de confianza: el IdP simulado deja entrar como cualquiera y los datos son ficticios.
   Semilla de la demo: make demo-seed · Pantalla de la sala: $WEB_ORIGIN/torneos/<id>/pantalla?modo=proyector
   Cámara sin avisos (celular del organizador): instala la CA de mkcert (ver docs/demo/prueba-en-vivo.md).
   Logs: .logs/  ·  Ctrl+C para apagar todo.
EOF
else
cat <<'EOF'

== Listo: http://localhost:5173
   Entrar: "Entrar como jugador" → nombre y apellido (el mismo nombre vuelve a la misma cuenta; sujeto y claims a
     mano en «Opciones de desarrollo»).
   Otro jugador: otra ventana de incógnito con otro nombre (para desafiarse o inscribirse en un torneo).
   Ficha federativa de prueba: cualquier id que empiece con 7 (la Federación es falsa, datos ficticios).
   Probar sin compromiso: make demo-seed y luego, en la portada, «Probar como organizadora» o «como jugador».
   Lista de interés de la portada: make interesados (CSV) · borrar un correo: make interesado-borrar EMAIL=…
   Logs: .logs/  ·  Correos: http://localhost:${MAILPIT_UI_PORT:-8025}  ·  Ctrl+C para apagar todo.
   API (Swagger): http://localhost:8081/swagger-ui.html · :8082 · :8083 — token para «Authorize»: make token
EOF
fi

# Ctrl+C o una señal de término salen de inmediato (y el trap de stack.sh apaga todo). El sleep va en segundo
# plano con `wait` porque bash no atiende señales mientras espera a un comando en primer plano.
trap 'exit 0' INT TERM
while true; do sleep 3600 & wait $!; done
