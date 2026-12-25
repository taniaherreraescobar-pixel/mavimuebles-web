"""Baja las texturas, los cielos y los objetos que usan los renders. Todo es de Poly Haven, con licencia CC0
(uso libre, también comercial y sin nombrar al autor).

    python bajar_recursos.py <carpeta>
"""
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SALIDA = Path(sys.argv[1])
CIELOS = ["studio_garden", "suburban_garden"]
TEXTURAS = ["laminate_floor_02", "oak_veneer_01", "white_oak_veneer", "walnut_veneer_02"]
OBJETOS = ["potted_plant_01", "potted_plant_02", "potted_plant_04", "ceramic_vase_02", "ceramic_vase_04", "wooden_bowl_02", "wooden_cutting_board", "lemon", "food_lime_01", "food_apple_01", "brass_pot_02"]


def pedir(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "renders-cocinas/1.0"}), timeout=120).read()


def bajar(url, destino):
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(pedir(url))


def archivos(clave):
    return json.loads(pedir(f"https://api.polyhaven.com/files/{clave}"))


def cielo(k):
    bajar(archivos(k)["hdri"]["4k"]["hdr"]["url"], SALIDA / f"{k}.hdr")


def textura(k):
    a = archivos(k)
    for mapa, nombre in [("Diffuse", "color"), ("Rough", "aspereza"), ("nor_gl", "relieve")]:
        bajar(a[mapa]["2k"]["jpg"]["url"], SALIDA / k / f"{nombre}.jpg")
    lado = json.loads(pedir(f"https://api.polyhaven.com/info/{k}")).get("dimensions", [1000])[0] / 1000
    (SALIDA / k / "lado.txt").write_text(str(lado))


def objeto(k):
    g = archivos(k)["gltf"]["2k"]["gltf"]
    bajar(g["url"], SALIDA / k / f"{k}.gltf")
    for ruta, dato in g["include"].items():
        destino = (SALIDA / k / ruta).resolve()
        if not destino.is_relative_to((SALIDA / k).resolve()):
            raise ValueError(f"Ruta fuera de la carpeta: {ruta}")
        bajar(dato["url"], destino)


with ThreadPoolExecutor(6) as ex:
    tareas = [ex.submit(f, k) for f, ks in [(cielo, CIELOS), (textura, TEXTURAS), (objeto, OBJETOS)] for k in ks]
    for t in tareas:
        t.result()
print("Recursos listos en", SALIDA)
