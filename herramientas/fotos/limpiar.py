"""
Limpia las fotos reales de los trabajos: endereza las verticales, corrige el tono de la luz, aclara y recorta.
No borra ni agrega nada: lo que se ve es el trabajo tal como quedó.

  pip install opencv-python-headless numpy
  python3 herramientas/fotos/limpiar.py herramientas/fotos/fotos.json fotos-originales src/assets/proyectos

Cada pedido: {"foto", "salida", "recorte": [x0, y0, x1, y1] en 0–1 sobre la foto ya derecha,
"proporcion": ancho/alto, "blanco": "mueble" si el mueble blanco llena la foto, o [x, y] de algo que en la vida real es blanco, "tibio": cuánto se deja del tono
original (0–1), "luz": 0.5 es neutro, "derecha": 0–1 cuánto se endereza,
"zona": parte útil de la foto original, "tapar": zonas con caras o datos del cliente}.
"""
import json
import math
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

cv2.setNumThreads(1)
PESO_MAXIMO = 600 * 1024  # por foto; lo revisa src/lib/proyectos.test.ts


def abrir(ruta):
    # IMREAD_COLOR respeta la orientación con que se tomó la foto y no arrastra el GPS.
    return cv2.imread(ruta, cv2.IMREAD_COLOR)


def lineas(gris):
    lado = max(gris.shape)
    k = 1400 / lado
    chica = cv2.resize(gris, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    seg = cv2.createLineSegmentDetector().detect(chica)[0]
    if seg is None:
        return np.zeros((0, 4))
    seg = seg.reshape(-1, 4) / k
    dx, dy = seg[:, 2] - seg[:, 0], seg[:, 3] - seg[:, 1]
    largo = np.hypot(dx, dy)
    # Las casi verticales y largas: cantos de puertas, muros y marcos.
    return seg[(np.abs(dx) < np.abs(dy) * 0.45) & (largo > lado * 0.04)]


def giro(cabeceo, ladeo):
    c, s = math.cos(cabeceo), math.sin(cabeceo)
    C, S = math.cos(ladeo), math.sin(ladeo)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]]) @ np.array([[C, -S, 0], [S, C, 0], [0, 0, 1]])


