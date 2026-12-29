"""Guarda el reparto de zombis de las salas: src/net/horda/<mapa>.json, el mismo para todos los aparatos (deSala en src/world/zombies/spawn.js).

python tools/horda.py [--mira] [--url http://localhost:8321/] [mapa ...]
Hay que rehacerlo al cambiar el sitio de los zombis, el decorado o el terreno de un mapa. --mira: no escribe, solo dice si esta al dia.
Necesita el juego servido: npm run dev, o node tools/sala.mjs con --url de su puerto.
"""
import sys, json, time, argparse
from pathlib import Path
from shot import Page

AQUI = Path(__file__).resolve().parent.parent / "src/net/horda"
a = argparse.ArgumentParser(); a.add_argument("mapas", nargs="*"); a.add_argument("--mira", action="store_true"); a.add_argument("--url", default="http://localhost:8321/"); a = a.parse_args(); mal = 0
for mapa in a.mapas or ["sitges", "montserrat", "nuria", "tarragona"]:
    p = Page((960, 540), False, 0); p.quiet = True
    try:
        p.call("Page.navigate", url=f"{a.url}?mapa={mapa}&movil=0"); t = time.time()
        while not p.eval("!!window.__ready"):
            if time.time() - t > 90: raise SystemExit(f"{mapa}: no arranca")
            p.pump(0.3)
        d = json.loads(p.eval("JSON.stringify(__game.zombies.debug.reparto())"))
    finally: p.close()
    f = AQUI / f"{mapa}.json"; nou = '{"tipus":%s,\n"grups":%s,\n"gent":[\n%s\n]}\n' % (json.dumps(d["tipus"], separators=(",", ":")), json.dumps(d["grups"], separators=(",", ":")), ",\n".join(json.dumps(g, separators=(",", ":")) for g in d["gent"]))
    vell = f.read_text(encoding="utf8") if f.exists() else ""
    if a.mira: igual = vell == nou; mal += not igual; print(mapa, "al dia" if igual else "HA CAMBIADO: rehazlo")
    else: f.write_text(nou, encoding="utf8", newline="\n"); print(mapa, len(d["gent"]), "zombis", len(nou), "bytes", "(igual)" if vell == nou else "")
sys.exit(1 if mal else 0)
