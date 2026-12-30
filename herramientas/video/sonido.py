# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "scipy"]
# ///
"""Música y efectos del video, hechos por completo en código: no hay canciones ni sonidos de terceros.

    uv run herramientas/video/sonido.py <ficha.json> <salida.wav>

`ficha.json` la deja filmar.mjs junto a los cuadros: trae la duración, el pulso y qué suena en cada momento.
"""
import json
import re
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d

SR = 48000
ficha = json.load(open(sys.argv[1]))
SALIDA = sys.argv[2]
PULSO = ficha["pulso"]
TRANSPONE = ficha.get("transpone", 0)  # semitonos, para que dos videos no suenen igual
N = int(ficha["duracion"] * SR)
azar = np.random.default_rng(7)


# Herramientas ---------------------------------------------------------------------
def tiempo(largo):
    return np.arange(int(largo * SR)) / SR


def filtro(x, tipo, f, orden=2):
    return signal.sosfilt(signal.butter(orden, f, tipo, fs=SR, output="sos"), x)


def ruido(largo):
    return azar.standard_normal(int(largo * SR))


def barrer(x, f, q=1.2, tipo="band"):
    """Filtro que se mueve: `f` es la frecuencia en cada muestra."""
    y1 = y2 = 0.0
    sal = np.empty_like(x)
    g = np.tan(np.pi * np.clip(f, 30, SR * 0.45) / SR)
    k = 1 / q
    for i in range(len(x)):
        a = 1 / (1 + g[i] * (g[i] + k))
        v1 = a * (y1 + g[i] * (x[i] - y2))
        v2 = y2 + g[i] * v1
        y1, y2 = 2 * v1 - y1, 2 * v2 - y2
        sal[i] = v1 if tipo == "band" else v2
    return sal


def sobre(n, sube=0.005, baja=0.05):
    e = np.ones(n)
    a, b = min(n, int(sube * SR)), min(n, int(baja * SR))
    e[:a] *= np.linspace(0, 1, a)
    e[n - b :] *= np.linspace(1, 0, b)
    return e


def hz(nota):
    m = re.match(r"([A-G]#?)(\d)", nota)
    escala = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    return 440 * 2 ** ((escala.index(m[1]) + 12 * (int(m[2]) + 1) - 69 + TRANSPONE) / 12)


class Pista:
    def __init__(self):
        self.x = np.zeros((2, N + 4 * SR))

    def poner(self, s, u, gana=1.0, lado=0.0):
        """Suma un sonido que parte en el pulso `u`. `lado` va de -1 (izquierda) a 1."""
        i = int(round(u * PULSO * SR))
        if i < 0:
            s, i = s[..., -i:], 0
        fin = min(self.x.shape[1], i + s.shape[-1])
        s = s[..., : fin - i]
        if s.ndim == 1:
            ang = (lado + 1) * np.pi / 4
            s = np.stack([s * np.cos(ang), s * np.sin(ang)]) * np.sqrt(2)
        self.x[:, i:fin] += gana * s


def sala(x, mezcla, cola=1.4, oscuro=5000):
    """Eco de una pieza: ruido que se apaga."""
    n = int(cola * SR)
    r = np.random.default_rng(3).standard_normal((2, n)) * np.exp(-np.arange(n) / SR * 6.2 / cola)
    r = filtro(filtro(r, "low", oscuro), "high", 220)
    r[:, : int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
    r /= np.sqrt((r**2).sum(axis=1, keepdims=True))
    mojado = np.stack([signal.fftconvolve(x[c], r[c])[: x.shape[1]] for c in (0, 1)])
    return x + mezcla * mojado


# Instrumentos ---------------------------------------------------------------------
def bombo():
    t = tiempo(0.32)
    f = 48 + 95 * np.exp(-t * 38)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11) + 0.18 * filtro(ruido(0.32), "high", 2500) * np.exp(-t * 260)


def palmas():
    t = tiempo(0.24)
    e = sum(np.where(t >= d, np.exp(-(t - d) * v), 0) for d, v in [(0, 220), (0.011, 220), (0.022, 24)])
    return filtro(ruido(0.24), "band", [1100, 5200]) * e * 0.55


