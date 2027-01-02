# Videos explicativos

Videos verticales de 25 a 34 segundos que explican una idea con la marca: página blanca, título grande, comparación y cierre con WhatsApp (o con la dirección de la web). Están hechos por completo en código; no usan fotos, música ni sonidos de terceros.

| Video | Archivo | Qué usa |
|---|---|---|
| Por qué una cuesta más | `costo.ts` | 3D |
| Cuántos viven en tu casa | `casa.ts` | renders de `herramientas/cocinas` y sus planos |
| Tres medidas | `medidas.ts` | 3D |
| Dime tu piso | `color.ts` | renders de la misma cocina con seis combinaciones |
| No te cabe la ropa | `closet.ts` | 3D |
| Serie "Mismo tamaño, otro precio" (`chica`, `mediana`, `grande`) | `adivina.ts` | 3D |
| Comienza a diseñar | `disena.ts` | fotos del diseñador de la web, funcionando |

## Hacer uno

```bash
node herramientas/video/filmar.mjs --pagina herramientas/explicativos/index.html --cual closet \
  --salida /tmp/closet --tomas 8 --video /tmp/closet/mudo.mp4
uv run herramientas/video/sonido.py /tmp/closet/ficha.json /tmp/closet/sonido.wav
ffmpeg -i /tmp/closet/mudo.mp4 -i /tmp/closet/sonido.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart closet.mp4
```

- `casa` y `color` necesitan `--carpeta <carpeta>` con los renders en `fotos/<clave>-alta.png` y `colores/piso-<claro|gris|oscuro>-<antes|despues>-alta.png`. Demoran cerca de un minuto con `--tomas 1`.
- `disena` necesita `--carpeta <carpeta>` con las pantallas que deja `disena-pantallas.mjs`. Son del diseñador de verdad: si cambia la web, se toman de nuevo (unos 5 minutos) y se filma otra vez (1 minuto).

```bash
npm run build && node e2e/servidor.mjs &
node herramientas/explicativos/disena-pantallas.mjs /tmp/pantallas
node herramientas/video/filmar.mjs --pagina herramientas/explicativos/index.html --cual disena \
  --salida /tmp/disena --tomas 1 --carpeta /tmp/pantallas --video /tmp/disena/mudo.mp4
```

  Su voz está en `herramientas/voz/disena.json`. Nombre, comuna y teléfono del formulario son inventados.
- Los de 3D demoran unos 10 a 15 minutos con `--tomas 8`.
- Para mirar cuadros sueltos: `--lista 30,200,400 --tomas 2`.

## Las piezas

- `indice.ts`: la lista de videos.
- `pagina.ts`: lo que va sobre el papel (títulos, tarjetas A/B, medidas, listas, cierre). Cambia aquí el teléfono o el cierre y cambia en todos.
- `taller3d.ts`: el estudio blanco y las piezas 3D (cubiertas, muebles).
- `muestras.ts`: lo que se ve de cerca (cubierta cortada, cajón por piezas, canasto extraíble, cubertero).
- `fotos.ts`: encuadrar un render y pasar de uno a otro.

Los tiempos van en pulsos de medio segundo (`u`). Cada video dice cuántos pulsos dura, cuántos ocupa el cierre (`cola`) y qué suena en cada momento (`golpes`); `sonido.py` arma la música con ese mismo largo.

## Otro capítulo de la serie

En `adivina.ts`, `capitulo()` recibe los textos y una función que arma las dos cocinas y la muestra de cerca. Los momentos (`T`) son los mismos en todos, para que la voz calce. La versión para poner voz es la misma con la música 11 dB más abajo:

```bash
ffmpeg -i capitulo.mp4 -c:v copy -af volume=-11dB -c:a aac -b:a 256k -movflags +faststart capitulo-para-tu-voz.mp4
```

## Reglas

- Todo render lleva "Imagen referencial".
- Nada de precios, costos ni promesas. Los signos $ del primer video solo comparan.
- Los textos importantes quedan entre los 200 y los 1.700 píxeles de alto, para que Instagram no los tape.
