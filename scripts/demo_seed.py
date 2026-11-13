"""Deja el stack local listo para presentar ChessQuery: club, torneos, sala y cuentas de demostración.

Uso: con ``make dev`` corriendo, ``make demo-seed``. Se puede repetir: busca lo que ya existe antes de crearlo.
``make token`` (``--token <persona>``) imprime el token de una persona de la demo para Swagger o curl.
Todo es ficticio (nombres inventados, correos @demo.chessquery.cl, sin RUT). Solo biblioteca estándar.

Entra con el mismo IdP simulado que la web: el formulario de login del flujo ``authorization_code`` (sujeto + claims,
como haría Entra) y después ``/token``. Luego llama a las mismas APIs que usa la web, por el proxy de Vite.
"""
from __future__ import annotations

import json
import os
import random
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import date

BASE = os.environ.get("DEMO_BASE_URL", "http://localhost:5173")
IDP = os.environ.get("DEMO_IDP_URL", "http://localhost:8090/chessquery")
CLIENT_ID = os.environ.get("DEMO_CLIENT_ID", "chessquery-web")
REDIRECT = f"{BASE}/app"
# make dev-lan: la web usa el certificado de mkcert; se confía en su CA solo para estas llamadas.
CA_FILE = os.environ.get("DEMO_CA_FILE")
HTTPS = urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=CA_FILE) if CA_FILE else None)
urllib.request.install_opener(urllib.request.build_opener(HTTPS))

FIRST = ["Tomás", "Valentina", "Matías", "Catalina", "Benjamín", "Javiera", "Vicente", "Antonia", "Joaquín",
         "Isidora", "Martín", "Florencia", "Agustín", "Josefa", "Lucas", "Emilia"]
LAST = ["González", "Muñoz", "Rojas", "Díaz", "Pérez", "Soto", "Contreras", "Silva", "Martínez", "Sepúlveda",
        "Morales", "Fuentes", "Hernández", "Torres", "Araya", "Flores"]

# El sujeto es el que arma la página de login del taller con ese nombre y apellido (infra/mock-oidc/login.ftl): para
# entrar como la organizadora basta escribir «Profe» y «Demo».
PEOPLE = {
    "organizadora": {"sub": "profe-demo", "given_name": "Profe", "family_name": "Demo"},
    "jugadora": {"sub": "valentina-nueva", "given_name": "Valentina", "family_name": "Nueva"},
    "jugador": {"sub": "tomas-conectado", "given_name": "Tomás", "family_name": "Conectado"},
}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):  # el código viaja en el Location del 302: no hay que seguirlo
        return None


def claims_of(person: dict) -> dict:
    """Las mismas claims que arma la página del taller sin correo (email sintético, no verificado)."""
    return {"email": f"{person['sub']}@taller.local", "email_verified": False,
            "given_name": person["given_name"], "family_name": person["family_name"]}


def login(person: dict) -> str:
    """Access token del IdP simulado para esa persona (mismo flujo que el navegador)."""
    query = urllib.parse.urlencode({"client_id": CLIENT_ID, "redirect_uri": REDIRECT, "response_type": "code",
                                    "scope": "openid profile email", "state": "demo", "nonce": "demo"})
    form = urllib.parse.urlencode({"username": person["sub"], "claims": json.dumps(claims_of(person))}).encode()
    opener = urllib.request.build_opener(_NoRedirect, HTTPS)
    try:
        opener.open(urllib.request.Request(f"{IDP}/authorize?{query}", data=form, method="POST"))
        raise SystemExit("El IdP simulado no devolvió el código de autorización")
    except urllib.error.HTTPError as e:  # 302 esperado
        location = e.headers.get("Location", "")
    code = urllib.parse.parse_qs(urllib.parse.urlparse(location).query)["code"][0]
    body = urllib.parse.urlencode({"grant_type": "authorization_code", "code": code, "redirect_uri": REDIRECT,
                                   "client_id": CLIENT_ID}).encode()
    with urllib.request.urlopen(urllib.request.Request(f"{IDP}/token", data=body)) as resp:
        return json.load(resp)["access_token"]


def call(token: str, method: str, path: str, body: dict | None = None, ok_missing: bool = False):
    """Llama a la API como la web. Con ``ok_missing`` un 404 devuelve None en vez de cortar la semilla."""
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{BASE}{path}", data=data, method=method,
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as resp:
            text = resp.read().decode()
            return json.loads(text) if text else None
    except urllib.error.HTTPError as e:
        if ok_missing and e.code == 404:
            return None
        raise SystemExit(f"{method} {path} → {e.code} {e.read().decode()[:300]}") from None