def platillo(abierto=False):
    largo = 0.22 if abierto else 0.06
    t = tiempo(largo)
    return filtro(ruido(largo), "high", 7800) * np.exp(-t * (18 if abierto else 75)) * 0.5


def semillas():
    t = tiempo(0.09)
    return filtro(ruido(0.09), "band", [4500, 9500]) * np.sin(np.pi * np.clip(t / 0.09, 0, 1)) ** 2 * 0.5


def marimba(nota, fuerza=1.0):
    t = tiempo(0.9)
    f = hz(nota)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 6.5) + 0.34 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 22) + 0.1 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 55)
    golpe = filtro(ruido(0.9), "band", [900, 3800]) * np.exp(-t * 230) * 0.22
    return fuerza * (x + golpe) * sobre(len(t), 0.0015, 0.05)


def teclas(notas, largo):
    t = tiempo(largo + 0.5)
    x = np.zeros((2, len(t)))
    for i, nota in enumerate(notas):
        f = hz(nota)
        for c in (0, 1):
            g = f * (1 + (c - 0.5) * 0.0016)
            mod = np.sin(2 * np.pi * g * 2 * t) * 1.1 * np.exp(-t * 5)
            x[c] += np.sin(2 * np.pi * g * t + mod + i) * np.exp(-t * 2.1)
    return x * sobre(len(t), 0.004, 0.45) / len(notas)


def colchon(notas, largo, brillo):
    t = tiempo(largo + 0.8)
    x = np.zeros((2, len(t)))
    for nota in notas:
        for d in (-0.11, -0.05, 0.04, 0.1):
            f = hz(nota) * 2 ** (d / 12)
            x[int(d > 0)] += signal.sawtooth(2 * np.pi * (f * t + azar.random()))
            x[int(d <= 0)] += 0.4 * signal.sawtooth(2 * np.pi * (f * 1.001 * t + azar.random()))
    x = filtro(filtro(x, "low", brillo, 4), "high", 150)
    return x * sobre(len(t), 0.35, 0.8) / (len(notas) * 4)


def bajo(nota, largo):
    t = tiempo(largo)
    f = hz(nota)
    x = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + 0.16 * np.sin(6 * np.pi * f * t) * np.exp(-t * 10)
    return np.tanh(1.3 * x) * np.exp(-t * 1.6) * sobre(len(t), 0.006, 0.05)


# Efectos --------------------------------------------------------------------------
def aire(largo=0.7, **_):
    n = int(largo * SR)
    k = np.linspace(0, 1, n)
    x = barrer(ruido(largo)[:n], 280 + 2600 * np.sin(np.pi * k**0.8) ** 2, 0.9)
    return x * np.sin(np.pi * k**0.75) ** 2.2 * 0.5


def huincha(largo=0.8, **_):
    """Huincha metálica que sale de su caja: roce de metal con dientecitos cada vez más seguidos."""
    n = int(largo * SR)
    t = np.arange(n) / SR
    k = t / largo
    paso = np.cumsum(70 + 90 * np.sin(np.pi * k**0.7)) / SR
    dientes = np.exp(-((paso % 1) * 9))
    roce = filtro(ruido(largo)[:n], "band", [2600, 8200])
    x = roce * (0.35 + dientes) * np.sin(np.pi * k**0.6) ** 1.4
    tope = np.zeros(n)
    m = int(0.05 * SR)
    tope[-m:] = np.sin(2 * np.pi * 2300 * t[:m]) * np.exp(-t[:m] * 120)
    return 0.32 * x + 0.2 * tope


def madera(tono=170, fuerza=0.7, **_):
    t = tiempo(0.34)
    x = sum(a * np.sin(2 * np.pi * tono * r * t + r) * np.exp(-t * v) for r, a, v in [(1, 1, 24), (2.32, 0.6, 36), (4.1, 0.36, 60), (6.9, 0.18, 95)])
    golpe = filtro(ruido(0.34), "band", [700, 4200]) * np.exp(-t * 130) * 0.7
    return fuerza * (x + golpe) * 0.55 * sobre(len(t), 0.0008, 0.05)


