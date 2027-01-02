# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "scipy"]
# ///
"""Pone una voz grabada sobre un video que ya tiene música, frase por frase.

    uv run herramientas/voz/doblar.py <guion.json> <voz.mp3> <video.mp4> <salida.mp4>

`guion.json` trae `cortes` (de qué segundo a qué segundo está cada frase en la grabación) y `lugares` (desde
cuándo y hasta cuándo cabe esa frase en el video). Si una frase no cabe, la apura sin cambiarle el tono, hasta
un 15 %; si ni así cabe, se detiene y avisa. La música baja sola mientras hablan. La imagen no se vuelve a comprimir.
"""
import json
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d

SR = 48000
APURO = 1.15
BAJA = 13.0  # dB que baja la música bajo la voz
SONORIDAD_VOZ = -15.5
SONORIDAD = -14.0
TECHO = 10 ** (-1.5 / 20)

guion, voz, video, salida = sys.argv[1:5]
datos = json.load(open(guion))


def leer(ruta, canales, filtros="anull", desde=None, largo=None):
    corte = ([] if desde is None else ["-ss", f"{desde}", "-t", f"{largo}"])
    crudo = subprocess.run(
        ["ffmpeg", "-v", "error", *corte, "-i", ruta, "-vn", "-af", filtros, "-ac", str(canales), "-ar", str(SR), "-f", "f32le", "-"],
        check=True, capture_output=True).stdout
    return np.frombuffer(crudo, np.float32).reshape(-1, canales).astype(float)


def sonoridad(x):
    """LUFS integrado (BS.1770) de un arreglo [muestras, canales] a 48 kHz."""
    a = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    a = signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], a, axis=0)
    bloque, paso = int(0.4 * SR), int(0.1 * SR)
    e = np.array([np.mean(a[i:i + bloque] ** 2, axis=0).sum() for i in range(0, len(a) - bloque, paso)])
    lufs = lambda p: -0.691 + 10 * np.log10(p)
    e = e[lufs(e + 1e-12) > -70]
    return lufs(e[lufs(e) > lufs(e.mean()) - 10].mean())


def ganancia(db):
    return 10 ** (db / 20)


musica = leer(video, 2)
n = len(musica)
pista = np.zeros(n)
habla = np.zeros(n)
for i, ((a, b), (desde, hasta)) in enumerate(zip(datos["cortes"], datos["lugares"], strict=True), 1):
    largo = b - a
    apuro = max(1.0, largo / (hasta - desde))
    if apuro > APURO:
        sys.exit(f"La frase {i} dura {largo:.2f} s y solo caben {hasta - desde:.2f}: hay que acortarla.")
    filtros = f"rubberband=tempo={apuro:.4f}:formant=preserved:pitchq=quality" if apuro > 1.001 else "anull"
    x = leer(voz, 1, filtros, a, largo)[:, 0]
    borde = int(0.012 * SR)
    x[:borde] *= np.linspace(0, 1, borde)
    x[-borde:] *= np.linspace(1, 0, borde)
    p = int(desde * SR)
    x = x[:n - p]
    pista[p:p + len(x)] += x
    habla[p:p + len(x)] = 1
    print(f"frase {i}: {desde:5.2f} a {desde + len(x) / SR:5.2f} s, apuro {apuro:.2f}")

# La voz: sin retumbe, un poco más clara y pareja.
pista = signal.sosfilt(signal.butter(2, 85, "highpass", fs=SR, output="sos"), pista)
pista += 0.18 * signal.sosfilt(signal.butter(2, [2800, 7000], "bandpass", fs=SR, output="sos"), pista)
pista *= ganancia(-18 - sonoridad(pista[:, None]))
nivel = np.sqrt(signal.sosfiltfilt(signal.butter(1, 12, fs=SR, output="sos"), pista ** 2).clip(1e-9))
pista *= np.minimum(1, (nivel / ganancia(-20)) ** -0.45)
pista *= ganancia(SONORIDAD_VOZ - sonoridad(pista[:, None]))

# La música baja un poco antes de cada frase y vuelve con calma; las pausas cortas no la hacen subir.
anticipo, pausa = int(0.12 * SR), int(0.55 * SR)
tapa = habla.copy()
orillas = np.flatnonzero(np.diff(np.concatenate([[0], habla, [0]])))
for fin, inicio in zip(orillas[1::2], orillas[2::2]):
    if inicio - fin < pausa:
        tapa[fin:inicio] = 1
for inicio in orillas[::2]:
    tapa[max(0, inicio - anticipo):inicio] = 1
suave = int(0.18 * SR)
ventana = np.hanning(2 * suave + 1)
curva = signal.fftconvolve(np.pad(tapa, suave, mode="edge"), ventana / ventana.sum(), "valid").clip(0, 1)
mezcla = musica * ganancia(-BAJA * curva)[:, None] + pista[:, None]

for _ in range(3):  # sonoridad pareja con los demás videos y sin picos
    mezcla *= ganancia(SONORIDAD - sonoridad(mezcla))
    pico = np.abs(mezcla).max(axis=1)
    freno = np.minimum(1, TECHO / pico.clip(1e-9))
    v = int(0.004 * SR)
    freno = uniform_filter1d(minimum_filter1d(freno, 2 * v + 1), v)
    mezcla *= freno[:, None]

subprocess.run(
    ["ffmpeg", "-y", "-v", "error", "-i", video, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
     "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", salida],
    input=mezcla.astype(np.float32).tobytes(), check=True)
hablando = habla > 0
print(f"voz {sonoridad(pista[:, None]):.1f} LUFS, música bajo la voz {sonoridad((musica * ganancia(-BAJA * curva)[:, None])[hablando]):.1f} LUFS, total {sonoridad(mezcla):.1f} LUFS")
