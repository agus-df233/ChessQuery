<#-- Página de login del IdP simulado (solo en local y en el taller): reemplaza a la original de mock-oauth2-server.
     Pide nombre y apellido (y un correo opcional) y arma el sujeto y las claims que el IdP espera en el POST
     (campos username y claims). El mismo nombre recupera la misma cuenta. Las opciones de desarrollo permiten
     escribir el sujeto y las claims a mano, como antes (las usan los E2E). -->
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Entrar al taller · ChessQuery</title>
  <style>
    :root { --bg: #0f1210; --card: #181c19; --fg: #f2f4ef; --muted: #c4c9c0; --line: #3a4038; --accent: #7fcf8e; --err: #ffb4a8; }
    @media (prefers-color-scheme: light) {
      :root { --bg: #f4f5f1; --card: #ffffff; --fg: #121512; --muted: #3f453d; --line: #b9bfb5; --accent: #1f6b33; --err: #9b1c0c; }
    }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; background: var(--bg); color: var(--fg); display: grid; place-items: center;
           font: 18px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; padding: 16px; }
    main { width: 100%; max-width: 420px; background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 24px; }
    h1 { font-size: 26px; margin: 0 0 4px; }
    p { margin: 0 0 16px; color: var(--muted); }
    label { display: block; font-weight: 600; margin: 14px 0 6px; }
    input, textarea { width: 100%; font: inherit; color: var(--fg); background: var(--bg); border: 2px solid var(--line);
                      border-radius: 10px; padding: 10px 12px; min-height: 48px; }
    input:focus, textarea:focus, button:focus, summary:focus { outline: 3px solid var(--accent); outline-offset: 2px; }
    .hint { font-size: 15px; color: var(--muted); margin-top: 4px; }
    button { width: 100%; margin-top: 20px; min-height: 52px; border: 0; border-radius: 12px; background: var(--accent);
             color: #08130b; font: 700 20px system-ui, sans-serif; cursor: pointer; }
    @media (prefers-color-scheme: light) { button { color: #ffffff; } }
    .error { color: var(--err); font-weight: 600; min-height: 1.4em; margin: 10px 0 0; }
    details { margin-top: 20px; color: var(--muted); font-size: 15px; }
    summary { cursor: pointer; }
    textarea { min-height: 120px; font: 14px/1.4 ui-monospace, monospace; }
  </style>
</head>
<body>
<main>
  <h1>Entrar al taller</h1>
  <p>Escribe tu nombre como quieres que aparezca en las partidas y en el torneo.</p>
  <form method="post" id="login" novalidate>
    <label for="nombre">Nombre</label>
    <input id="nombre" autocomplete="given-name" autocapitalize="words" maxlength="40">
    <label for="apellido">Apellido</label>
    <input id="apellido" autocomplete="family-name" autocapitalize="words" maxlength="40">
    <label for="correo">Correo <span class="hint">(opcional)</span></label>
    <input id="correo" type="email" autocomplete="email" inputmode="email" maxlength="120" aria-describedby="correo-ayuda">
    <div class="hint" id="correo-ayuda">Si lo escribes, vuelves a tu misma cuenta desde cualquier equipo. Si dos personas
      tienen el mismo nombre, que cada una escriba su correo.</div>
    <p class="error" id="error" role="alert"></p>
    <button type="submit">Entrar</button>

    <details>
      <summary>Opciones de desarrollo</summary>
      <label for="username">Sujeto (usuario)</label>
      <input id="username" name="username" autocomplete="off">
      <label for="claims">Claims (JSON)</label>
      <textarea id="claims" name="claims" spellcheck="false"></textarea>
    </details>
  </form>
</main>
<script>
  (function () {
    var form = document.getElementById('login');
    var val = function (id) { return document.getElementById(id).value.trim(); };
    // "José Pérez" → "jose-perez": el mismo nombre da el mismo sujeto (la misma cuenta)
    var slug = function (text) {
      return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    };
    form.addEventListener('submit', function (event) {
      var error = document.getElementById('error');
      if (val('username')) return; // opciones de desarrollo: se envía tal cual
      var nombre = val('nombre'), apellido = val('apellido'), correo = val('correo').toLowerCase();
      if (!nombre || !apellido) {
        event.preventDefault();
        error.textContent = 'Escribe tu nombre y tu apellido para entrar.';
        document.getElementById(nombre ? 'apellido' : 'nombre').focus();
        return;
      }
      var sujeto = correo || slug(nombre + ' ' + apellido);
      document.getElementById('username').value = sujeto;
      document.getElementById('claims').value = JSON.stringify({
        email: correo || (slug(nombre + ' ' + apellido) + '@taller.local'),
        email_verified: !!correo,
        given_name: nombre,
        family_name: apellido
      });
    });
  })();
</script>
</body>
</html>