def puerta(fuerza=0.7, **_):
    x = madera(118, 1.0)
    t = tiempo(0.34)
    pestillo = filtro(ruido(0.34), "band", [2200, 6200]) * np.exp(-t * 420) * 0.5
    x += np.roll(pestillo, int(0.028 * SR))
    return x * fuerza * 0.9


def impacto(fuerza=1.0, **_):
    t = tiempo(1.5)
    f = 36 + 60 * np.exp(-t * 14)
    hondo = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.6)
    brillo = filtro(ruido(1.5), "high", 3500) * np.exp(-t * 5.5) * 0.12
    x = hondo + brillo
    x[: int(0.34 * SR)] += madera(96, 0.9)
    return fuerza * x * 0.85


def tic(tono=1900, **_):
    t = tiempo(0.07)
    return (np.sin(2 * np.pi * tono * t) * np.exp(-t * 95) + 0.4 * filtro(ruido(0.07), "high", 4000) * np.exp(-t * 400)) * 0.3


def deslizar(**_):
    """El color que barre el mueble."""
    n = int(0.5 * SR)
    k = np.linspace(0, 1, n)
    x = barrer(ruido(0.5)[:n], 700 + 5200 * k**1.4, 1.6)
    return x * np.sin(np.pi * k**1.15) ** 1.6 * 0.42


def campana(tono=1318, **_):
    t = tiempo(1.3)
    x = sum(a * np.sin(2 * np.pi * tono * r * t) * np.exp(-t * v) for r, a, v in [(1, 1, 5), (2.01, 0.45, 8), (2.98, 0.2, 13), (4.2, 0.1, 20)])
    return x * 0.2 * sobre(len(t), 0.002, 0.2)


def puertas(**_):
    x = np.zeros(int(1.3 * SR))
    for i in range(3):
        s = aire(0.6) * 0.5
        d = int(i * 0.15 * SR)
        x[d : d + len(s)] += s
        c = madera(210 + 20 * i, 0.35)
        x[d : d + len(c)] += c
    return x


def led(**_):
    """Las luces se encienden: un acorde muy suave que florece."""
    t = tiempo(1.6)
    x = sum(np.sin(2 * np.pi * hz(n) * t * (1 + 0.0005 * i)) for i, n in enumerate(["D5", "A5", "F#6", "C#6"]))
    return x * np.clip(t / 0.35, 0, 1) ** 2 * np.exp(-t * 2.2) * 0.13 * sobre(len(t), 0.01, 0.3)


def cajon(**_):
    n = int(0.6 * SR)
    k = np.linspace(0, 1, n)
    x = filtro(ruido(0.6)[:n], "band", [350, 1900]) * np.sin(np.pi * k**0.6) ** 1.5 * 0.26
    m = madera(140, 0.4)
    return np.concatenate([x, np.zeros(len(m))]) + np.concatenate([np.zeros(n - 1200), m, np.zeros(1200)])


def toque(**_):
    t = tiempo(0.2)
    f = 900 + 700 * np.clip(t / 0.05, 0, 1)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 32) * 0.45
    return (x + filtro(ruido(0.2), "band", [1500, 6000]) * np.exp(-t * 500) * 0.5) * sobre(len(t), 0.001, 0.03)


EFECTOS = {"aire": (aire, 0.8), "huincha": (huincha, 0.85), "madera": (madera, 0.75), "puerta": (puerta, 0.85), "impacto": (impacto, 0.8), "tic": (tic, 0.6), "barrido": (deslizar, 0.85), "campana": (campana, 0.7), "puertas": (puertas, 0.8), "led": (led, 0.9), "cajon": (cajon, 0.9), "toque": (toque, 0.75)}