def roster_rows() -> list[dict]:
    """16 jugadores ficticios con ELO nacional entre 1300 y 2100 (semilla fija: siempre los mismos)."""
    rng = random.Random(2026)
    # El correo identifica al jugador entre clubes: va con la organizadora de la semilla, para que una base local que ya
    # tenía otra semilla no deje al club nuevo sin roster
    org = PEOPLE["organizadora"]["sub"]
    return [{"firstName": FIRST[i], "lastName": f"{LAST[i]} Demo", "email": f"alumno{i + 1:02d}.{org}@demo.chessquery.cl",
             "eloNational": rng.randrange(1300, 2100, 10), "tags": ["demo"]} for i in range(16)]


def ensure_club(org: str) -> list[dict]:
    if call(org, "GET", "/api/organizations/me", ok_missing=True) is None:
        call(org, "POST", "/api/organizations", {"name": "Club Demo Andino", "city": "Santiago"})
    report = call(org, "POST", "/api/organizations/me/roster/import", {"rows": roster_rows()})
    print(f"  roster: {report['created']} nuevos, {report['duplicates']} ya estaban")
    return [p for p in call(org, "GET", "/api/organizations/me/roster") if "demo" in (p.get("tags") or [])]


def ensure_tournament(org: str, name: str, body: dict) -> dict:
    mine = call(org, "GET", "/api/tournaments/mine")["organized"]
    existing = next((t for t in mine if t["name"] == name and t["status"] != "FINISHED"), None)
    if existing:
        return existing
    return call(org, "POST", "/api/tournaments", {"name": name, "city": "Santiago", "region": "Metropolitana",
                                                  "startDate": date.today().isoformat(), **body})["tournament"]


def play_round(org: str, tid: int) -> None:
    """Genera la ronda siguiente y carga resultados verosímiles (gana el de más rating, a veces tablas)."""
    rnd = call(org, "POST", f"/api/tournaments/{tid}/rounds")
    for b in rnd["boards"]:
        if b["black"] is None or b["result"] is not None:
            continue
        white, black = (b["white"]["rating"] or 0), (b["black"]["rating"] or 0)
        result = "DRAW" if abs(white - black) < 60 else ("WHITE_WINS" if white > black else "BLACK_WINS")
        call(org, "PUT", f"/api/tournaments/{tid}/rounds/{rnd['number']}/boards/{b['board']}", {"result": result})


def ensure_league(org: str, roster: list[dict]) -> dict:
    """Torneo en curso con 2 rondas jugadas: la pantalla del monitor tiene datos desde el primer minuto."""
    t = ensure_tournament(org, "Liga Demo", {"format": "SWISS", "rounds": 4, "baseMinutes": 15, "incrementSeconds": 10})
    if t["status"] == "OPEN" and t["playerCount"] == 0:
        call(org, "POST", f"/api/tournaments/{t['id']}/registrations/bulk", {"playerIds": [p["id"] for p in roster[:8]]})
    while t["currentRound"] < 2:
        play_round(org, t["id"])
        t = call(org, "GET", f"/api/public/tournaments/{t['id']}")["tournament"]
    return t


def ensure_open(org: str, roster: list[dict]) -> dict:
    """Torneo abierto con cupo y acreditación por QR: se acredita en vivo durante la demo."""
    t = ensure_tournament(org, "Abierto Demo", {"format": "SWISS", "rounds": 5, "baseMinutes": 10, "incrementSeconds": 5,
                                                "maxPlayers": 24, "checkinRequired": True})
    if t["playerCount"] == 0:
        call(org, "POST", f"/api/tournaments/{t['id']}/registrations/bulk", {"playerIds": [p["id"] for p in roster[8:]]})
    return t


def ensure_room(org: str) -> dict:
    mine = call(org, "GET", "/api/rooms/mine")["organized"]
    existing = next((r for r in mine if r["name"] == "Clase 4°B" and r["status"] != "CLOSED"), None)
    return existing or call(org, "POST", "/api/rooms", {"name": "Clase 4°B", "boards": 4, "maxPlayers": 10,
                                                        "minutes": 10, "incrementSeconds": 0})


# Partida de ejemplo para la mesa 1 de la ronda 1 de la Liga (una apertura española): la pantalla de la sala la
# reproduce como «partida destacada» desde el primer minuto.
SAMPLE_GAME = ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O"]


def ensure_sample_game(org: str, tid: int) -> None:
    """Publica la partida de ejemplo si la mesa aún no tiene una (como si el árbitro la hubiera pasado de la planilla)."""
    if call(org, "GET", f"/api/public/tournaments/{tid}/games/1/1", ok_missing=True) is None:
        call(org, "POST", f"/api/tournaments/{tid}/rounds/1/boards/1/game/publish", {"moves": SAMPLE_GAME})


