#!/usr/bin/env python3
"""Arma chessquery-deck.html: reemplaza cada {{nombre}} de deck.fuente.html por capturas/nombre.webp en base64 y cada
{{json:nombre}} por capturas/nombre.json (el recorrido del jugador que genera capturas.cjs).

Uso: python3 docs/demo/deck/armar.py
El resultado es un solo archivo que funciona sin internet (salvo las fuentes de Google).
"""
import base64
import json
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
FUENTE = AQUI / "deck.fuente.html"
SALIDA = AQUI / "chessquery-deck.html"


def data_uri(nombre: str) -> str:
    archivo = AQUI / "capturas" / f"{nombre}.webp"
    if not archivo.is_file():
        sys.exit(f"Falta la captura {archivo.relative_to(AQUI)} (córrela con capturas.cjs)")
    return "data:image/webp;base64," + base64.b64encode(archivo.read_bytes()).decode()


def json_de(nombre: str) -> str:
    archivo = AQUI / "capturas" / f"{nombre}.json"
    if not archivo.is_file():
        sys.exit(f"Falta {archivo.relative_to(AQUI)} (córrelo con capturas.cjs)")
    return json.dumps(json.loads(archivo.read_text(encoding="utf-8")), ensure_ascii=False)


def main() -> None:
    html = FUENTE.read_text(encoding="utf-8")
    for nombre in sorted(set(re.findall(r"\{\{json:([a-z0-9-]+)\}\}", html))):
        html = html.replace("{{json:" + nombre + "}}", json_de(nombre))
    usadas = sorted(set(re.findall(r"\{\{([a-z0-9-]+)\}\}", html)))
    for nombre in usadas:
        html = html.replace("{{" + nombre + "}}", data_uri(nombre))
    if "{{" in html:
        sys.exit("Quedó un marcador sin reemplazar: revisa los nombres en deck.fuente.html")
    SALIDA.write_text(html, encoding="utf-8")
    print(f"{SALIDA.name}: {len(html) // 1024} KB, {len(usadas)} capturas ({', '.join(usadas)})")


if __name__ == "__main__":
    main()