# La música ------------------------------------------------------------------------
# Re mayor, 120 por minuto. Cada compás: pulso en que parte, bajo, acorde y notas de la marimba.
# El final cae a `cola` pulsos del término; lo de antes se alarga o se acorta para llegar justo ahí.
LARGO = round(ficha["duracion"] / PULSO)
COLA = ficha.get("cola", 6)
FIN = LARGO - COLA
SUBE = FIN - 2
VUELTA = [
    ("D2", ["A3", "D4", "F#4", "E4"], ["F#5", "D5", "A4", "E5"]),
    ("B1", ["B3", "D4", "F#4", "A4"], ["F#5", "D5", "B4", "A5"]),
    ("G2", ["G3", "B3", "D4", "F#4"], ["D5", "B4", "G4", "F#5"]),
    ("A2", ["A3", "C#4", "E4", "B4"], ["E5", "C#5", "A4", "B5"]),
]
COMPASES = [
    (0, "G2", ["G3", "B3", "D4", "F#4"], ["D5", "B4", "G4", "F#5"]),
    (4, "A2", ["A3", "C#4", "E4", "B4"], ["E5", "C#5", "A4", "B4"]),
    (8, *VUELTA[0]),
    (12, *VUELTA[1]),
    (16, *VUELTA[2]),
    (20, *VUELTA[3]),
    (24, "B1", ["B3", "D4", "F#4", "C#5"], ["F#5", "D5", "B4", "C#5"]),
    (28, "G2", ["G3", "B3", "D4", "A4"], ["D5", "B4", "G4", "A5"]),
    *[(u, *VUELTA[i % 4]) for i, u in enumerate(range(32, SUBE, 4))],
    (SUBE, "A2", ["A3", "C#4", "E4", "B4"], []),
    (FIN, "D2", ["A3", "D4", "F#4", "E4"], ["D5", "F#5", "A5", "E5"]),
]
DIBUJO = ficha.get("dibujo") or [0, 2, 1, None, 3, 1, None, 2, 0, None, 1, 2, 3, None, 1, 2]  # semicorcheas de la marimba

colchones, melodia, ritmo, graves, efectos = (Pista() for _ in range(5))
GOLPES_BOMBO = [u for u in range(8, SUBE) if not 24 <= u < 30] + [FIN, FIN + 2]

for i, (u, raiz, acorde, notas) in enumerate(COMPASES):
    hasta = COMPASES[i + 1][0] if i + 1 < len(COMPASES) else LARGO - 1
    largo = (hasta - u) * PULSO
    lleno = 8 <= u < 24 or 32 <= u < SUBE
    colchones.poner(colchon(acorde, largo, 1500 if lleno else 1000 if u != 24 else 800), u, 0.62 if lleno else 0.8)
    if u >= 8 and u != SUBE:
        for d in ([0, 1.5, 2.5] if lleno else [0]):
            if u + d < hasta:
                melodia.poner(teclas(acorde, 0.32 if lleno else largo * 0.8), u + d, 0.75 if d == 0 else 0.5)
    for j, k in enumerate(DIBUJO):
        v = u + j * 0.25
        if k is None or not notas or v >= hasta or v >= LARGO - 2:
            continue
        # Entra de a poco: primero cada dos, después todo el dibujo.
        if (u < 4 and j % 4) or (4 <= u < 8 and j % 2) or (24 <= u < 28 and j % 2) or (u >= FIN and j % 2):
            continue
        fuerza = (0.42 if u < 8 else 0.4 if 24 <= u < 32 else 0.5 if u < FIN else 0.42 * (1 - (v - FIN) / COLA)) * (1 if j % 4 == 0 else 0.72)
        melodia.poner(marimba(notas[k], fuerza), v, 1.0, 0.35 * (-1) ** j)
    if lleno:
        for d, l in [(0, 0.42), (0.75, 0.2), (1.5, 0.4), (2.5, 0.22), (3, 0.3), (3.5, 0.2)]:
            if u + d < hasta:
                graves.poner(bajo(raiz, l), u + d, 0.6)
    elif u >= 4 and u != SUBE:
        graves.poner(bajo(raiz, min(largo, 3) * 0.95), u, 0.5)

for u in GOLPES_BOMBO:
    ritmo.poner(bombo(), u, 0.85)
