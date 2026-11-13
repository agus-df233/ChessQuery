# Prueba en vivo y taller: ChessQuery en el notebook, la Wi-Fi y el proyector

Guía para correr ChessQuery **desde el notebook** en un taller o una presentación. El público entra desde sus
celulares por la Wi-Fi del lugar y el proyector (o la TV) muestra el torneo. No hace falta internet ni AWS.

> **Solo en una red de confianza.** El IdP simulado deja entrar como cualquier persona y los datos son ficticios. No se
> expone a internet (nada de túneles) ni se usa con datos reales.

## 1. Una sola vez, antes del día

```bash
brew install mkcert
mkcert -install        # pide tu contraseña: deja la CA local de confianza en el notebook
npm install
```

`make dev-lan` genera el certificado para la IP de la red en `.certs/` (lo ignora git) y lo rehace si cambia la red.

**Celular del organizador (el que usa la cámara para acreditar):** instala la CA para que no aparezca el aviso de
certificado.

1. En el notebook, `mkcert -CAROOT` muestra la carpeta. Envía `rootCA.pem` al celular (AirDrop o correo).
2. **iPhone:** Ajustes → Perfil descargado → Instalar. Luego Ajustes → General → Información → Ajustes de confianza de
   certificados → activar la CA de mkcert.
3. **Android:** Ajustes → Seguridad → Cifrado y credenciales → Instalar un certificado → Certificado de CA.

El resto del público no instala nada: la primera vez el navegador avisa del certificado local y se acepta con
«Ver detalles» → «Visitar este sitio» (Safari) o «Configuración avanzada» → «Acceder» (Chrome).

## 2. El día del taller

```bash
make dev-lan           # levanta todo y muestra la URL https://<IP>:5173 y un QR en la terminal
make demo-seed         # (otra terminal) club, torneos, sala y cuentas de la demo, por el mismo origen de la red
```

- El público escanea el QR de la terminal (o el de la pantalla del torneo) y entra con su nombre.
- `Ctrl+C` en la terminal de `make dev-lan` apaga todo: servicios, web e infraestructura.
- Los logs quedan en `.logs/`.

**Si la Wi-Fi del lugar no deja que los celulares vean al notebook** (redes de invitados con *client isolation*):
comparte internet desde el celular del organizador (hotspot) o usa un router de viaje, conecta el notebook y los
celulares a esa red y vuelve a correr `make dev-lan` (la IP cambia y el certificado se rehace solo).

## 3. Proyector o TV

- Conecta el proyector en **escritorio extendido**, no duplicado: así el público ve la pantalla del torneo y tú
  manejas la demo en el notebook sin que se vean los logins ni las notificaciones.
- Abre la pantalla del torneo en el proyector y pásala a pantalla completa (botón **Pantalla completa**):

  ```
  https://<IP>:5173/torneos/<id>/pantalla?modo=proyector
  ```

  - `modo=proyector`: fondo claro y letra grande (≥ 28 px a 1024 px), pensado para una sala iluminada y resoluciones
    de 1024×768 o 1280×720. `modo=tv` deja el fondo oscuro para un monitor o una TV.
  - `rotacion=10`: segundos por panel (5 a 120; por omisión 15).
  - Las filas por panel se calculan con el alto real, así que nada se corta aunque el proyector sea de baja resolución.
  - Los controles y el cursor se esconden a los 5 s sin mover el mouse; vuelven con cualquier tecla o movimiento.
  - Si se cae la conexión, la pantalla muestra «Reconectando…» en vez de dejar datos viejos sin avisar.

## 4. Guion del taller (≈ 60 min)

1. **Entrada (5 min):** el QR en el proyector; cada asistente entra con su nombre desde el celular.
2. **Sala de juego (20 min):** el docente crea la sala en `/club/salas`, proyecta el código y asigna los tableros.
   Los que sobran miran como espectadores.
3. **Partidas en línea (10 min):** desafío abierto por QR entre asistentes.
4. **Mini torneo (20 min):** inscripción, acreditación con QR en la mesa, rondas generadas con los presentes y
   resultados que aparecen al instante en el proyector.
5. **Cierre (5 min):** el organizador cierra el torneo y el proyector muestra el podio y la tabla final.

## 5. Antes de empezar: chequeo rápido

- [ ] `make dev-lan` muestra la URL con la IP de la Wi-Fi del lugar.
- [ ] Un celular entra por el QR, inicia sesión y ve su inicio.
- [ ] El celular del organizador abre la cámara en la acreditación sin aviso de certificado.
- [ ] La pantalla del torneo en el proyector se lee desde el fondo de la sala y el QR se escanea a unos 5 m.
- [ ] Al cargar un resultado, el proyector lo resalta en menos de 2 s.
