"""Genera los trazos del logo de MaviMuebles para src/lib/logo-trazos.ts.

Uso (una sola vez, o si cambia la tipografía):
    pip install fonttools brotli
    python3 scripts/generar-logo.py

- La marca (marco celeste + casa) se dibuja con la geometría medida en
  public/logo/logo-negro-blanco.jpg (marca de 290 x 356 unidades).
- El texto MAVIMUEBLES se convierte a trazos con Montserrat Bold (700),
  el peso medido en el logo original, para que el SVG no dependa de la fuente.
"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import math, json, pathlib

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FUENTE = RAIZ / 'node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2'
PESO = 700
ESPACIADO = 0.31  # em, medido en el original (726 px de ancho a 47 px de altura de mayúscula)

# ---- Marca: geometría en unidades (ancho 290, alto 356) ----
B = 34                     # grosor de barra
T = math.tan(math.radians(30))
PICO = 61                  # y del pico del techo
def techo(x): return PICO + abs(x - 145) * T
BAJO = B / math.cos(math.radians(30))   # grosor vertical del techo
def bajo(x): return techo(x) + BAJO

def r(v): return f"{v:.2f}".rstrip('0').rstrip('.')
def poly(puntos): return 'M' + 'L'.join(f"{r(x)} {r(y)}" for x, y in puntos) + 'Z'

marco = poly([(0, 0), (290, 0), (290, 107), (256, 107), (256, B), (B, B), (B, 107), (0, 107)])
casa = ''.join([
    poly([(0, 356), (0, techo(0)), (B, techo(B)), (B, 322), (256, 322), (256, techo(256)), (290, techo(290)), (290, 356)]),
    poly([(64, techo(64)), (145, PICO), (226, techo(226)), (226, 293), (192, 293), (192, bajo(192)),
          (162, bajo(162)), (162, 186), (128, 186), (128, bajo(128)), (98, bajo(98)), (98, 293), (64, 293)]),
    poly([(128, 218), (162, 218), (162, 322), (128, 322)]),
])

# ---- Texto ----
fuente = instantiateVariableFont(TTFont(FUENTE), {'wght': PESO})
glifos = fuente.getGlyphSet(); cmap = fuente.getBestCmap()
ALTO_MAY = 700
texto = 'MAVIMUEBLES'
x = 0.0
trazos = []
primero_lsb = None
for i, c in enumerate(texto):
    g = cmap[ord(c)]
    bp = BoundsPen(glifos); glifos[g].draw(bp)
    x0, _, x1, _ = bp.bounds
    if i == 0:
        primero_lsb = x0
    pen = SVGPathPen(glifos, ntos=lambda v: r(v))
    # y hacia abajo: la línea superior de la mayúscula queda en 0 y la base en 700
    glifos[g].draw(TransformPen(pen, (1, 0, 0, -1, x - primero_lsb, ALTO_MAY)))
    trazos.append(pen.getCommands())
    ultimo_x1 = x - primero_lsb + x1
    x += fuente['hmtx'][g][0] + ESPACIADO * 1000

ancho_texto = ultimo_x1
salida = f"""// Generado por scripts/generar-logo.py. No editar a mano.
export const MARCA = {{ ancho: 290, alto: 356 }} as const;
export const MARCO = '{marco}';
export const CASA = '{casa}';
/** Texto MAVIMUEBLES en unidades de fuente: mayúscula de 0 a {ALTO_MAY}. */
export const TEXTO = {{ ancho: {r(ancho_texto)}, alto: {ALTO_MAY} }} as const;
export const TEXTO_M = '{trazos[0]}';
export const TEXTO_RESTO = '{''.join(trazos[1:])}';
"""
(RAIZ / 'src/lib/logo-trazos.ts').write_text(salida)
print('ancho texto', ancho_texto, 'bytes', len(salida))