for u in range(8, SUBE):
    if 24 <= u < 30:
        continue
    if u % 2:
        ritmo.poner(palmas(), u, 0.42, 0.05)
    ritmo.poner(platillo(True), u + 0.5, 0.24, -0.2)
for j in range(4 * 4, SUBE * 4):
    u = j / 4
    if 24 <= u < 26:
        continue
    ritmo.poner(semillas(), u, (0.2 if 8 <= u < 24 or u >= 32 else 0.13) * (1 if j % 4 == 2 else 0.6), 0.3)
# Antes de cada subida, un redoble corto.
for desde in (7, 31):
    for j in range(4):
        ritmo.poner(palmas(), desde + j / 4, 0.12 + 0.07 * j)
for desde, hasta in [(5.5, 8), (28.5, 32), (SUBE, FIN)]:
    largo = (hasta - desde) * PULSO
    n = int(largo * SR)
    k = np.linspace(0, 1, n)
    efectos.poner(barrer(ruido(largo)[:n], 500 + 6500 * k**2, 1.1) * k**2.4 * 0.24, desde)

# La música baja un poco con cada bombo y con cada golpe importante.
aplasta = np.ones(N + 4 * SR)


def bajar(u, cuanto, vuelve):
    i = int(u * PULSO * SR)
    m = int(vuelve * 4 * SR)
    fin = min(len(aplasta), i + m)
    aplasta[i:fin] = np.minimum(aplasta[i:fin], 1 - cuanto * np.exp(-np.arange(fin - i) / SR / vuelve))


for u in GOLPES_BOMBO:
    bajar(u, 0.42, 0.11)

for u, nombre, *resto in ficha["golpes"]:
    detalle = dict(resto[0]) if resto else {}
    lado = detalle.pop("lado", 0.0)
    hacer, gana = EFECTOS[nombre]
    efectos.poner(hacer(**detalle), u, gana, lado)
    if nombre in ("impacto", "toque"):
        bajar(u, 0.35, 0.25)

mezcla = (
    sala(colchones.x * aplasta, 0.35, 2.0) * 0.95
    + sala(melodia.x * (0.4 + 0.6 * aplasta), 0.28, 1.5) * 0.62
    + filtro(graves.x, "low", 900) * aplasta * 0.62
    + sala(ritmo.x, 0.07, 0.6) * 0.62
    + sala(efectos.x, 0.2, 1.1) * 0.78
)[:, :N]
mezcla = filtro(mezcla, "high", 28)
# Más aire y menos grave: la mayoría lo va a oír por el parlante de un celular.
mezcla = mezcla - 0.22 * filtro(mezcla, "band", [45, 130]) + 0.55 * filtro(mezcla, "high", 2600, 1)
fin = int(1.1 * SR)
mezcla[:, -fin:] *= np.cos(np.linspace(0, np.pi / 2, fin)) ** 1.5


# Volumen final: −14 LUFS y picos bajo −1 dB, que es lo que piden Instagram, TikTok y YouTube.
def tope(x, techo):
    """Limitador que mira 4 ms hacia adelante, con picos medidos entre muestras."""
    pico = np.abs(signal.resample_poly(x, 4, 1, axis=1)).reshape(2, -1, 4).max(axis=(0, 2))
    g = np.minimum(1, techo / np.maximum(pico, 1e-9))
    m = int(0.004 * SR)
    return x * uniform_filter1d(minimum_filter1d(g, 2 * m + 1), m)


def medir(x):
    wavfile.write(SALIDA, SR, (np.clip(x, -1, 1).T * 32767).astype(np.int16))
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", SALIDA, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr.split("Summary:")[1]
    return float(re.search(r"I:\s+(-?[\d.]+)", r)[1]), float(re.search(r"Peak:\s+(-?[\d.]+)", r)[1])


gana = 0.5 / np.abs(mezcla).max()
for _ in range(5):
    volumen, pico = medir(tope(mezcla * gana, 10 ** (-1.4 / 20)))
    print(f"{volumen:.1f} LUFS, pico {pico:.1f} dB")
    if abs(volumen + 14) < 0.15:
        break
    gana *= 10 ** ((-14 - volumen) / 20)
