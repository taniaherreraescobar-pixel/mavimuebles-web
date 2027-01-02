# Video promocional

Video de 25 segundos hecho por completo en código: el mismo clóset y la misma cocina 3D del diseñador de la web, filmados cuadro por cuadro con three.js. No usa fotos, canciones ni sonidos de terceros.

## Guion

| Segundo | Qué se ve | Texto |
|---|---|---|
| 0–2 | Un muro vacío; la huincha lo mide y aparece el boceto | ¿Qué harías con este muro? |
| 2–5 | El clóset se arma en el aire | Lo diseñamos pieza por pieza |
| 5–8 | Cambia de ancho y de alto con sus medidas | Se adapta a tu espacio |
| 8–11,5 | Pasan los colores y las manillas | 49 colores para elegir |
| 11,5–15 | Se abren puertas y cajones, prende la luz LED | Por dentro, a tu manera |
| 15–18 | Una cocina en L | Y también tu cocina |
| 18–21 | El diseñador de la web en un celular | Diséñalo tú en el celular |
| 21–25 | Logo, WhatsApp e Instagram | Diseña el tuyo en 3D · Cotiza por WhatsApp |

## Cómo se vuelve a hacer

```bash
npm run build && node e2e/servidor.mjs &              # la web, para fotografiar el diseñador
node herramientas/video/pantallas.mjs                 # las pantallas del celular
node herramientas/video/filmar.mjs --salida /tmp/cuadros --video /tmp/mudo.mp4
uv run herramientas/video/sonido.py /tmp/cuadros/ficha.json /tmp/sonido.wav
ffmpeg -i /tmp/mudo.mp4 -i /tmp/sonido.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart video.mp4
```

Para ponerle voz, mira `herramientas/voz/LEEME.md`.

La portada sale con `--lista 398 --tomas 24 --portada`.

Los 750 cuadros demoran cerca de 20 minutos en una máquina sin tarjeta de video. Para mirar un cambio, basta con pocos cuadros en chico: `--lista 60,200,400 --escala 0.5 --tomas 6`. La versión horizontal sale con `--formato 16x9`.

## Qué hay en cada archivo

- `guion.ts`: los tiempos de todo (en pulsos de medio segundo), los colores que pasan y la lista de sonidos.
- `rotulos.ts`: los textos, las cotas y el cierre con los datos de contacto.
- `pelicula.ts`: las escenas y las cámaras. `mueble.ts`, `utileria.ts` y `estudio.ts`: los muebles, los adornos y la luz.
- `sonido.py`: la música y los efectos. Lee los mismos tiempos del guion, así el sonido nunca se corre de la imagen.

## Reglas

- Todo va rotulado "Imagen referencial": son modelos 3D, no trabajos hechos.
- No muestra precios ni dice que la web los muestra: el precio se da por WhatsApp. Si cambia el diseñador, se repiten las pantallas.
- Los datos de contacto y la cantidad de colores deben calzar con la web (`src/lib/contacto.ts` y `src/data/materiales/`).
