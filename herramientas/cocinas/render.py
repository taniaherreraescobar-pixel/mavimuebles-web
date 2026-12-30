"""Convierte una distribución de cocina en una foto realista con Blender (Cycles), sin abrir ninguna ventana.

    python render.py --cocinas cocinas.json --recursos <carpeta> --salida <carpeta> --clave u [--vista alta|ancha]
                     [--ancho 1080] [--muestras 200] [--boceto]

`cocinas.json` lo escribe exportar.mjs y los recursos los baja bajar_recursos.py. Con --boceto saca además las
líneas del mueble desde la misma cámara. Toda imagen que salga de aquí se publica como "Imagen referencial".
Las medidas entran en cm y se pasan a metros en caja() y sus parientes.
"""
import argparse
import json
import math
import random
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

ap = argparse.ArgumentParser()
for a in ("cocinas", "recursos", "salida", "clave"):
    ap.add_argument(f"--{a}", required=True)
ap.add_argument("--vista", default="alta")
ap.add_argument("--ancho", type=int, default=1080)
ap.add_argument("--muestras", type=int, default=200)
ap.add_argument("--hilos", type=int, default=0)
ap.add_argument("--boceto", action="store_true")
ap.add_argument("--tono", default="AgX")
ap.add_argument("--look", default="AgX - Medium High Contrast")
ap.add_argument("--zona", default="", help="x0,y0,x1,y1 de 0 a 1, desde abajo a la izquierda: revela solo ese pedazo")
ap.add_argument("--solo-boceto", action="store_true")
A = ap.parse_args()

D = next(d for d in json.load(open(A.cocinas)) if d["clave"] == A.clave)
REC = Path(A.recursos)
MANILLAS = Path(__file__).resolve().parents[2] / "public/3d/manillas"
CM = 0.01
azar = random.Random(D["clave"])
SALA = D["sala"]
BASE, ZOC = D["alturas"]["base"], D["alturas"]["zocalo"]
AEREO0, AEREO1 = D["alturas"]["aereo"]
FBAJO, FAEREO = D["alturas"]["fondoBajo"], D["alturas"]["fondoAereo"]
ESP = D["cubierta"]["espesor"]
TAPA = BASE - ESP  # donde terminan los muebles bajos
ALTO_TORRE = AEREO1
GOLA = D["tirador"]["modelo"].startswith("gola")

bpy.ops.wm.read_factory_settings(use_empty=True)
escena = bpy.context.scene


# Colores y materiales --------------------------------------------------------------
def lineal(h):
    v = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


MATS = {}