def ensure_demo_board(org: str, room_id: int) -> None:
    """Pizarra del docente con un ejercicio listo (la oposición), oculta: el docente la muestra cuando quiera."""
    room = call(org, "GET", f"/api/rooms/{room_id}")
    if room.get("demo") and room["demo"].get("note"):
        return
    call(org, "PUT", f"/api/rooms/{room_id}/demo", {"fen": "4k3/8/8/4P3/4K3/8/8/8 w - - 0 1", "moves": [], "cursor": 0,
                                                    "marks": None, "note": "Juegan las blancas: ¿cómo ganan la oposición?",
                                                    "visible": False})


def ensure_friends(a: str, b: str, b_id: int, a_id: int) -> None:
    status = call(a, "GET", f"/api/friends/status/{b_id}")["status"]
    if status == "NONE":
        status = call(a, "POST", "/api/friends/requests", {"addresseeId": b_id})["status"]
    if status != "FRIENDS":
        request_id = call(b, "GET", f"/api/friends/status/{a_id}")["requestId"]
        call(b, "POST", f"/api/friends/requests/{request_id}/accept")


def main() -> None:
    print(f"== Semilla de demo contra {BASE}")
    tokens = {k: login(p) for k, p in PEOPLE.items()}
    ids = {k: call(t, "GET", "/api/users/me")["profile"]["id"] for k, t in tokens.items()}
    org = tokens["organizadora"]
    call(org, "PUT", "/api/users/me/profile", {"welcomed": True, "region": "Metropolitana"})

    roster = ensure_club(org)
    league = ensure_league(org, roster)
    open_t = ensure_open(org, roster)
    room = ensure_room(org)
    ensure_sample_game(org, league["id"])
    ensure_demo_board(org, room["id"])
    # Tomás ya pasó la bienvenida y vinculó Lichess y Chess.com (los dobles locales responden a usernames «e2e…»);
    # Valentina queda sin tocar: al entrar ve el asistente de bienvenida.
    call(tokens["jugador"], "PUT", "/api/users/me/profile", {
        "welcomed": True, "preferredCategory": "BLITZ", "region": "Valparaíso",
        # Únicos por persona de la semilla (una base con otra semilla ya los tiene tomados)
        "lichessUsername": f"e2e_{PEOPLE['jugador']['sub'].replace('-', '_')}", "chesscomUsername": f"e2e-{PEOPLE['jugador']['sub']}"})
    ensure_friends(tokens["jugador"], tokens["jugadora"], ids["jugadora"], ids["jugador"])

    print("\n== Listo. Para entrar: «Entrar como jugador» u «organizador» y escribir el nombre y el apellido:")
    for key, person in PEOPLE.items():
        print(f"  {key:13} nombre: {person['given_name']:10} apellido: {person['family_name']}")
    print("\n== Qué mostrar")
    print(f"  Monitor de la sala (Liga Demo): {BASE}/torneos/{league['id']}/pantalla")
    print(f"  Seguir a un jugador (apoderado): {BASE}/torneos/{league['id']}")
    print(f"  Acreditar con QR (Abierto Demo): {BASE}/club/torneos/{open_t['id']}/acreditacion")
    print(f"  Sala de clase «{room['name']}»: {BASE}/club/salas/{room['id']}  · código para alumnos: {room['code']}")
    print(f"  Pizarra del docente en el proyector: {BASE}/club/salas/{room['id']}/pizarra?modo=proyector")
    print(f"  Planilla de una mesa (foto o a mano): {BASE}/club/torneos/{league['id']}/rondas/2/mesas/1")
    print(f"  Partida publicada (pública): {BASE}/torneos/{league['id']}/partidas/1/1")
    print(f"  Bienvenida: entrar como {PEOPLE['jugadora']['given_name']} {PEOPLE['jugadora']['family_name']} → {BASE}/app")


def print_token(who: str) -> None:
    """`make token`: access token de una persona de la demo, para «Authorize» en Swagger o para curl."""
    if who not in PEOPLE:
        sys.exit(f"Persona desconocida: {who}. Opciones: {', '.join(PEOPLE)}")
    print(login(PEOPLE[who]))


if __name__ == "__main__":
    try:
        if len(sys.argv) == 3 and sys.argv[1] == "--token":
            print_token(sys.argv[2])
        else:
            main()
    except urllib.error.URLError as e:
        sys.exit(f"No hay stack local en {BASE} o {IDP} ({e.reason}). Levántalo con `make dev`.")