def enderezar(img, fuerza=1.0, zona=None):
    zona = zona or [0, 0, 1, 1]
    h, w = img.shape[:2]
    f = 0.72 * max(h, w)
    K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]])
    Ki = np.linalg.inv(K)
    seg = lineas(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY))
    if len(seg) < 6:
        fuerza, seg = 0, np.array([[0, 0, 0, h]], float)
    a = Ki @ np.c_[seg[:, :2], np.ones(len(seg))].T
    b = Ki @ np.c_[seg[:, 2:], np.ones(len(seg))].T
    peso = np.hypot(seg[:, 2] - seg[:, 0], seg[:, 3] - seg[:, 1])

    def costo(p, r):
        R = giro(p, r)
        A, B = R @ a, R @ b
        ang = np.abs(np.arctan2(A[0] / A[2] - B[0] / B[2], np.abs(A[1] / A[2] - B[1] / B[2])))
        return float((peso * np.minimum(ang, 0.035)).sum())

    mejor, paso = (0.0, 0.0), 0.04
    for vuelta in range(5):
        n = 9 if vuelta == 0 else 3
        mejor = min(((mejor[0] + i * paso, mejor[1] + j * paso) for i in range(-n, n + 1) for j in range(-n, n + 1) if abs(mejor[0] + i * paso) < 0.42 and abs(mejor[1] + j * paso) < 0.2), key=lambda t: costo(*t))
        paso /= 3
    p, r = mejor[0] * fuerza, mejor[1] * fuerza
    H = K @ giro(p, r) @ Ki
    # Que entre toda la foto, sin agrandarla de más.
    e = np.array([[0, 0, 1], [w, 0, 1], [w, h, 1], [0, h, 1]], float).T
    q = H @ e
    q = q[:2] / q[2]
    x0, y0 = q.min(1)
    x1, y1 = q.max(1)
    k = min(1.0, 1.35 * max(w, h) / max(x1 - x0, y1 - y0))
    T = np.array([[k, 0, -x0 * k], [0, k, -y0 * k], [0, 0, 1]])
    tam = (int((x1 - x0) * k), int((y1 - y0) * k))
    recta = cv2.warpPerspective(img, T @ H, tam, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    util = np.zeros((h, w), np.uint8)
    util[int(zona[1] * h) + 3:int(zona[3] * h) - 3, int(zona[0] * w) + 3:int(zona[2] * w) - 3] = 255
    return recta, cv2.warpPerspective(util, T @ H, tam, flags=cv2.INTER_NEAREST), (round(math.degrees(p), 1), round(math.degrees(r), 1))


def mayor_rectangulo(util, minimo, maximo, piso=0.68):
    """El recorte que más mueble muestra sin tocar los bordes vacíos, con una proporción ancho/alto entre las dos dadas.
    Lo que queda bajo `piso` (0–1 del alto) es suelo y cuenta poco, para que el recorte no se coma la parte de arriba."""
    k = 110 / max(util.shape)
    m = cv2.erode(cv2.resize(util, None, fx=k, fy=k, interpolation=cv2.INTER_NEAREST), np.ones((3, 3), np.uint8), borderType=cv2.BORDER_CONSTANT, borderValue=0) > 0
    h, w = m.shape
    vale = np.r_[0, np.cumsum(np.where(np.arange(h) < piso * h, 1.0, 0.25))]
    alto = np.zeros(w, int)
    mejor = (0, None)
    for y in range(h):
        alto = np.where(m[y], alto + 1, 0)
        for x in range(w):
            tope = 10**9
            for x1 in range(x, w):
                tope = min(tope, alto[x1])
                if tope == 0:
                    break
                cw = x1 - x + 1
                ch = int(min(tope, cw / minimo))
                if ch == 0:
                    continue
                if cw / ch > maximo:
                    continue
                puntos = cw * (vale[y + 1] - vale[y + 1 - ch])
                if puntos > mejor[0]:
                    mejor = (puntos, (x / w, float((y + 1 - ch) / h), (x1 + 1) / w, (y + 1) / h))
    return mejor[1]


def lineal(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def revelar(img, pedido):
    x = lineal(img.astype(np.float32) / 255)
    if 'blanco' in pedido:
        h, w = x.shape[:2]
        if pedido['blanco'] == 'mueble':
            # Mueble blanco que llena la foto: el tono de las zonas claras, sin contar el sol directo.
            q = x[::8, ::8].reshape(-1, 3)
            claro = q.mean(1)
            m = np.median(q[(claro > np.percentile(claro, 55)) & (claro < np.percentile(claro, 90))], 0)
        else:
            u, v = pedido['blanco']
            r = max(6, w // 60)
            cx, cy = int(u * w), int(v * h)
            m = np.median(x[max(0, cy - r):cy + r, max(0, cx - r):cx + r].reshape(-1, 3), 0)
        g = m.mean() / np.maximum(m, 1e-3)
        g = g ** (1 - pedido.get('tibio', 0.25))
        x = x * g.astype(np.float32)
    y = srgb(x).astype(np.float32)
    lab = cv2.cvtColor(np.clip(y, 0, 1), cv2.COLOR_BGR2LAB)
    L = lab[..., 0] / 100
    # Aclara las sombras según la luz de cada zona, sin aplanar los bordes.
    base = cv2.ximgproc.guidedFilter(L, L, 60, 0.02) if hasattr(cv2, 'ximgproc') else cv2.bilateralFilter(cv2.resize(L, None, fx=0.125, fy=0.125, interpolation=cv2.INTER_AREA), 0, 0.18, 12)
    if base.shape != L.shape:
        base = cv2.resize(base, (L.shape[1], L.shape[0]), interpolation=cv2.INTER_CUBIC)
    base = np.clip(base, 0.02, 1)
    detalle = L - base
    alto = np.percentile(base, 98)
    base = np.clip(base / alto * 0.955, 0, 1)
    luz = pedido.get('luz', 0.5)
    base = base ** (math.log(luz) / math.log(0.5)) if luz != 0.5 else base
    base = base ** (1 / (1 + pedido.get('sombras', 0.18) * (1 - base)))
    lab[..., 0] = np.clip(base + detalle * 1.08, 0, 1) * 100
    lab[..., 1:] *= pedido.get('color', 1.0)
    y = np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2BGR), 0, 1)
    return (y * 255 + 0.5).astype(np.uint8)


def recortar(img, caja, proporcion):
    h, w = img.shape[:2]
    x0, y0, x1, y1 = [int(v * t) for v, t in zip(caja, (w, h, w, h))]
    if proporcion:
        cw, ch = x1 - x0, y1 - y0
        if cw / ch > proporcion:
            q = int(ch * proporcion)
            x0 += (cw - q) // 2
            x1 = x0 + q
        else:
            q = int(cw / proporcion)
            y0 += (ch - q) // 2
            y1 = y0 + q
    return img[y0:y1, x0:x1]


def tapar(img, zona):
    """Borronea caras o datos personales del cliente (zona en 0–1 de la foto final)."""
    h, w = img.shape[:2]
    x0, y0, x1, y1 = [int(v * t) for v, t in zip(zona, (w, h, w, h))]
    m = np.zeros((h, w), np.float32)
    m[y0:y1, x0:x1] = 1
    m = cv2.GaussianBlur(m, (0, 0), w * 0.003)[..., None]
    borrosa = cv2.GaussianBlur(img, (0, 0), w * 0.011)
    return (img * (1 - m) + borrosa * m + 0.5).astype(np.uint8)


def hacer(pedido, origen, destino):
    img = abrir(os.path.join(origen, pedido['foto']))
    recta, util, angulos = enderezar(img, pedido.get('derecha', 1), pedido.get('zona'))
    caja = pedido.get('recorte') or mayor_rectangulo(util, *pedido.get('proporciones', [0.64, 1.5]), pedido.get('piso', 0.68))
    lista = recortar(recta, caja, pedido.get('proporcion'))
    vacio = float((recortar(util, caja, pedido.get('proporcion')) == 0).mean())
    lista = revelar(lista, pedido)
    for zona in pedido.get('tapar', []):
        lista = tapar(lista, zona)
    tope = pedido.get('lado', 2000)
    k = min(1, tope / max(lista.shape[:2]))
    if k < 1:
        lista = cv2.resize(lista, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    ruta = os.path.join(destino, pedido['salida'])
    os.makedirs(os.path.dirname(ruta) or '.', exist_ok=True)
    for calidad in range(86, 58, -4):
        cv2.imwrite(ruta, lista, [cv2.IMWRITE_JPEG_QUALITY, calidad, cv2.IMWRITE_JPEG_OPTIMIZE, 1, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
        if os.path.getsize(ruta) <= PESO_MAXIMO:
            break
    aviso = f', OJO: {vacio:.1%} vacío' if vacio > 0.0005 else ''
    return f"{pedido['salida']}: {lista.shape[1]}×{lista.shape[0]}, giro {angulos}, recorte {[round(c, 2) for c in caja]}{aviso}"


if __name__ == '__main__':
    lista, origen, destino = sys.argv[1:4]
    pedidos = json.load(open(lista))
    with ProcessPoolExecutor(4) as grupo:
        for linea in grupo.map(hacer, pedidos, [origen] * len(pedidos), [destino] * len(pedidos)):
            print(linea)
