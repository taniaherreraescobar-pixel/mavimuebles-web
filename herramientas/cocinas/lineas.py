"""Dibuja el boceto a línea de una cocina a partir de las pasadas de forma que deja `render.py --boceto`.

    python lineas.py <cocina-formas.exr> <salida.png>

Hay línea donde cambia el objeto, donde se quiebra la superficie o donde salta la distancia.
"""
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import binary_dilation, gaussian_filter

PAPEL = np.array([246, 244, 240]) / 255
TINTA = np.array([51, 56, 64]) / 255

partes = {p.name(): p.channels for p in OpenEXR.File(sys.argv[1]).parts}
indice = partes["ViewLayer.Object Index"]["ViewLayer.Object Index.X"].pixels
prof = partes["ViewLayer.Depth"]["ViewLayer.Depth.Z"].pixels
normal = np.stack([partes["ViewLayer.Normal"][f"ViewLayer.Normal.{e}"].pixels for e in "XYZ"], -1)


def cambia(f):
    """Aplica f entre cada punto y su vecino de la derecha y de abajo."""
    sal = np.zeros(indice.shape, bool)
    sal[:, 1:] |= f(np.s_[:, 1:], np.s_[:, :-1])
    sal[1:] |= f(np.s_[1:], np.s_[:-1])
    return sal


# 1/distancia es pareja sobre un plano visto en perspectiva: solo se quiebra en los bordes.
cerca = 1 / np.clip(prof, 0.05, 60)
salto = cambia(lambda a, b: np.abs(cerca[a] - cerca[b]) > 0.03 * np.maximum(cerca[a], cerca[b]))
objeto = cambia(lambda a, b: indice[a] != indice[b])
hay = np.abs(normal).sum(-1) > 0.1  # afuera de la ventana no hay superficie
quiebre = cambia(lambda a, b: ((normal[a] * normal[b]).sum(-1) < 0.8) & hay[a] & hay[b])
# Entre dos piezas del mismo plano (un muro partido por la ventana) no va línea.
junta = objeto & ~quiebre & ~cambia(lambda a, b: np.abs(cerca[a] - cerca[b]) > 0.0012 * cerca[a])

fina = gaussian_filter(((objeto & ~junta) | quiebre).astype(np.float32), 0.8)
gruesa = gaussian_filter(binary_dilation(salto, iterations=1).astype(np.float32), 0.8)
tinta = np.clip(np.maximum(fina * 1.15, gruesa), 0, 1)

# Un tono plano muy suave según hacia dónde mira cada cara, como un dibujo de taller.
sombra = 1 - 0.075 * np.abs(normal[..., 0]) - 0.035 * np.clip(-normal[..., 1], 0, 1)
sombra[~hay] = 1.03
papel = PAPEL * sombra[..., None]
imagen = papel + (TINTA - papel) * tinta[..., None] * 0.92
alto, ancho = indice.shape
imagen = imagen[: alto // 2 * 2, : ancho // 2 * 2].reshape(alto // 2, 2, ancho // 2, 2, 3).mean((1, 3))
Image.fromarray((np.clip(imagen, 0, 1) * 255).round().astype(np.uint8)).save(sys.argv[2])
