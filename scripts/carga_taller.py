"""Prueba de carga del taller: varias partidas 1v1 a la vez y cuánto tarda cada jugada en llegarle al rival.

Uso: con ``make dev`` (o ``make dev-lan``) corriendo, ``make carga-taller`` (por omisión 12 partidas simultáneas).
Cada partida tiene dos jugadores ficticios (``carga-a<n>`` y ``carga-b<n>``) que juegan las mismas 12 jugadas. Para
cada jugada, el rival ya está esperando el cambio (long polling ``afterVersion``, el mismo aviso que usa el WebSocket)
y se mide desde que sale la jugada hasta que el rival la recibe. Objetivo del plan: p95 < 300 ms en la red local.

Solo biblioteca estándar; reutiliza el login y las llamadas de ``demo_seed.py``. No toca datos reales.
"""
from __future__ import annotations

import argparse
import statistics
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from demo_seed import BASE, call, login  # noqa: E402

JUGADAS = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6", "d2d4", "e5d4", "c3d4", "c5b4"]
OBJETIVO_P95_MS = 300


def persona(sub: str, nombre: str) -> dict:
    return {"sub": sub, "given_name": nombre, "family_name": "Carga"}


def preparar(n: int) -> tuple[str, str, int]:
    """Dos cuentas (se crean en su primer ingreso) y una partida 3+2 aceptada; devuelve los tokens y el id."""
    a = login(persona(f"carga-a{n}", f"Blancas{n}"))
    b = login(persona(f"carga-b{n}", f"Negras{n}"))
    call(a, "GET", "/api/users/me")
    b_id = call(b, "GET", "/api/users/me")["profile"]["id"]
    game = call(a, "POST", "/api/games", {"opponentId": b_id, "minutes": 3, "incrementSeconds": 2,
                                           "color": "WHITE", "rated": False})
    call(b, "POST", f"/api/games/{game['id']}/accept")
    return a, b, game["id"]


def jugar(a: str, b: str, gid: int) -> list[float]:
    """Las 12 jugadas; para cada una, ms desde que sale la jugada hasta que el rival la recibe por long polling."""
    demoras = []
    version = call(a, "GET", f"/api/games/{gid}")["version"]
    for i, uci in enumerate(JUGADAS):
        mueve, espera = (a, b) if i % 2 == 0 else (b, a)
        recibido: dict = {}

        def esperar(token=espera, v=version):
            recibido["estado"] = call(token, "GET", f"/api/games/{gid}?afterVersion={v}")
            recibido["t"] = time.perf_counter()

        hilo = threading.Thread(target=esperar)
        hilo.start()
        time.sleep(0.05)  # el long poll ya quedó esperando en el servidor
        t0 = time.perf_counter()
        call(mueve, "POST", f"/api/games/{gid}/moves", {"uci": uci})
        hilo.join(timeout=30)
        if "t" not in recibido or recibido["estado"]["version"] <= version:
            raise SystemExit(f"Partida {gid}: el rival no recibió {uci}")
        demoras.append((recibido["t"] - t0) * 1000)
        version = recibido["estado"]["version"]
    call(a, "POST", f"/api/games/{gid}/resign")
    return demoras


def percentil(valores: list[float], p: float) -> float:
    ordenados = sorted(valores)
    return ordenados[min(len(ordenados) - 1, round(p / 100 * (len(ordenados) - 1)))]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--partidas", type=int, default=12)
    parser.add_argument("--informe", help="archivo Markdown donde dejar el resultado")
    args = parser.parse_args()

    print(f"Preparando {args.partidas} partidas contra {BASE}…")
    with ThreadPoolExecutor(max_workers=args.partidas) as pool:
        partidas = list(pool.map(preparar, range(1, args.partidas + 1)))
    print("Jugando todas a la vez…")
    inicio = time.perf_counter()
    with ThreadPoolExecutor(max_workers=args.partidas) as pool:
        demoras = [d for lista in pool.map(lambda p: jugar(*p), partidas) for d in lista]
    total = time.perf_counter() - inicio

    p50, p95, maximo = statistics.median(demoras), percentil(demoras, 95), max(demoras)
    ok = p95 < OBJETIVO_P95_MS
    resumen = (f"{args.partidas} partidas simultáneas, {len(demoras)} jugadas en {total:.1f} s · jugada → rival: "
               f"p50 {p50:.0f} ms, p95 {p95:.0f} ms, máx. {maximo:.0f} ms · objetivo p95 < {OBJETIVO_P95_MS} ms: "
               f"{'cumple' if ok else 'NO cumple'}")
    print(resumen)
    if args.informe:
        Path(args.informe).write_text(
            f"# Carga del taller ({datetime.now():%d-%m-%Y %H:%M})\n\n"
            f"Contra `{BASE}` con `scripts/carga_taller.py`.\n\n{resumen}\n", encoding="utf-8")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
