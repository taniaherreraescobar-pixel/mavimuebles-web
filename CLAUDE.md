# MaviMuebles — instrucciones para Claude Code

Lee este archivo completo antes de tocar el código.

## Quién y qué
- **Dueña:** Tania Herrera Escobar. Es la dueña y la que decide. No es programadora: explícale en español simple, sin jerga técnica, y con un tono directo y estructurado, con entregables concretos. No uses lenguaje motivacional. Su hermano (GitHub `fabian-bit-creador`) la ayuda con el proyecto.
- **Negocio:** MaviMuebles, cocinas y clósets de melamina a medida. Fabrica en taller propio con su socio y maestro, Víctor. Instala a domicilio en todo Santiago y alrededores, incluidos Chicureo y Melipilla.
- **Instagram:** @mavimuebless, cuenta comercial, con 4.100 seguidores al 5 de diciembre de 2026.
- **Este repo:** la web pública de MaviMuebles. Se publica en Vercel; todavía no hay dominio propio.

## Documentos que mandan (en este orden)
1. `docs/superpowers/specs/2026-12-05-web-mavimuebles-design.md`: el diseño aprobado por Tania (qué y por qué).
2. `docs/superpowers/plans/2026-12-05-web-mavimuebles.md`: el plan de 11 tareas (cómo). **Ejecútalo tarea por tarea**, con el skill `superpowers:executing-plans` si está disponible. Marca los checkboxes, haz un commit por tarea y pruébalas antes de avanzar.
3. `docs/negocio/contexto-y-hoja-de-ruta.md`: el contexto del negocio, la marca, la voz y las fases siguientes (contenido, automatizaciones, publicidad y precios).

Si algo del plan contradice el diseño, manda el diseño. Si el diseño no responde algo que cambia lo que se construye, pregúntale a Tania; para todo lo demás decide tú y anótalo en el commit.

## Reglas que no se rompen
- **Nunca** publiques costos, márgenes, valor hora, precios de proveedor ni la dirección del taller. El cliente solo ve **rangos de precio de venta**.
- `referencias/cotizador-interno-original.html` es la herramienta **interna** antigua (muestra costos). Úsala solo como referencia de lógica. **Nunca** la publiques ni la copies a `public/`.
- Plazo que se publica: **"7 días desde la confirmación"**.
- Texto obligatorio junto a cualquier precio: "Precio referencial. El valor final se confirma después de la medición en tu casa."
- Las imágenes generadas con IA se rotulan "Imagen referencial". No las presentes como trabajos reales.
- Fotos de clientes: quita caras, patentes, direcciones y metadatos GPS antes de publicarlas.
- Todos los textos van en español de Chile, con tuteo.

## Datos de contacto (publicables)
- WhatsApp: **+56 9 3388 9061** → `https://wa.me/56933889061`
- Correo: **mavimuebleschile@gmail.com**
- Cobertura: todo Santiago y alrededores (Chicureo, Melipilla y otras). Servicio a domicilio.

## Marca
- **Colores:** celeste `#17D4DF` (solo como acento), negro `#000000`, grafito `#333840`, gris `#737373` y blanco `#FFFFFF`.
- **Logo:** marco superior celeste, casa con "M/H" interior y el texto "MAVIMUEBLES" con la M en celeste. Los originales están en `public/logo/`; la tarea 2 del plan los rehace en SVG.
- **Tipografía:** Montserrat (títulos, mayúsculas espaciadas como el logo) e Inter (texto).
- **Fotos:** luz clara, como en su Instagram.
- **Voz:** cercana pero experta, directa, mostrando el taller real y el antes y después. Sin promesas infladas.

## Recursos y dónde están
- **Fotos y videos de trabajos (Google Drive de Tania):** carpeta "Mavimuebless" (id `1HP8W9M-wSftiC9RHD4eXxMerhGY5PTcI`, 33 fotos y 18 videos) y carpeta "MAVI página productos" (id `1TZXUrpBp69YyHtdfJd_cZ3UxKbzC6cCq`, 39 fotos y 3 videos). Usa el conector de Google Drive si está disponible; si no, pídele a Tania que las descargue en `fotos-originales/` (carpeta ignorada por git).
- **Propuesta 3D de ejemplo:** `referencias/propuesta-cocina-160x200/`, con el visor three.js y el modelo GLB de Blender en base64. Es la base de la tarea 10.
- **Precios:** `src/data/precios.json` (se crea en la tarea 3). El precio ancla es un clóset blanco de melamina de 15 mm a **$590.000**; se asume una medida de 2,0 × 2,4 m, por confirmar. Los precios de cocina son provisionales (`"revisar": true`). La plancha de melamina cuesta hoy $52.000 (dato interno, **no** se publica).
- **Proveedores (internos, no se publican como precios):** LIB (melamina y corte), Imperial (herrajes Kutz, Ducasse y otros). Materiales: Masisa y otras marcas.

## Flujo de trabajo
- Rama de trabajo: crea una por tarea o bloque (`web/tarea-N-...`) y haz merge a `main` cuando la tarea pase sus pruebas. `main` es lo que Vercel publica.
- Antes de decir que algo está listo: `npm run build` sin errores, `npx vitest run` en verde y, si es visual, revísalo en un viewport de celular (390×844).
- Al terminar cada tarea, cuéntale a Tania en 2 o 3 líneas qué quedó y qué puede revisar.
- Fecha meta de publicación: **lunes 21 de diciembre de 2026**.
