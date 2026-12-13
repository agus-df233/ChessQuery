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
    /* Colores de la marca «Club» (docs/marca/manual-de-marca.html): claro principal y el mismo tono de noche */
    :root { --bg: #f7f3eb; --card: #fefcf7; --fg: #152127; --muted: #48555c; --line: #58666d; --accent: #006871; --err: #ac2722; }
    @media (prefers-color-scheme: dark) {
      :root { --bg: #111a1d; --card: #1a262a; --fg: #f1eee7; --muted: #bcb7ad; --line: #7a898f; --accent: #6ac9ce; --err: #fe8b83; }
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
             color: #fefcf7; font: 700 20px system-ui, sans-serif; cursor: pointer; }
    @media (prefers-color-scheme: dark) { button { color: #0b181c; } }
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
    // «Probar sin compromiso» de la portada: entra directo a una cuenta de ejemplo de make demo-seed (solo estas dos)
    var DEMO = { 'profe-demo': ['Profe', 'Demo'], 'valentina-nueva': ['Valentina', 'Nueva'] };
    var hint = new URLSearchParams(window.location.search).get('login_hint');
    if (hint && DEMO[hint]) {
      document.querySelector('main h1').textContent = 'Entrando a la cuenta de ejemplo…';
      document.getElementById('username').value = hint;
      document.getElementById('claims').value = JSON.stringify({
        email: hint + '@taller.local', email_verified: false, given_name: DEMO[hint][0], family_name: DEMO[hint][1]
      });
      form.submit();
      return;
    }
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
