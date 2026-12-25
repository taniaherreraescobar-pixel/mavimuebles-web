# Cocinas en render

Ocho distribuciones de cocina, cada una con una ventana distinta, terminadas como foto. Con ellas salen el video "¿Qué forma tiene tu cocina?", el carrusel de Instagram y las imágenes horizontales.

| Cocina | Espacio | Ventana |
|---|---|---|
| Compacta | Muro de 2,4 m | Alargada, entre los muebles |
| Lineal | Muro de 3,6 m | Sobre el lavaplatos |
| En L | 3,3 × 3,0 m | Al costado |
| En L | 3,2 × 3,2 m | Dos, en la esquina |
| En paralelo | 2,5 × 3,4 m | Al fondo del pasillo |
| En U | 2,8 × 3,0 m | Al centro |
| Con península | 5,6 × 3,4 m | Amplia |
| Con isla | 4,6 × 4,4 m | Ventanal al patio |

El diseñador de la web todavía no ofrece la U, la paralela, la península ni la isla (ver el diseño de la fase 2): por ahora estas cocinas son material para redes.

## Cambiar o agregar una cocina

Todo está en `distribuciones.ts`, en centímetros: la pieza, las ventanas, los módulos, los colores del catálogo y la cámara. `npx vitest run herramientas` revisa que se pueda fabricar: módulos de hasta 1 metro, nada delante de las ventanas, pasillos de 90 cm o más y campana sobre la encimera.

## Hacer las imágenes

Se necesita Blender como módulo de Python (`uv pip install bpy pillow numpy scipy OpenEXR`, con Python 3.13).

```bash
python herramientas/cocinas/bajar_recursos.py recursos            # texturas, plantas y vista exterior (135 MB, Poly Haven, CC0)
node herramientas/cocinas/exportar.mjs salida                     # salida/cocinas.json
python herramientas/cocinas/render.py --cocinas salida/cocinas.json --recursos recursos --salida salida/fotos \
  --clave u --ancho 1152 --muestras 44                            # vertical; con --vista ancha, horizontal
python herramientas/cocinas/render.py … --salida salida/formas --clave u --ancho 1152 --solo-boceto
python herramientas/cocinas/lineas.py salida/formas/u-alta-formas.exr salida/bocetos/u.png
```

Para probar un cambio basta con `--ancho 400 --muestras 12` (medio minuto). En calidad final cada cocina demora unos 5 minutos en 4 núcleos sin tarjeta de video.

## Hacer el video y las láminas

```bash
P="--pagina herramientas/cocinas/recorrido/index.html --carpeta salida"
node herramientas/video/filmar.mjs $P --salida cuadros --video mudo.mp4      # el recorrido, 25 segundos
uv run herramientas/video/sonido.py cuadros/ficha.json musica.wav
ffmpeg -i mudo.mp4 -i musica.wav -c:v copy -c:a aac -b:a 256k -shortest video.mp4
node herramientas/video/filmar.mjs $P --salida laminas --formato 4x5         # portada, 8 cocinas y cierre
node herramientas/video/filmar.mjs $P --salida anchas --formato 16x9
```

## Reglas

- Toda imagen lleva "Imagen referencial": son modelos, no trabajos hechos.
- No se muestran precios ni proveedores.
- Los colores y las manillas salen del mismo catálogo de la web; las medidas y la altura de los muebles, de las mismas constantes del diseñador.