class Nodos:
    """Un material con su Principled a mano y un atajo para agregar nodos."""

    def __init__(self, nombre):
        self.m = bpy.data.materials.new(nombre)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.sal = self.t.nodes.new("ShaderNodeOutputMaterial")
        self.p = self.t.nodes.new("ShaderNodeBsdfPrincipled")
        self.unir(self.p.outputs[0], self.sal.inputs["Surface"])

    def nodo(self, tipo, entradas=None, **props):
        n = self.t.nodes.new(tipo)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (entradas or {}).items():
            if isinstance(v, bpy.types.NodeSocket):
                self.unir(v, n.inputs[k])
            else:
                n.inputs[k].default_value = v
        return n

    def unir(self, a, b):
        self.t.links.new(a, b)

    def poner(self, **valores):
        nombres = {"color": "Base Color", "aspereza": "Roughness", "metal": "Metallic", "ior": "IOR", "barniz": "Coat Weight", "barniz_aspereza": "Coat Roughness", "brillo": "Specular IOR Level"}
        for k, v in valores.items():
            s = self.p.inputs[nombres[k]]
            if isinstance(v, bpy.types.NodeSocket):
                self.unir(v, s)
            else:
                s.default_value = (*v, 1) if k == "color" else v
        return self

    def uv(self, escala=1.0, giro=0.0):
        c = self.nodo("ShaderNodeTexCoord")
        m = self.nodo("ShaderNodeMapping", {"Vector": c.outputs["UV"], "Scale": (escala, escala, escala), "Rotation": (0, 0, giro)})
        return m.outputs[0]

    def relieve(self, altura, distancia, fuerza=1.0, normal=None):
        n = self.nodo("ShaderNodeBump", {"Height": altura, "Distance": distancia, "Strength": fuerza})
        if normal is not None:
            self.unir(normal, n.inputs["Normal"])
        self.unir(n.outputs[0], self.p.inputs["Normal"])
        return n.outputs[0]

    def mezcla(self, factor, a, b, modo="MIX"):
        n = self.nodo("ShaderNodeMix", data_type="RGBA", blend_type=modo)
        for i, v in ((0, factor), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket):
                self.unir(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v if i == 0 else (*v, 1)
        return n.outputs[2]


def guardar(f):
    def g(*a):
        k = (f.__name__, *a)
        if k not in MATS:
            MATS[k] = f(*a)
        return MATS[k]

    return g


@guardar
def liso(color, aspereza=0.5, metal=0.0, barniz=0.0):
    n = Nodos(f"liso{color}").poner(color=lineal(color), aspereza=aspereza, metal=metal, barniz=barniz, barniz_aspereza=0.08)
    return n.m


def imagen(clave, mapa, datos=False):
    im = bpy.data.images.load(str(REC / clave / f"{mapa}.jpg"), check_existing=True)
    if datos:
        im.colorspace_settings.name = "Non-Color"
    return im


@guardar
def tono_medio(clave):
    """Color promedio de una textura, para llevarla al tono exacto del catálogo sin perder la veta."""
    im = imagen(clave, "color")
    px = np.empty(len(im.pixels), dtype=np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(-1, 4)[::97, :3]
    return tuple(np.where(px <= 0.04045, px / 12.92, ((px + 0.055) / 1.055) ** 2.4).mean(axis=0))


VETA = {"nogal": ("walnut_veneer_02", math.pi / 2)}


@guardar
def madera(clave, hexa, aspereza=0.42):
    textura, giro = next((v for k, v in VETA.items() if clave.startswith(k)), ("white_oak_veneer", 0))
    lado = float((REC / textura / "lado.txt").read_text())
    n = Nodos(f"madera-{clave}")
    uv = n.uv(1 / lado, giro)
    c = n.nodo("ShaderNodeTexImage", {"Vector": uv}, image=imagen(textura, "color"))
    r = n.nodo("ShaderNodeTexImage", {"Vector": uv}, image=imagen(textura, "relieve", True))
    factor = tuple(min(4, a / max(b, 1e-3)) for a, b in zip(lineal(hexa), tono_medio(textura)))
    # La melamina es una impresión: su veta tiene menos contraste que la chapa de madera de la textura.
    tenido = n.mezcla(1.0, c.outputs[0], factor, "MULTIPLY")
    n.poner(color=n.mezcla(0.3, tenido, lineal(hexa)), aspereza=aspereza)
    nm = n.nodo("ShaderNodeNormalMap", {"Color": r.outputs[0], "Strength": 0.35})
    n.unir(nm.outputs[0], n.p.inputs["Normal"])
    return n.m


@guardar
def melamina(clave, hexa, familia):
    if familia == "madera":
        return madera(clave, hexa)
    # El revelado satura un poco los tonos medios: se compensa para que quede como en la carta de color.
    c = lineal(hexa)
    gris = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    n = Nodos(f"melamina-{clave}").poner(color=tuple(x + (gris - x) * 0.2 for x in c), aspereza=0.38)
    # El grano finísimo de la melamina: apenas quiebra el reflejo.
    ruido = n.nodo("ShaderNodeTexNoise", {"Vector": n.uv(), "Scale": 900.0, "Detail": 2.0})
    n.relieve(ruido.outputs[0], 0.00006, 0.6)
    return n.m


@guardar
def cubierta():
    c = D["cubierta"]
    if c["aspecto"] == "madera":
        return madera(c["clave"], c["hex"], 0.35)
    n = Nodos("cubierta")
    uv = n.uv()
    base = lineal(c["hex"])
    pulido = c["material"] == "cuarzo"
    color = base
    if c["vetas"]:
        torcido = n.nodo("ShaderNodeTexNoise", {"Vector": uv, "Scale": 1.6, "Detail": 6.0, "Roughness": 0.6, "Distortion": 1.1})
        filo = n.nodo("ShaderNodeMath", {0: torcido.outputs[0], 1: 0.5}, operation="SUBTRACT")
        filo = n.nodo("ShaderNodeMath", {0: filo.outputs[0]}, operation="ABSOLUTE")
        veta = n.nodo("ShaderNodeMapRange", {"Value": filo.outputs[0], "From Min": 0.0, "From Max": 0.022, "To Min": 1.0, "To Max": 0.0})
        parche = n.nodo("ShaderNodeTexNoise", {"Vector": uv, "Scale": 2.3, "Detail": 2.0})
        parche = n.nodo("ShaderNodeMapRange", {"Value": parche.outputs[0], "From Min": 0.42, "From Max": 0.68, "To Min": 0.0, "To Max": 0.62})
        cuanto = n.nodo("ShaderNodeMath", {0: veta.outputs[0], 1: parche.outputs[0]}, operation="MULTIPLY")
        color = n.mezcla(cuanto.outputs[0], base, tuple(x * 0.38 for x in base))
    else:
        punto = n.nodo("ShaderNodeTexVoronoi", {"Vector": uv, "Scale": 260.0})
        pinta = n.nodo("ShaderNodeMapRange", {"Value": punto.outputs["Distance"], "From Min": 0.10, "From Max": 0.2, "To Min": 0.35, "To Max": 0.0})
        color = n.mezcla(pinta.outputs[0], base, tuple(x * 0.55 for x in base))
    n.poner(color=color, aspereza=0.14 if pulido else 0.35)
    return n.m


@guardar
def azulejo(hexa):
    n = Nodos(f"azulejo{hexa}")
    uv = n.uv()
    e = {"Vector": uv, "Scale": 1.0, "Mortar Size": 0.0016, "Mortar Smooth": 0.25, "Brick Width": 0.2, "Row Height": 0.075, "Color1": (0, 0, 0, 1), "Color2": (1, 1, 1, 1), "Mortar": (0, 0, 0, 1)}
    b = n.nodo("ShaderNodeTexBrick", e, offset=0.5)
    base = lineal(hexa)
    cambia = n.mezcla(b.outputs["Color"], tuple(x * 0.93 for x in base), base)
    n.poner(color=n.mezcla(b.outputs["Fac"], cambia, (0.62, 0.61, 0.59)), aspereza=0.1)
    onda = n.nodo("ShaderNodeTexNoise", {"Vector": uv, "Scale": 9.0, "Detail": 1.0})
    normal = n.relieve(onda.outputs[0], 0.0035, 0.35)
    junta = n.nodo("ShaderNodeMath", {0: 1.0, 1: b.outputs["Fac"]}, operation="SUBTRACT")
    n.relieve(junta.outputs[0], 0.0012, 1.0, normal)
    return n.m


PISOS_MADERA = {"madera": "#b8a184", "madera-oscura": "#5c493a"}


@guardar
def piso():
    if D["piso"] in PISOS_MADERA:
        lado = float((REC / "laminate_floor_02/lado.txt").read_text())
        n = Nodos("piso")
        uv = n.uv(1 / lado, math.pi / 2)
        c = n.nodo("ShaderNodeTexImage", {"Vector": uv}, image=imagen("laminate_floor_02", "color"))
        a = n.nodo("ShaderNodeTexImage", {"Vector": uv}, image=imagen("laminate_floor_02", "aspereza", True))
        r = n.nodo("ShaderNodeTexImage", {"Vector": uv}, image=imagen("laminate_floor_02", "relieve", True))
        factor = tuple(a_ / b_ for a_, b_ in zip(lineal(PISOS_MADERA[D["piso"]]), tono_medio("laminate_floor_02")))
        n.poner(color=n.mezcla(1.0, c.outputs[0], factor, "MULTIPLY"), aspereza=a.outputs[0])
        nm = n.nodo("ShaderNodeNormalMap", {"Color": r.outputs[0], "Strength": 0.5})
        n.unir(nm.outputs[0], n.p.inputs["Normal"])
        return n.m
    base = lineal("#d9d4cb" if D["piso"] == "porcelanato-claro" else "#a9a6a1")
    n = Nodos("piso")
    uv = n.uv()
    b = n.nodo("ShaderNodeTexBrick", {"Vector": uv, "Scale": 1.0, "Mortar Size": 0.0013, "Mortar Smooth": 0.1, "Brick Width": 0.6, "Row Height": 0.6, "Color1": (0, 0, 0, 1), "Color2": (1, 1, 1, 1)}, offset=0.0)
    nube = n.nodo("ShaderNodeTexNoise", {"Vector": uv, "Scale": 3.0, "Detail": 9.0, "Roughness": 0.62})
    palmeta = n.mezcla(nube.outputs[0], tuple(x * 0.78 for x in base), tuple(min(1, x * 1.18) for x in base))
    palmeta = n.mezcla(n.nodo("ShaderNodeMath", {0: b.outputs["Color"], 1: 0.10}, operation="MULTIPLY").outputs[0], palmeta, tuple(x * 0.6 for x in base))
    n.poner(color=n.mezcla(b.outputs["Fac"], palmeta, tuple(x * 0.5 for x in base)), aspereza=0.3)
    junta = n.nodo("ShaderNodeMath", {0: 1.0, 1: b.outputs["Fac"]}, operation="SUBTRACT")
    n.relieve(junta.outputs[0], 0.001)
    return n.m


@guardar
def pintura(hexa):
    n = Nodos("pintura").poner(color=lineal(hexa), aspereza=0.85)
    g = n.nodo("ShaderNodeTexCoord")
    ruido = n.nodo("ShaderNodeTexNoise", {"Vector": g.outputs["Object"], "Scale": 220.0, "Detail": 3.0})
    n.relieve(ruido.outputs[0], 0.0004, 0.35)
    return n.m


@guardar
def acero():
    n = Nodos("acero").poner(color=lineal("#c9cacb"), metal=1.0)
    c = n.nodo("ShaderNodeTexCoord")
    m = n.nodo("ShaderNodeMapping", {"Vector": c.outputs["UV"], "Scale": (4.0, 900.0, 1.0)})
    ruido = n.nodo("ShaderNodeTexNoise", {"Vector": m.outputs[0], "Scale": 1.0, "Detail": 2.0})
    a = n.nodo("ShaderNodeMapRange", {"Value": ruido.outputs[0], "To Min": 0.24, "To Max": 0.38})
    n.poner(aspereza=a.outputs[0])
    return n.m


@guardar
def vidrio():
    """Vidrio de ventana: deja pasar la luz sin ruido y refleja un poco de lado."""
    n = Nodos("vidrio")
    t, g = n.nodo("ShaderNodeBsdfTransparent"), n.nodo("ShaderNodeBsdfGlossy", {"Roughness": 0.0})
    # Por la cara de atrás Blender invierte el índice y el vidrio se vuelve espejo: se le entrega ya invertido.
    atras = n.nodo("ShaderNodeNewGeometry").outputs["Backfacing"]
    ior = n.nodo("ShaderNodeMapRange", {"Value": atras, "To Min": 1.35, "To Max": 1 / 1.35})
    f = n.nodo("ShaderNodeFresnel", {"IOR": ior.outputs[0]})
    x = n.nodo("ShaderNodeMixShader")
    for a, b in ((f.outputs[0], x.inputs[0]), (t.outputs[0], x.inputs[1]), (g.outputs[0], x.inputs[2]), (x.outputs[0], n.sal.inputs["Surface"])):
        n.unir(a, b)
    return n.m


@guardar
def luminoso(hexa, fuerza):
    n = Nodos("luminoso")
    e = n.nodo("ShaderNodeEmission", {"Color": (*lineal(hexa), 1), "Strength": fuerza})
    n.unir(e.outputs[0], n.sal.inputs["Surface"])
    return n.m


def zona(z):
    t = D["tonos"][z]
    return melamina(t["clave"], t["hex"], t["familia"])


negro = lambda: liso("#101112", 0.55)
negro_brillo = lambda: liso("#08090a", 0.06, 0.0, 1.0)
fierro = lambda: liso("#15161a", 0.62, 0.3)
marco_mat = lambda: liso("#1b1c1e", 0.42, 0.3) if D["marco"] == "negro" else liso("#f1f1ef", 0.35)
tirador_mat = lambda: liso(D["tirador"]["hex"], max(0.16, D["tirador"]["aspereza"]), D["tirador"]["metal"])


# Geometría -------------------------------------------------------------------------
class Marco:
    """El sistema de medidas de un tramo: u a lo largo, v desde el muro hacia afuera, z hacia arriba."""

    def __init__(self, m):
        self.m = Matrix.Translation((m["x"] * CM, m["y"] * CM, 0)) @ Matrix.Rotation(math.radians(m["giro"]), 4, "Z")

    def punto(self, u, v, z):
        return self.m @ Vector((u * CM, -v * CM, z * CM))


PLANO = Marco({"x": 0, "y": 0, "giro": 0})
CARAS = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]


def agregar(nombre, malla, mat, matriz):
    o = bpy.data.objects.new(nombre, malla)
    escena.collection.objects.link(o)
    o.matrix_world = matriz
    if mat:
        malla.materials.clear()
        malla.materials.append(mat)
    return o


def caja(k, u0, u1, v0, v1, z0, z1, mat, bisel=0.08, veta="z", nombre="caja", suelto=True):
    """Bloque por sus límites en cm. Lleva coordenadas de textura en metros, con la veta en `veta`."""
    x0, x1, y0, y1, a, b = u0 * CM, u1 * CM, -v1 * CM, -v0 * CM, z0 * CM, z1 * CM
    vs = [(x0, y0, a), (x0, y1, a), (x1, y1, a), (x1, y0, a), (x0, y0, b), (x0, y1, b), (x1, y1, b), (x1, y0, b)]
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(vs, [], CARAS)
    capa = me.uv_layers.new(name="UVMap").data
    corre = (azar.random() * 3, azar.random() * 3) if suelto else (0, 0)
    for p in me.polygons:
        eje = max(range(3), key=lambda i: abs(p.normal[i]))
        for li in p.loop_indices:
            x, y, z = vs[me.loops[li].vertex_index]
            s, t = {0: (y, z), 1: (x, z), 2: (y, x) if veta == "u" else (x, y)}[eje]
            if veta == "u" and eje != 2:
                s, t = t, s
            capa[li].uv = (s + corre[0], t + corre[1])
    o = agregar(nombre, me, mat, k.m)
    if bisel:
        chico = min(abs(u1 - u0), abs(v1 - v0), abs(z1 - z0))
        m = o.modifiers.new("bisel", "BEVEL")
        m.width, m.segments, m.limit_method = min(bisel, chico * 0.3) * CM, 2, "ANGLE"
    return o


def cilindro(k, u, v, z, r, alto, mat, eje="z", lados=40, r2=None):
    """Centrado en (u, v, z); `eje` es la dirección de su largo."""
    r2 = r if r2 is None else r2
    vs, fs = [], []
    for i in range(lados):
        a = 2 * math.pi * i / lados
        for radio, h in ((r, -alto / 2), (r2, alto / 2)):
            p = (radio * math.cos(a), radio * math.sin(a), h)
            x, y, w = {"z": p, "u": (p[2], p[0], p[1]), "v": (p[0], p[2], p[1])}[eje]
            vs.append(((u + x) * CM, (-v + y) * CM, (z + w) * CM))
        j = (i + 1) % lados
        fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    fs += [tuple(2 * i for i in reversed(range(lados))), tuple(2 * i + 1 for i in range(lados))]
    me = bpy.data.meshes.new("cilindro")
    me.from_pydata(vs, [], fs)
    for p in me.polygons:
        p.use_smooth = len(p.vertices) == 4
    o = agregar("cilindro", me, mat, k.m)
    m = o.modifiers.new("bisel", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = min(0.12, alto * 0.2, max(r, r2) * 0.2) * CM, 2, "ANGLE", math.radians(50)
    return o


def torno(k, u, v, z, perfil, mat, lados=56):
    """Pieza de revolución: perfil = [(radio, altura), …] en cm."""
    vs = [((u + r * math.cos(2 * math.pi * i / lados)) * CM, (-v + r * math.sin(2 * math.pi * i / lados)) * CM, (z + h) * CM) for r, h in perfil for i in range(lados)]
    fs = [(a * lados + i, a * lados + (i + 1) % lados, (a + 1) * lados + (i + 1) % lados, (a + 1) * lados + i) for a in range(len(perfil) - 1) for i in range(lados)]
    me = bpy.data.meshes.new("torno")
    me.from_pydata(vs, [], fs)
    me.shade_smooth()
    return agregar("torno", me, mat, k.m)


def tubo(k, puntos, r, mat):
    """Tubo curvo que pasa por los puntos (u, v, z)."""
    cu = bpy.data.curves.new("tubo", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = "3D", r * CM, 6, 16
    s = cu.splines.new("NURBS")
    s.points.add(len(puntos) - 1)
    for p, (u, v, z) in zip(s.points, puntos):
        p.co = (u * CM, -v * CM, z * CM, 1)
    s.order_u, s.use_endpoint_u = 4, True
    cu.use_fill_caps = True
    o = bpy.data.objects.new("tubo", cu)
    escena.collection.objects.link(o)
    o.matrix_world = k.m
    cu.materials.append(mat)
    return o


@guardar
def malla_manilla(modelo):
    """Las mismas manillas del diseñador (formato de herramientas/manillas/convertir.mjs)."""
    b = (MANILLAS / f"{modelo}.bin").read_bytes()
    nv, nt = struct.unpack_from("<II", b)
    pos = np.frombuffer(b, "<i2", nv * 3, 8).reshape(-1, 3) / 100_000
    fin = 8 + nv * 9
    tri = np.frombuffer(b, "<u2", nt * 3, fin + fin % 2).reshape(-1, 3)
    me = bpy.data.meshes.new(f"manilla-{modelo}")
    me.from_pydata(pos.tolist(), [], tri.tolist())
    me.shade_smooth()
    me.materials.append(tirador_mat())
    return me


def manilla(k, u, v, z, parada):
    if GOLA:
        return
    ex, ez = (Vector((0, 0, 1)), Vector((0, -1, 0))) if parada else (Vector((1, 0, 0)), Vector((0, -1, 0)))
    ey = ez.cross(ex)
    giro = Matrix((ex, ey, ez)).transposed().to_4x4()
    agregar("manilla", malla_manilla(D["tirador"]["modelo"]), None, k.m @ Matrix.Translation((u * CM, -v * CM, z * CM)) @ giro)


LUZ = 0.3  # separación entre frentes


def frente(k, u0, u1, z0, z1, v, mat):
    return caja(k, u0 + LUZ / 2, u1 - LUZ / 2, v - 1.8, v, z0 + LUZ / 2, z1 - LUZ / 2, mat, 0.1, nombre="frente")


def puertas(k, u0, ancho, z0, z1, v, mat, nivel, bisagra="izq"):
    """1 puerta bajo 80 cm de ancho y 2 desde 80, como en el diseñador."""
    n = 2 if ancho >= 80 else 1
    for i in range(n):
        a, b = u0 + i * ancho / n, u0 + (i + 1) * ancho / n
        frente(k, a, b, z0, z1, v, mat)
        if nivel == "altillo":
            manilla(k, (a + b) / 2, v, z0 + 4.5, False)
            continue
        abre_der = (i == 0) if n == 2 else bisagra == "izq"
        u = b - 4 if abre_der else a + 4
        z = {"bajo": z1 - 13, "alto": z0 + 13, "torre": 108}[nivel]
        manilla(k, u, v, z, True)


# Muebles ---------------------------------------------------------------------------
def bajo_casco(k, u, w, mat):
    techo = TAPA - 4 if GOLA else TAPA
    caja(k, u, u + w, 0, FBAJO - 2, ZOC, techo, zona_cuerpo(), 0)
    if GOLA:
        caja(k, u, u + w, 0, FBAJO - 7, techo, TAPA, negro(), 0)
        caja(k, u, u + w, FBAJO - 7.1, FBAJO - 2, techo - 0.4, techo, negro(), 0)
    caja(k, u, u + w, 0, FBAJO - 7, 0, ZOC, mat, 0)
    return techo


zona_cuerpo = lambda: liso("#e9e8e6", 0.45)


def cajones(k, u, w, techo, mat):
    if GOLA:
        medio = ZOC + (techo - ZOC) * 0.52
        frente(k, u, u + w, ZOC, medio - 4, FBAJO, mat)
        caja(k, u, u + w, FBAJO - 6, FBAJO - 1.9, medio - 4, medio, negro(), 0)
        frente(k, u, u + w, medio, techo, FBAJO, mat)
        return
    cortes = [ZOC, ZOC + (techo - ZOC) * 0.38, ZOC + (techo - ZOC) * 0.76, techo]
    for a, b in zip(cortes, cortes[1:]):
        frente(k, u, u + w, a, b, FBAJO, mat)
        manilla(k, u + w / 2, FBAJO, b - 4.5 if b - a > 22 else (a + b) / 2, False)


def horno(k, u, w, z0, z1):
    m = 0.2
    caja(k, u + m, u + w - m, 4, FBAJO - 1, z0, z1, negro(), 0)
    caja(k, u + m, u + w - m, FBAJO - 1, FBAJO + 0.9, z0, z1 - 11.4, negro_brillo(), 0.15)
    caja(k, u + m, u + w - m, FBAJO - 1, FBAJO + 0.9, z1 - 11, z1, acero(), 0.15, "u")
    caja(k, u + w / 2 - 7, u + w / 2 + 7, FBAJO + 0.6, FBAJO + 1.0, z1 - 8, z1 - 3.4, negro_brillo(), 0)
    for s in (-1, 1):
        cilindro(k, u + w / 2 + s * 17, FBAJO + 2.2, z1 - 5.6, 2, 2.6, acero(), "v")
        cilindro(k, u + w / 2 + s * (w / 2 - 8), FBAJO + 2.6, z1 - 16, 0.55, 3.6, acero(), "v")
    cilindro(k, u + w / 2, FBAJO + 4.4, z1 - 16, 0.8, w - 9, acero(), "u")


def encimera(k, u, w, gas, z=BASE):
    a, f = min(58, w - 4), 50
    u0, v0 = u + (w - a) / 2, 6
    caja(k, u0, u0 + a, v0, v0 + f, z, z + 0.7, negro_brillo(), 0.2)
    fuegos = [(0.26, 0.28, 8.5), (0.26, 0.74, 7), (0.72, 0.28, 7), (0.72, 0.74, 9.5)]
    for fu, fv, r in fuegos:
        c = (u0 + a * fu, v0 + f * fv)
        if gas:
            cilindro(k, *c, z + 1.4, r * 0.5, 1.5, fierro())
            cilindro(k, *c, z + 2.5, r * 0.36, 0.8, negro())
            for g in (0, 1):
                L = 11.5
                caja(k, c[0] - (L if g else 0.45), c[0] + (L if g else 0.45), c[1] - (0.45 if g else L), c[1] + (0.45 if g else L), z + 3.4, z + 4.4, fierro(), 0.1)
        else:
            torno(k, *c, z + 0.72, [(r - 0.12, 0), (r + 0.12, 0.01)], liso("#77797c", 0.4))
    if gas:
        for lado in (0.26, 0.72):
            for q in (-11.5, 11.5):
                caja(k, u0 + a * lado + q - 0.45, u0 + a * lado + q + 0.45, v0 + 3, v0 + f - 3, z + 3.4, z + 4.4, fierro(), 0.1)
                for vv in (v0 + 4, v0 + f - 4):
                    caja(k, u0 + a * lado + q - 0.5, u0 + a * lado + q + 0.5, vv - 0.5, vv + 0.5, z + 0.6, z + 3.5, fierro(), 0)
        for i in range(4):
            cilindro(k, u0 + a * (0.5), v0 + f * (0.24 + 0.17 * i), z + 1.8, 1.5, 2.2, acero())


def refrigerador(k, u, w):
    lado = 1.8
    for a in (u, u + w - lado):
        caja(k, a, a + lado, 0, FBAJO, 0, ALTO_TORRE, zona("torres"), 0.08)
    a, b = u + lado, u + w - lado
    caja(k, a, b, 0, FBAJO - 2, 184, ALTO_TORRE, zona_cuerpo(), 0)
    puertas(k, a, b - a, 184, ALTO_TORRE, FBAJO, zona("torres"), "altillo")
    caja(k, a + 1, b - 1, 4, 57, 2, 179, liso("#3a3c3f", 0.5), 0)
    corte = 66
    for z0, z1 in ((5, corte - 0.4), (corte + 0.4, 180)):
        caja(k, a + 1, b - 1, 57.5, 64, z0, z1, acero(), 0.8, "u")
    for z0, z1 in ((corte - 34, corte - 5), (corte + 6, corte + 62)):
        cilindro(k, a + 6, 67.6, (z0 + z1) / 2, 0.85, z1 - z0, acero())
        for z in (z0 + 3, z1 - 3):
            cilindro(k, a + 6, 65.6, z, 0.6, 4, acero(), "v")


def torre(k, u, w, con_horno):
    mat = zona("torres")
    caja(k, u, u + w, 0, FBAJO - 2, ZOC, ALTO_TORRE, zona_cuerpo(), 0)
    caja(k, u, u + w, 0, FBAJO - 7, 0, ZOC, mat, 0)
    if not con_horno:
        frente_alto = 150
        puertas(k, u, w, ZOC, frente_alto, FBAJO, mat, "torre")
        puertas(k, u, w, frente_alto, ALTO_TORRE, FBAJO, mat, "alto")
        return
    cajones_z = [ZOC, 39, 68]
    for a, b in zip(cajones_z, cajones_z[1:]):
        frente(k, u, u + w, a, b, FBAJO, mat)
        manilla(k, u + w / 2, FBAJO, b - 4.5, False)
    horno(k, u, w, 69, 128)
    caja(k, u + 0.2, u + w - 0.2, 10, FBAJO + 0.9, 130, 168, negro_brillo(), 0.15)
    caja(k, u + w - 14, u + w - 13.6, FBAJO + 0.8, FBAJO + 1.0, 133, 165, liso("#55585c", 0.4), 0)
    caja(k, u + w - 10.5, u + w - 4.5, FBAJO + 0.8, FBAJO + 1.0, 158.5, 161, luminoso("#9fd8e0", 0.25), 0)
    cilindro(k, u + 7, FBAJO + 3.6, 149, 0.7, 26, acero())
    for z in (139, 159):
        cilindro(k, u + 7, FBAJO + 2.2, z, 0.5, 3, acero(), "v")
    puertas(k, u, w, 169, ALTO_TORRE, FBAJO, mat, "altillo")


def lavaplatos(k, centro):
    """La cubeta bajo la cubierta y la grifería. El calado lo corta tapa()."""
    w, f, v0, hondo = 58, 38, 14, 19
    a, b, z = centro - w / 2, centro + w / 2, BASE - ESP
    mat = acero()
    caja(k, a, b, v0, v0 + f, z - hondo, z - hondo + 0.4, mat, 0)
    for u0, u1, x0, x1 in ((a - 0.4, a, v0, v0 + f), (b, b + 0.4, v0, v0 + f), (a, b, v0 - 0.4, v0), (a, b, v0 + f, v0 + f + 0.4)):
        caja(k, u0, u1, x0, x1, z - hondo, z, mat, 0)
    cilindro(k, centro, v0 + f / 2, z - hondo + 0.6, 4.2, 0.5, liso("#8c8e90", 0.3, 1.0))
    llave = tirador_mat() if D["tirador"]["acabado"].startswith("dorado") else liso("#17181a", 0.35, 0.5)
    cilindro(k, centro, 8, BASE + 0.4, 2.5, 0.8, llave)
    cilindro(k, centro, 8, BASE + 6, 1.7, 11, llave)
    tubo(k, [(centro, 8, BASE + 10), (centro, 8, BASE + 26), (centro, 8, BASE + 38), (centro, 13, BASE + 42), (centro, 22, BASE + 42), (centro, 27, BASE + 37), (centro, 27, BASE + 27)], 1.15, llave)
    cilindro(k, centro, 27, BASE + 24.5, 1.45, 6, llave)
    cilindro(k, centro + 4.4, 8, BASE + 8, 0.55, 7, llave, "u")


def tapa(k, u0, u1, v0, v1, calados):
    o = caja(k, u0, u1, v0, v1, BASE - ESP, BASE, cubierta(), 0, "u", "tapa")
    for c in calados:
        corte = caja(k, c - 29, c + 29, 14, 52, BASE - ESP - 2, BASE + 2, None, 0)
        m = corte.modifiers.new("canto", "BEVEL")
        m.width, m.segments, m.affect = 0.018, 6, "EDGES"
        corte.hide_render = corte.hide_viewport = True
        b = o.modifiers.new("calado", "BOOLEAN")
        b.object, b.operation, b.solver = corte, "DIFFERENCE", "EXACT"
        corte.hide_viewport = False
        corte.display_type = "WIRE"
    m = o.modifiers.new("bisel", "BEVEL")
    m.width, m.segments, m.limit_method = 0.0022, 3, "ANGLE"
    return o


def aereos(t, k):
    u = t.get("aereosDesde") or 0
    lista = t.get("aereos") or []
    if not lista:
        return
    ini = u
    abajo = AEREO0
    for a in lista:
        w = a["ancho"]
        mat = zona("aereos")
        caja(k, u, u + w, 0, FAEREO - 2, abajo, AEREO1, zona_cuerpo(), 0)
        z0 = abajo - (1.8 if GOLA else 0)
        puertas(k, u, w, z0, AEREO1, FAEREO, mat, "alto", "der" if a is lista[-1] else "izq")
        if a["tipo"] == "campana":
            caja(k, u + 0.5, u + w - 0.5, 1, FAEREO + 9, abajo - 6.2, abajo - 2.2, acero(), 0.25, "u")
            caja(k, u + 6, u + w - 6, 8, FAEREO + 4, abajo - 6.4, abajo - 6.1, liso("#77797b", 0.45, 0.9), 0)
            luz_area(k, u + w / 2, 24, abajo - 7, 30, 6, 1.6, "#ffe2bd")
        else:
            # Tira de luz al fondo del aéreo: alumbra la cubierta.
            caja(k, u + 3, u + w - 3, 3, 4.6, abajo - 1, abajo - 0.2, luminoso("#ffdcb0", 5), 0)
            luz_area(k, u + w / 2, 5, abajo - 1.4, w - 6, 2, 0.045 * w, "#ffd9a8")
        u += w
    for x, m in ((ini, -1), (u, 1)):
        if not toca_muro(t, x):
            caja(k, min(x, x + 1.8 * m), max(x, x + 1.8 * m), 0, FAEREO, abajo - (1.8 if GOLA else 0), AEREO1, zona("aereos"), 0.08)


def toca_muro(t, u):
    p = Marco(t["marco"]).punto(u, 5, 0) / CM
    return min(abs(p.x), abs(p.x - SALA["ancho"])) < 0.5 or abs(p.y - SALA["fondo"]) < 0.5


TORRES = ("refrigerador", "despensa", "torre-horno")


def bisagra(t, i):
    """Junto a una esquina la manilla va hacia el lado libre, para que no se tope con la del otro muro."""
    e = t.get("cubierta") or {}
    if i == 0 and "izq" in e:
        return "izq"
    if i == len(t["bajos"]) - 1 and "der" in e:
        return "der"
    return "izq" if i % 2 == 0 else "der"


def construir(t):
    k = Marco(t["marco"])
    u = t["desde"]
    grupos, calados = [], []
    mat = zona("bajos")
    for i, b in enumerate(t["bajos"]):
        w, tipo = b["ancho"], b["tipo"]
        if tipo in TORRES:
            {"refrigerador": lambda: refrigerador(k, u, w), "despensa": lambda: torre(k, u, w, False), "torre-horno": lambda: torre(k, u, w, True)}[tipo]()
        else:
            if grupos and grupos[-1][1] == u:
                grupos[-1][1] = u + w
            else:
                grupos.append([u, u + w])
            techo = bajo_casco(k, u, w, mat)
            if tipo == "cajones" or (tipo == "encimera" and not b.get("horno")):
                cajones(k, u, w, techo, mat)
            elif tipo == "encimera":
                caja(k, u, u + w, 0, FBAJO - 1.9, ZOC, techo, negro(), 0)
                horno(k, u, w, ZOC + 5, techo)
                frente(k, u, u + w, ZOC, ZOC + 5, FBAJO, mat)
            else:
                puertas(k, u, w, ZOC, techo, FBAJO, mat, "bajo", bisagra(t, i))
            if tipo == "lavaplatos":
                calados.append(u + w / 2)
                lavaplatos(k, u + w / 2)
            if tipo == "encimera":
                encimera(k, u, w, b.get("gas"))
        u += w
    fin, ini = u, t["desde"]
    extra, barra = t.get("cubierta") or {}, t.get("barra") or 0
    for g0, g1 in grupos:
        a = g0 - (extra.get("izq", 0) if g0 == ini else 0)
        b = g1 + (extra.get("der", 0) if g1 == fin else 0)
        cascada = t.get("cascada")
        libre_a = g0 == ini and "izq" not in extra and not toca_muro(t, g0)
        libre_b = g1 == fin and "der" not in extra and not toca_muro(t, g1)
        for libre, x, s in ((libre_a, g0, -1), (libre_b, g1, 1)):
            if not libre:
                continue
            if cascada:
                caja(k, min(x, x + s * ESP), max(x, x + s * ESP), -barra, FBAJO + 2, 0, BASE - ESP + 0.02, cubierta(), 0.1)
            else:
                caja(k, min(x, x + s * 1.8), max(x, x + s * 1.8), 0, FBAJO, 0, TAPA, mat, 0.08)
        holgura = ESP if cascada else 2.4
        tapa(k, a - (holgura if libre_a else 0), b + (holgura if libre_b else 0), -barra, FBAJO + 2, [c for c in calados if g0 <= c <= g1])
        if barra:
            caja(k, g0, g1, -1.8, 0, 0, TAPA, mat, 0.08)
    aereos(t, k)
    return k


# La pieza --------------------------------------------------------------------------
def pano(k, u0, u1, z0, z1, v0, v1, huecos, mat, **kw):
    """Un muro o revestimiento con los huecos de sus ventanas."""
    us = sorted({u0, u1, *[min(max(x, u0), u1) for h in huecos for x in (h[0], h[1])]})
    zs = sorted({z0, z1, *[min(max(x, z0), z1) for h in huecos for x in (h[2], h[3])]})
    for a, b in zip(us, us[1:]):
        tiras = []
        for c, d in zip(zs, zs[1:]):
            m, n = (a + b) / 2, (c + d) / 2
            if any(h[0] < m < h[1] and h[2] < n < h[3] for h in huecos):
                continue
            if tiras and tiras[-1][1] == c:
                tiras[-1][1] = d
            else:
                tiras.append([c, d])
        for c, d in tiras:
            caja(k, a, b, v0, v1, c, d, mat, 0, suelto=False, **kw)


MURO = 16


def ventana(v):
    k = Marco(v["marco"])
    u0, u1, z0, z1 = v["desde"], v["desde"] + v["ancho"], v["altura"], v["altura"] + v["alto"]
    m, f, s = marco_mat(), 4.2, -10
    for a in ((u0, u1, z0, z0 + f), (u0, u1, z1 - f, z1), (u0, u0 + f, z0 + f, z1 - f), (u1 - f, u1, z0 + f, z1 - f)):
        caja(k, a[0], a[1], s - 3.5, s + 3.5, a[2], a[3], m, 0.12)
    n = v.get("hojas") or 2
    paso = (u1 - u0 - 2 * f) / n
    for i in range(n):
        a, b = u0 + f + i * paso - (1.6 if i else 0), u0 + f + (i + 1) * paso + (1.6 if i < n - 1 else 0)
        w = s + (1.6 if i % 2 else -1.6)
        g = 3.4
        for c in ((a, b, z0 + f, z0 + f + g), (a, b, z1 - f - g, z1 - f), (a, a + g, z0 + f + g, z1 - f - g), (b - g, b, z0 + f + g, z1 - f - g)):
            caja(k, c[0], c[1], w - 1.4, w + 1.4, c[2], c[3], m, 0.1)
        caja(k, a + g, b - g, w - 0.2, w + 0.2, z0 + f + g, z1 - f - g, vidrio(), 0)
    if z0 > 20:
        caja(k, u0 - 0.0, u1 + 0.0, -MURO + 3, 1.6, z0 - 2, z0 + 0.02, liso("#efeeea", 0.3), 0.15)
    portal = luz_area(k, (u0 + u1) / 2, -MURO - 2, (z0 + z1) / 2, v["ancho"] - 6, v["alto"] - 6, min(75, 0.0046 * v["ancho"] * v["alto"]), "#eaf3ff", hacia="v")
    portal.data.spread = math.radians(150)


def luz_area(k, u, v, z, w, h, potencia, color, hacia="abajo"):
    d = bpy.data.lights.new("luz", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", w * CM, h * CM, potencia, lineal(color)
    o = bpy.data.objects.new("luz", d)
    escena.collection.objects.link(o)
    giro = Matrix.Identity(4) if hacia == "abajo" else Matrix.Rotation(-math.pi / 2, 4, "X")
    o.matrix_world = k.m @ Matrix.Translation((u * CM, -v * CM, z * CM)) @ giro
    o.visible_camera = o.visible_glossy = False
    return o


def pieza():
    W, F, H, S = SALA["ancho"], SALA["fondo"], SALA["alto"], SALA["frente"]
    blanco = pintura("#f0eee9")
    largo = {"N": W, "W": F, "E": F}
    for lado, m in (("N", {"x": 0, "y": F, "giro": 0}), ("W", {"x": 0, "y": 0, "giro": 90}), ("E", {"x": W, "y": F, "giro": -90})):
        k = Marco(m)
        vs = [v for v in D["ventanas"] if v["muro"] == lado]
        huecos = [(v["desde"], v["desde"] + v["ancho"], v["altura"], v["altura"] + v["alto"]) for v in vs]
        a, b = (-MURO, W + MURO) if lado == "N" else (-S, F) if lado == "W" else (0, F + S)
        pano(k, a, b, 0, H, -MURO, 0, huecos, blanco)
        for v in vs:
            ventana(v)
        # Revestimiento sobre la cubierta, a todo el largo de los muebles bajos.
        for t in [t for t in D["tramos"] if t["lugar"] == lado]:
            u, r = t["desde"], []
            for x in t["bajos"]:
                if x["tipo"] not in TORRES:
                    r += [u, u + x["ancho"]]
                u += x["ancho"]
            if not r:
                continue
            e = t.get("cubierta") or {}
            u0, u1 = min(r) - (max(0, e.get("izq", 0)) if min(r) == t["desde"] else 0), max(r) + (max(0, e.get("der", 0)) if max(r) == u else 0)
            if e.get("der") == -2:
                u1 += 60
            if e.get("izq") == -2:
                u0 -= 60
            s = D["salpicadero"]
            mat = cubierta() if s["tipo"] == "cubierta" else azulejo("#b9cbbd" if s["tipo"] == "metro-verde" else "#f3f2ee")
            pano(k, u0, u1, BASE, BASE + s["alto"], 0, 0.9, huecos, mat)
        pano(k, a, b, 0, 7, 0, 1.2, huecos, liso("#f4f3f0", 0.4))
    caja(PLANO, -MURO, W + MURO, -F - MURO, S, -4, 0, piso(), 0, suelto=False)
    caja(PLANO, -MURO, W + MURO, -F - MURO, S, H, H + 8, blanco, 0, suelto=False)
    caja(PLANO, -MURO, W + MURO, S, S + 10, 0, H, blanco, 0, suelto=False)
    # Focos embutidos del cielo.
    n = 2 if W < 330 else 3
    for i in range(n):
        for y in (F * 0.30, F * 0.66):
            x = W * (i + 0.5) / n
            if any(c["x0"] - 5 < x < c["x1"] + 5 and c["y0"] - 5 < y < c["y1"] + 5 for c in D["cajas"] if c["nivel"] == "torre"):
                continue
            torno(PLANO, x, -y, H - 0.4, [(5.2, 0.5), (5.2, 0), (4.2, 0), (4.0, 0.3)], liso("#f5f5f3", 0.4))
            cilindro(PLANO, x, -y, H - 0.1, 4, 0.2, luminoso("#fff0dc", 5))
            luz_area(PLANO, x, -y, H - 1, 8, 8, 0.45, "#ffe3c2")


# Objetos ---------------------------------------------------------------------------
CARGADOS = {}


def traer(clave):
    """Importa un objeto una vez y después lo copia. Devuelve sus partes y su caja."""
    if clave not in CARGADOS:
        antes = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(REC / clave / f"{clave}.gltf"))
        partes = [o for o in bpy.data.objects if o not in antes and o.type == "MESH"]
        bpy.context.view_layer.update()
        datos = [(o.data, o.matrix_world.copy()) for o in partes]
        for o in [o for o in bpy.data.objects if o not in antes]:
            bpy.data.objects.remove(o)
        CARGADOS[clave] = datos
    return CARGADOS[clave]


def objeto(k, clave, u, v, z, giro=0.0, escala=1.0, acostar=None, solo=None):
    datos = traer(clave)
    if solo is not None:
        datos = datos[solo : solo + 1]
    m = Matrix.Rotation(math.radians(giro), 4, "Z") @ (acostar or Matrix.Identity(4)) @ Matrix.Scale(escala, 4)
    esq = [m @ w @ Vector(c) for me, w in datos for c in [tuple(p.co) for p in me.vertices][:: max(1, len(me.vertices) // 4000)]]
    bajo = min(p.z for p in esq)
    cx, cy = [(min(p[i] for p in esq) + max(p[i] for p in esq)) / 2 for i in (0, 1)]
    for me, w in datos:
        o = bpy.data.objects.new(clave, me)
        escena.collection.objects.link(o)
        o.matrix_world = k.m @ Matrix.Translation((u * CM - cx, -v * CM - cy, z * CM - bajo)) @ m @ w
    return max(p.z for p in esq) - bajo


def adornar(marcos):
    for o in D["objetos"]:
        k, u, v = marcos[o["tramo"]], o["u"], o.get("v", 25)
        z = BASE + o.get("z", 0)
        g = o.get("giro", azar.uniform(-30, 30))
        q = o["que"]
        if q == "planta":
            objeto(k, "potted_plant_01", u, v, z, g, 0.62)
        elif q == "planta-chica":
            objeto(k, "potted_plant_04", u, v, z, g, 0.8)
        elif q == "planta-grande":
            objeto(k, "potted_plant_02", u, v, z, g, 0.62)
        elif q == "florero":
            objeto(k, "ceramic_vase_02", u, v, z, g, 0.8)
            objeto(k, "ceramic_vase_04", u + 15, v - 5, z, g, 0.85)
        elif q == "jarro":
            objeto(k, "ceramic_vase_04", u, v, z, g, 0.9)
        elif q == "olla":
            objeto(k, "brass_pot_02", u, v, z, g, 0.85)
        elif q == "tabla":
            objeto(k, "wooden_cutting_board", u, v, z, g)
        elif q == "tabla-parada":
            objeto(k, "wooden_cutting_board", u, v, z, 0, 0.95, Matrix.Rotation(math.radians(82), 4, "X") @ Matrix.Rotation(math.radians(90), 4, "Z"))
        elif q == "limones":
            for i, (a, b) in enumerate([(-6, 3), (2, -2), (8, 4)]):
                objeto(k, "lemon", u + a, v + b, z + 2.6, 70 * i, 1.0)
        elif q == "frutero":
            objeto(k, "wooden_bowl_02", u, v, z, g, 2.1)
            for i, (c, a, b, h) in enumerate([("lemon", -6.5, 1, 4.4), ("food_apple_01", 1.5, 5.5, 4.2), ("food_lime_01", 6.5, -1, 4.6), ("lemon", 0, -6, 4.4), ("food_apple_01", -0.5, -0.5, 8.6)]):
                objeto(k, c, u + a, v + b, z + h, 80 * i, 1.0)
        else:
            raise SystemExit(f"No conozco el objeto {q}")


def piso_alto(x, y, giro):
    """Un piso de barra simple: asiento de madera y patas de fierro."""
    k = Marco({"x": x, "y": y, "giro": giro})
    torno(k, 0, 0, 63, [(0, 0), (15.5, 0), (17, 0.8), (17.2, 2), (16.6, 3.2), (13, 3.6), (0, 3.0)], madera("olmo-alpino", "#b98f63", 0.4))
    for a in range(4):
        c, s = math.cos(math.pi / 4 + a * math.pi / 2), math.sin(math.pi / 4 + a * math.pi / 2)
        tubo(k, [(c * 11, s * 11, 63), (c * 14, s * 14, 42), (c * 17, s * 17, 21), (c * 20, s * 20, 0.6)], 1.05, fierro())
    aro = [(16.9 * math.cos(2 * math.pi * i / 24), 16.9 * math.sin(2 * math.pi * i / 24), 22) for i in range(25)]
    tubo(k, aro, 0.8, fierro())


def lampara(x, y):
    H = SALA["alto"]
    z = 168
    k = Marco({"x": x, "y": y, "giro": 0})
    torno(k, 0, 0, z, [(15, 0), (14.6, 4), (12.5, 9), (8, 14), (3.4, 17), (2.2, 22), (0, 22.4)], liso("#17181a", 0.4))
    torno(k, 0, 0, z, [(14.7, 0.1), (14.2, 4), (12.1, 8.8), (7.6, 13.6), (0, 16)], liso("#e8d9b8", 0.5))
    cilindro(k, 0, 0, (z + 22 + H) / 2, 0.25, H - z - 22, negro())
    cilindro(k, 0, 0, H - 1, 5, 2, negro())
    bola = torno(k, 0, 0, z + 4, [(0, 0), (2.4, 0.8), (3.2, 3), (2.2, 5.6), (1.2, 7)], luminoso("#ffdcae", 18))
    luz_area(k, 0, 0, z + 1, 18, 18, 3.5, "#ffdcae")
    return bola


# x, y, ancho y alto de cada letrero en la foto, y a cuántos píxeles está el pedazo que lo tapa.
LETREROS = ((2859, 966, 21, 17, -24), (3295, 985, 14, 13, 16), (3462, 995, 7, 8, -14), (3566, 1005, 8, 8, -10), (329, 988, 13, 10, 16))


def vista_exterior(clave):
    """El jardín que se ve por la ventana. A uno le tapa, una sola vez, los letreros naranjos de la reja vecina."""
    original, limpio = REC / f"{clave}.hdr", REC / f"{clave}-limpio.hdr"
    if clave != "suburban_garden":
        return original
    if not limpio.exists():
        im = bpy.data.images.load(str(original))
        ancho, alto = im.size
        px = np.empty(ancho * alto * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        px = px.reshape(alto, ancho, 4)[::-1, :, :3].copy()
        for x, y, w, h, al_lado in LETREROS:
            px[y : y + h, x : x + w] = px[y : y + h, x + al_lado : x + al_lado + w]
        # Se escribe a mano en formato Radiance: Blender lo guardaría con otra curva de color.
        mantisa, exponente = np.frexp(px.max(-1))
        rgbe = np.zeros((alto, ancho, 4), np.uint8)
        rgbe[..., :3] = np.clip(px * (mantisa * 256 / np.maximum(px.max(-1), 1e-32))[..., None], 0, 255)
        rgbe[..., 3] = np.where(px.max(-1) > 1e-32, exponente + 128, 0)
        limpio.write_bytes(f"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {alto} +X {ancho}\n".encode() + rgbe.tobytes())
    return limpio


# Luz general, cámara y salida --------------------------------------------------------
def alumbrar():
    mundo = bpy.data.worlds.new("mundo")
    escena.world = mundo
    mundo.use_nodes = True
    t = mundo.node_tree
    t.nodes.clear()
    n = {k: t.nodes.new(f"ShaderNode{v}") for k, v in {"uv": "TexCoord", "gira": "Mapping", "cielo": "TexEnvironment", "ve": "Background", "luz": "Background", "ruta": "LightPath", "mix": "MixShader", "sal": "OutputWorld"}.items()}
    n["cielo"].image = bpy.data.images.load(str(vista_exterior(D["afuera"]["imagen"])))
    n["gira"].inputs["Rotation"].default_value = (0, 0, math.radians(D["afuera"]["giro"]))
    n["ve"].inputs[1].default_value = 5.0  # por la ventana se ve luminoso, sin quemarse
    n["luz"].inputs[1].default_value = 1.2
    for a, b in ((n["uv"].outputs["Generated"], n["gira"].inputs[0]), (n["gira"].outputs[0], n["cielo"].inputs[0]), (n["cielo"].outputs[0], n["ve"].inputs[0]), (n["cielo"].outputs[0], n["luz"].inputs[0]), (n["ruta"].outputs["Is Camera Ray"], n["mix"].inputs[0]), (n["luz"].outputs[0], n["mix"].inputs[1]), (n["ve"].outputs[0], n["mix"].inputs[2]), (n["mix"].outputs[0], n["sal"].inputs[0])):
        t.links.new(a, b)
    s = bpy.data.lights.new("sol", "SUN")
    s.energy, s.angle, s.color = D["sol"]["fuerza"], math.radians(1.2), lineal("#ffedd2")
    o = bpy.data.objects.new("sol", s)
    escena.collection.objects.link(o)
    # Entra desde el fondo (N): giro positivo = desde la izquierda.
    g, a = math.radians(D["sol"]["giro"]), math.radians(D["sol"]["alto"])
    hacia = Vector((math.sin(g) * math.cos(a), -math.cos(g) * math.cos(a), -math.sin(a)))
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = hacia.to_track_quat("-Z", "Y")
    # Relleno suave desde atrás de la cámara, como el rebote de un living claro.
    W, S, H = SALA["ancho"], SALA["frente"], SALA["alto"]
    relleno = luz_area(Marco({"x": W / 2, "y": -S + 6, "giro": 0}), 0, 0, H * 0.58, W * 0.9, H * 0.7, 0.00034 * W * H, "#fff6ea", hacia="v")
    relleno.matrix_world = Matrix.Translation((W / 2 * CM, (-S + 6) * CM, H * 0.58 * CM)) @ Matrix.Rotation(math.pi / 2, 4, "X")


def camara():
    c = D["camara"][A.vista]
    cam = bpy.data.cameras.new("camara")
    o = bpy.data.objects.new("camara", cam)
    escena.collection.objects.link(o)
    pos = Vector((c["x"], c["y"], c["z"])) * CM
    # Siempre a nivel, para que los muebles salgan derechos; el encuadre sube o baja desplazando el lente.
    rumbo = Vector((c["miraX"] - c["x"], c["miraY"] - c["y"], 0))
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = rumbo.to_track_quat("-Z", "Y")
    o.location = pos
    cam.sensor_fit = "HORIZONTAL"
    cam.angle = math.radians(c["campo"])
    cam.shift_y = c["sube"]
    cam.clip_start = 0.05
    escena.camera = o
    r = escena.render
    r.resolution_x = A.ancho
    r.resolution_y = round(A.ancho * (16 / 9 if A.vista == "alta" else 9 / 16))
    r.resolution_percentage = 100


def revelar(ruta):
    r, cy = escena.render, escena.cycles
    r.engine = "CYCLES"
    cy.device = "CPU"
    if A.hilos:
        r.threads_mode, r.threads = "FIXED", A.hilos
    cy.samples = A.muestras
    cy.use_adaptive_sampling, cy.adaptive_threshold = True, 0.018
    cy.use_denoising, cy.denoiser = True, "OPENIMAGEDENOISE"
    cy.denoising_input_passes, cy.denoising_prefilter = "RGB_ALBEDO_NORMAL", "ACCURATE"
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transmission_bounces, cy.transparent_max_bounces = 9, 5, 5, 4, 12
    cy.sample_clamp_indirect, cy.caustics_reflective, cy.caustics_refractive, cy.blur_glossy = 6.0, False, False, 0.8
    v = escena.view_settings
    v.view_transform = A.tono
    v.look = A.look
    v.exposure = 0.3 + (D.get("exposicion") or 0)
    v.use_white_balance, v.white_balance_temperature = True, 5500
    if A.zona:
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = map(float, A.zona.split(","))
    r.image_settings.file_format = "PNG"
    r.filepath = str(ruta)
    ini = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"{ruta.name}: {time.time() - ini:.0f} s", flush=True)


def boceto(ruta):
    """Pasadas de forma (qué objeto, hacia dónde mira y a qué distancia) para dibujar las líneas."""
    r, cy = escena.render, escena.cycles
    r.engine = "CYCLES"
    cy.device = "CPU"
    if A.hilos:
        r.threads_mode, r.threads = "FIXED", A.hilos
    cy.samples, cy.use_adaptive_sampling, cy.use_denoising, cy.max_bounces = 1, False, False, 0
    cy.pixel_filter_type, cy.filter_width = "BOX", 0.01
    for i, o in enumerate(escena.objects):
        o.pass_index = i + 1
    # El vidrio deja pasar unos rayos y otros no: en el dibujo sería puro ruido.
    for o in escena.objects:
        if o.type == "MESH" and any(m and m.name == "vidrio" for m in o.data.materials):
            o.hide_render = True
    # Sin el relieve de los materiales, que en el dibujo se vería como líneas cortadas.
    for m in bpy.data.materials:
        for n in m.node_tree.nodes if m.node_tree else []:
            if n.type in ("BUMP", "NORMAL_MAP"):
                n.inputs["Strength"].default_value = 0
                for enlace in list(n.inputs["Strength"].links):
                    m.node_tree.links.remove(enlace)
    capa = escena.view_layers[0]
    capa.use_pass_normal = capa.use_pass_z = capa.use_pass_object_index = True
    r.resolution_percentage = 200
    r.image_settings.media_type = "MULTI_LAYER_IMAGE"
    r.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    r.filepath = str(ruta)
    bpy.ops.render.render(write_still=True)
    r.resolution_percentage = 100


pieza()
marcos = {t["id"]: construir(t) for t in D["tramos"]}
adornar(marcos)
for x, y, g in D["pisos"]:
    piso_alto(x, y, g)
if D["clave"] == "isla":
    for x in (165, 220, 275):
        lampara(x, 232)
alumbrar()
camara()
Path(A.salida).mkdir(parents=True, exist_ok=True)
nombre = f"{A.clave}-{A.vista}"
if A.boceto or A.solo_boceto:
    if not A.solo_boceto:
        revelar(Path(A.salida) / f"{nombre}.png")
    boceto(Path(A.salida) / f"{nombre}-formas.exr")
else:
    revelar(Path(A.salida) / f"{nombre}.png")
