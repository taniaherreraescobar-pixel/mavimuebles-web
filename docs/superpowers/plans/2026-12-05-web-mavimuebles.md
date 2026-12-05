# Web MaviMuebles — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sitio de MaviMuebles en Vercel que convierte visitas en conversaciones de WhatsApp con el pedido armado (mueble, medidas, color, comuna, rango) y registra cada consulta.

**Architecture:** Astro (estático) con un único endpoint de servidor en Vercel (`/api/consulta`) que reenvía la consulta a un Google Apps Script (agrega una fila en Google Sheets y manda un correo a Tania). El configurador 3D es una isla de three.js que solo se carga en `/disena-tu-mueble`. Los precios viven en `src/data/precios.json`.

**Tech Stack:** Astro 5, @astrojs/vercel, three.js, TypeScript, Vitest, Playwright (solo para el humo final), Google Apps Script.

**Spec:** `docs/superpowers/specs/2026-12-05-web-mavimuebles-design.md`

## Global Constraints

- WhatsApp: `+56933889061` → enlace `https://wa.me/56933889061?text=...`. Correo: `mavimuebleschile@gmail.com`.
- Colores: celeste `#17D4DF`, negro `#000000`, grafito `#333840`, gris `#737373`, blanco `#FFFFFF`. El celeste solo como acento.
- Nunca aparecen en el HTML ni en el JS del cliente: costos, márgenes, valor hora ni dirección del taller. `precios.json` contiene solo **precios de venta** y factores.
- Plazo publicado: "7 días desde la confirmación". Cobertura: "Todo Santiago y alrededores, incluidos Chicureo y Melipilla".
- Aviso fijo del rango: "Precio referencial. El valor final se confirma después de la medición en tu casa."
- Las imágenes IA llevan la etiqueta "Imagen referencial".
- Español de Chile con tuteo, en todos los textos visibles.
- Objetivo móvil: Lighthouse Performance ≥ 85 en `/` (perfil móvil).
- `/propuesta/*` lleva `noindex`.

## Review Focus

1. Medidas fuera de rango o vacías en el configurador (ancho 0, 500 o texto) → se ajustan al mínimo o máximo con un aviso; nunca aparece `NaN` ni un precio en $0.
2. WhatsApp bloqueado en iOS Safari si se abre después de un `await` → el enlace se abre en el mismo gesto del usuario; el registro se envía con `navigator.sendBeacon`, sin bloquear.
3. Teléfonos chilenos en formatos variados ("9 3388 9061", "+56 9 3388-9061", "933889061") → se normalizan a `+569XXXXXXXX`; los inválidos muestran un error claro.
4. Teléfono sin WebGL o de gama baja → el configurador muestra una imagen fija y el formulario y el rango siguen funcionando.
5. Color o opción que no existe en `precios.json` → se usa el factor 1 y se registra una advertencia en consola, nunca `NaN`.

---

### Task 1: Base del proyecto, marca y layout

**Files:**
- Create: `package.json`, `astro.config.mjs` (adapter `@astrojs/vercel`, `output: 'static'`), `tsconfig.json`, `vitest.config.ts`
- Create: `src/styles/tokens.css` (variables de color de Global Constraints y tipografía: Montserrat 600/700 para títulos, Inter para el texto, vía `@fontsource`)
- Create: `src/lib/contacto.ts`, `src/layouts/Base.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/BotonWhatsApp.astro` (flotante, abajo a la derecha)
- Test: `src/lib/contacto.test.ts`

**Interfaces:**
- Produces: `WHATSAPP = '56933889061'`, `CORREO = 'mavimuebleschile@gmail.com'`, `waLink(texto: string): string`
- Produces: `Base.astro` props `{ title: string; description: string; noindex?: boolean; ogImage?: string }`

- [x] **Step 1:** Test: `waLink('Hola, quiero cotizar')` === `'https://wa.me/56933889061?text=Hola%2C%20quiero%20cotizar'`; `waLink('')` === `'https://wa.me/56933889061'`.
- [x] **Step 2:** `npx vitest run src/lib/contacto.test.ts` → FAIL.
- [x] **Step 3:** Implementar `contacto.ts`, el layout, el header (logo + Cocinas · Clósets · Proyectos · Diseña tu mueble · Contacto) y el footer (WhatsApp, correo, cobertura y "Instagram @mavimuebless"; sin dirección).
- [x] **Step 4:** `npx vitest run` → PASS; `npm run build` → sin errores.
- [x] **Step 5:** Commit `feat: base Astro, marca y layout`.

### Task 2: Logo en SVG

**Files:**
- Create: `src/components/Logo.astro` (props `{ variante: 'oscuro' | 'claro' | 'icono'; class?: string }`), `public/favicon.svg`, `public/logo/` (ya contiene las originales: `logo-negro-blanco.jpg`, `logo-negro-gris.jpg`, `logo-negro-grafito.jpg`, `logo-blanco-para-fondo-oscuro.jpg`, `logo-fondo-claro-perfil-ig.jpg`)

- [x] **Step 1:** Redibujar en un `viewBox` de 1000×1000 la geometría de `public/logo/logo-negro-blanco.jpg` (y `logo-fondo-claro-perfil-ig.jpg` para la versión clara): marco superior celeste en forma de "U" invertida; casa con techo a dos aguas y "M/H" interior de trazo grueso y uniforme; texto "MAVIMUEBLES" (Montserrat 600, espaciado 0.35em) con la M celeste. Variante `oscuro` = casa y texto blancos; `claro` = casa y texto `#333840`; `icono` = sin texto.
- [x] **Step 2:** Verificar: renderizar las 3 variantes a PNG (`npx playwright screenshot` sobre una página `/_logo` temporal) y compararlas visualmente con el original. Ajustar las proporciones hasta que coincidan.
- [x] **Step 3:** Commit `feat: logo SVG y favicon`.

### Task 3: Motor de precios

**Files:**
- Create: `src/data/precios.json`, `src/lib/precios.ts`
- Test: `src/lib/precios.test.ts`

**Interfaces:**
- Produces: `type OpcionesCloset = { anchoCm: number; altoCm: number; fondoCm: number; puertas: 'batientes' | 'correderas'; cajones: number; color: string; espesor: 15 | 18 }`
- Produces: `type OpcionesCocina = { forma: 'lineal' | 'L'; muroACm: number; muroBCm: number; aereos: boolean; color: string; cubierta: string }`
- Produces: `cotizarCloset(o: OpcionesCloset): Rango`, `cotizarCocina(o: OpcionesCocina): Rango`, `type Rango = { min: number; max: number; ajustes: string[] }` (`ajustes` = avisos de medidas recortadas)
- Produces: `LIMITES = { closet: { ancho: [60, 300], alto: [200, 260], fondo: [55, 60], cajones: [0, 6] }, cocina: { muro: [120, 450] } }`

`precios.json` (precios de venta; los marcados con `"revisar": true` son provisionales hasta que Tania los confirme):
```json
{
  "closet": { "porMetroAncho": 295000, "altoBaseCm": 240, "recargoCada10cmSobreBase": 0.04,
    "correderas": 0.12, "porCajon": 35000, "espesor18": 0.08, "minimo": 180000 },
  "cocina": { "revisar": true, "bajoPorMetro": 240000, "aereoPorMetro": 140000, "esquinaL": 60000, "minimo": 450000 },
  "colores": { "blanco": 1, "gris-humo": 1.15, "grafito": 1.15, "negro": 1.15, "roble-claro": 1.18, "nogal": 1.18, "lino": 1.15, "cemento": 1.18 },
  "cubiertas": { "postformada": 1, "cuarzo-referencial": 1.35 },
  "rango": { "bajo": 0.92, "alto": 1.12, "redondeo": 10000 }
}
```

- [x] **Step 1:** Tests:
  - `cotizarCloset({anchoCm:200, altoCm:240, fondoCm:55, puertas:'batientes', cajones:0, color:'blanco', espesor:15})` → `{min: 540000, max: 660000}` (590.000 × 0,92 y × 1,12, redondeado a 10.000).
  - Con `color:'grafito'` → `min` > el de blanco.
  - Con `anchoCm: 500` → `ajustes` incluye "ancho ajustado a 300 cm" y no hay `NaN`.
  - Con `color:'desconocido'` → igual que blanco y no hay `NaN`.
  - Ningún `min` es menor que `minimo`.
  - Cocina: `{forma:'L', muroACm:300, muroBCm:200, aereos:true, color:'blanco', cubierta:'postformada'}` → `min` > el de `forma:'lineal'` con los mismos muros.
- [x] **Step 2:** `npx vitest run src/lib/precios.test.ts` → FAIL.
- [x] **Step 3:** Implementar. Clóset: `base = porMetroAncho × ancho/100`, recargo por alto sobre `altoBaseCm`, factor por correderas, factor por espesor, más cajones, todo por el factor de color. Cocina: `(bajo + aereo?) × metros totales` + `esquinaL` si es en L, por color y por cubierta. Recortar a `LIMITES` antes de calcular.
- [x] **Step 4:** Tests → PASS.
- [x] **Step 5:** Commit `feat: motor de precios con rangos`.

### Task 4: Consulta: validación, código y mensaje de WhatsApp

**Files:**
- Create: `src/lib/consulta.ts`
- Test: `src/lib/consulta.test.ts`

**Interfaces:**
- Consumes: `Rango`, `OpcionesCloset`, `OpcionesCocina` (Task 3); `waLink` (Task 1)
- Produces: `type Consulta = { codigo: string; fecha: string; origen: string; nombre: string; telefono: string; comuna: string; mueble: 'closet' | 'cocina'; opciones: OpcionesCloset | OpcionesCocina; rango: Rango }`
- Produces: `normalizarTelefono(t: string): string | null`, `codigoConsulta(fecha: Date): string` (formato `MV-AAMMDD-XXXX`), `origenDesdeUrl(url: URL): string` (lee `utm_source`, y si no hay → `'directo'`), `validarConsulta(c: unknown): { ok: true; consulta: Consulta } | { ok: false; error: string }`, `mensajeWhatsApp(c: Consulta): string`

- [x] **Step 1:** Tests:
  - `normalizarTelefono('9 3388 9061')`, `'+56 9 3388-9061'` y `'933889061'` → `'+56933889061'`; `'12345'` → `null`.
  - `codigoConsulta(new Date('2026-12-05T12:00:00-03:00'))` cumple `/^MV-261205-[A-Z0-9]{4}$/`.
  - `origenDesdeUrl(new URL('https://x.app/?utm_source=instagram'))` → `'instagram'`.
  - `validarConsulta` rechaza si faltan nombre, comuna o teléfono válido.
  - `mensajeWhatsApp` de un clóset incluye `'Clóset'`, `'200 × 240 × 55 cm'`, `'$540.000 – $660.000'`, el código y `'Comuna:'`.
- [x] **Step 2:** Tests → FAIL.
- [x] **Step 3:** Implementar (formato de moneda: `Intl.NumberFormat('es-CL')` con el prefijo `$`).
- [x] **Step 4:** Tests → PASS.
- [x] **Step 5:** Commit `feat: consulta, validación y mensaje de WhatsApp`.

### Task 5: Registro de consultas (endpoint + Apps Script)

**Files:**
- Create: `src/pages/api/consulta.ts` (`export const prerender = false`)
- Create: `integraciones/apps-script/Consultas.gs`, `integraciones/apps-script/LEEME.md` (pasos para Tania: crear la hoja "Consultas MaviMuebles", pegar el script, implementar como app web, copiar la URL)
- Test: `src/pages/api/consulta.test.ts`

**Interfaces:**
- Consumes: `validarConsulta` (Task 4)
- Produces: `POST /api/consulta` con cuerpo `Consulta` en JSON → `200 {ok:true, codigo}` o `400 {ok:false, error}`. Reenvía a `import.meta.env.CONSULTAS_WEBHOOK_URL`. Si la variable falta o el reenvío falla, responde igual `200` y deja un `console.error` (la consulta ya va por WhatsApp).
- Apps Script `doPost(e)`: agrega la fila `[fecha, codigo, origen, nombre, telefono, comuna, mueble, medidas, color, min, max, 'nueva']` y envía `MailApp.sendEmail('mavimuebleschile@gmail.com', 'Nueva consulta ' + codigo, resumen)`.

- [x] **Step 1:** Tests con `fetch` simulado: cuerpo válido → 200 y se llama al webhook una vez; cuerpo inválido → 400; webhook caído → 200.
- [x] **Step 2:** FAIL → **Step 3:** implementar → **Step 4:** PASS.
- [x] **Step 5:** Commit `feat: registro de consultas`.

### Task 6: Fotos y datos de proyectos

**Files:**
- Create: `src/assets/proyectos/<slug>/*.jpg`, `src/data/proyectos.json`, `scripts/optimizar-fotos.mjs` (sharp: lado mayor 1600 px, JPEG 80, sin EXIF ni GPS)

**Interfaces:**
- Produces: `type Proyecto = { slug: string; titulo: string; tipo: 'cocina' | 'closet' | 'otro'; comuna?: string; fotos: string[]; antes?: string; destacado: boolean }`

- [x] **Step 1:** Descargar desde Drive las carpetas "Mavimuebless" (`1HP8W9M-wSftiC9RHD4eXxMerhGY5PTcI`) y "MAVI página productos" (`1TZXUrpBp69YyHtdfJd_cZ3UxKbzC6cCq`). Revisar cada foto y elegir las nítidas y bien iluminadas que muestren el mueble terminado. Descartar las que muestren caras, patentes, direcciones o datos personales.
- [x] **Step 2:** Agrupar por proyecto, correr `node scripts/optimizar-fotos.mjs` y completar `proyectos.json` (6 destacados como mínimo: 3 cocinas y 3 clósets).
- [x] **Step 3:** Verificar: `exiftool src/assets/proyectos -gps:all` sin resultados; ningún archivo > 400 KB.
- [x] **Step 4:** Commit `feat: fotos de proyectos`.

### Task 7: Páginas de contenido y SEO local

**Files:**
- Create: `src/pages/index.astro`, `cocinas.astro`, `closets.astro`, `proyectos.astro`, `como-trabajamos.astro`, `opiniones.astro`, `contacto.astro`, `404.astro`
- Create: `src/components/Galeria.astro` (filtros cocina, clóset y otros, con lightbox), `src/components/Pasos.astro`, `src/components/Testimonios.astro`, `src/data/testimonios.json` (`{nombre, comuna, texto, foto?}`), `src/components/SchemaNegocio.astro` (JSON-LD `HomeAndConstructionBusiness` con `areaServed`, sin `address`)
- Create: `public/robots.txt`, sitemap (`@astrojs/sitemap`, excluye `/propuesta/`)

- [x] **Step 1:** Escribir los textos con la voz de la spec §4. Inicio, en este orden: hero con foto real + "Cocinas y clósets a medida en Santiago" + botones "Diseña tu mueble" y "Cotiza por WhatsApp"; proyectos destacados; 4 pasos (visita y medición → diseño 3D → fabricación → instalación en 7 días desde la confirmación); testimonios; cobertura; CTA final. Testimonios: dejar el JSON vacío con 1 ejemplo comentado hasta recibir las capturas; la sección se oculta si está vacío.
- [x] **Step 2:** Verificar: `npm run build`; `grep -ri "dirección\|taller en\|costo\|margen" dist/ --include=*.html` no muestra datos internos; cada página tiene un `<title>` y una descripción propios.
- [x] **Step 3:** Commit `feat: páginas y SEO local`.

### Task 8: Geometría del configurador

**Files:**
- Create: `src/lib/configurador/closet.ts`, `src/lib/configurador/cocina.ts`
- Test: `src/lib/configurador/geometria.test.ts`

**Interfaces:**
- Consumes: `OpcionesCloset`, `OpcionesCocina` (Task 3)
- Produces: `type Pieza = { id: string; tipo: 'casco' | 'puerta' | 'cajon' | 'repisa' | 'barra' | 'cubierta' | 'zocalo'; x: number; y: number; z: number; w: number; h: number; d: number; abre?: 'izq' | 'der' | 'corre' | 'tira' }` (cm, origen abajo a la izquierda y al frente)
- Produces: `piezasCloset(o: OpcionesCloset): Pieza[]`, `piezasCocina(o: OpcionesCocina): Pieza[]`

- [x] **Step 1:** Tests: un clóset de 200 cm → 2 cuerpos de 100; 300 → 3 de 100; 90 → 1 cuerpo; 2 puertas batientes por cuerpo de ≥ 80 y 1 si es < 80; correderas → 2 hojas que se traslapan 4 cm; los cajones se apilan desde el zócalo (10 cm) en el primer cuerpo; ninguna pieza se sale del volumen. Cocina lineal de 300 → módulos bajos de 60 (sobrante repartido en un módulo de relleno ≥ 15) y cubierta de 300 × 60 × 3; en L agrega un módulo esquinero de 90 × 90.
- [x] **Step 2:** FAIL → **Step 3:** implementar → **Step 4:** PASS.
- [x] **Step 5:** Commit `feat: geometría paramétrica del configurador`.

### Task 9: Configurador 3D y flujo de consulta

**Files:**
- Create: `src/pages/disena-tu-mueble.astro`, `src/components/configurador/Configurador.ts` (isla cargada con `client:visible`), `escena.ts` (three.js: renderer, OrbitControls, luz clara, piso, sombras suaves), `materiales.ts` (texturas de color y madera procedurales, como en el artifact de la cocina), `panel.ts` (controles), `public/img/configurador-fallback.jpg`

**Interfaces:**
- Consumes: `piezasCloset`, `piezasCocina` (Task 8); `cotizarCloset`, `cotizarCocina`, `LIMITES` (Task 3); `codigoConsulta`, `normalizarTelefono`, `validarConsulta`, `mensajeWhatsApp`, `origenDesdeUrl` (Task 4); `waLink` (Task 1); `POST /api/consulta` (Task 5)

- [x] **Step 1:** Panel: selector Clóset/Cocina; deslizadores con campo numérico para las medidas (respetando `LIMITES`); puertas, cajones y forma; muestras de color (claves de `precios.json` → colores en pantalla); botones "Abrir puertas", "Cotas" y vistas Frente, Lateral y Aérea. Al cambiar algo se reconstruyen las piezas y se actualiza el rango en vivo, con el aviso de Global Constraints.
- [x] **Step 2:** Formulario "Recibe tu cotización": nombre, comuna y teléfono. Al enviar (en el mismo gesto): validar → `navigator.sendBeacon('/api/consulta', json)` → `location.href = waLink(mensajeWhatsApp(c))`.
- [x] **Step 3:** Sin WebGL (`!canvas.getContext('webgl2') && !canvas.getContext('webgl')`) → mostrar la imagen de respaldo; el panel y el formulario siguen funcionando.
- [x] **Step 4:** Verificar con Playwright (viewport 390×844): cargar la página, poner el ancho en 500 → el campo muestra 300 y aparece el aviso; enviar el formulario con un teléfono válido → se navega a `https://wa.me/56933889061?text=` con el código MV-; repetir con WebGL desactivado (`--disable-webgl`) → se ve la imagen de respaldo y el rango.
- [x] **Step 5:** Commit `feat: configurador 3D con cotización por WhatsApp`.

### Task 10: Plantilla de propuesta por cliente

**Files:**
- Create: `src/pages/propuesta/[codigo].astro` (rutas estáticas desde `src/data/propuestas/*.json`), `src/data/propuestas/ejemplo-cocina-160x200.json`, `public/propuestas/ejemplo-cocina-160x200/` (copiar desde `referencias/propuesta-cocina-160x200/`: `cocina-glb.txt` e `img/*.jpg`)
- Create: `src/components/propuesta/VisorPropuesta.ts` (adaptación del visor del artifact: carga del GLB, cámaras, terminaciones, abrir puertas, cotas y selección de módulos), `PlanosPropuesta.astro`

- [x] **Step 1:** Partir de `referencias/propuesta-cocina-160x200/index.html` (visor original, three.js r128) y copiar sus recursos. Llevar los datos de la página (cajetín, MODS, SHOTS, medidas del recinto) al JSON de la propuesta; la página solo lee el JSON. Aplicar la marca MaviMuebles (logo, colores y botón "Confirmar por WhatsApp" con `waLink` y el código de la propuesta). Las imágenes IA mantienen la etiqueta "Imagen IA · referencial".
- [x] **Step 2:** Verificar: `/propuesta/ejemplo-cocina-160x200` carga el modelo, las vistas y las terminaciones; el HTML tiene `<meta name="robots" content="noindex">`; el sitemap no la incluye.
- [x] **Step 3:** Commit `feat: plantilla de propuesta 3D por cliente`.

### Task 11: Medición, revisión y publicación

**Files:**
- Modify: `src/layouts/Base.astro` (`@vercel/analytics`; píxel de Meta detrás de `PUBLIC_META_PIXEL_ID`, solo si existe)
- Create: `src/lib/eventos.ts` → `evento(nombre: 'clic_whatsapp' | 'configurador_usado' | 'consulta_enviada', datos?: Record<string, string>)`
- Create: `e2e/humo.spec.ts`

- [x] **Step 1:** Conectar los eventos: botón flotante y botones de WhatsApp → `clic_whatsapp`; primer cambio en el configurador → `configurador_usado`; envío → `consulta_enviada`.
- [x] **Step 2:** Humo con Playwright en el móvil (390×844): todas las páginas responden 200 y sin errores de consola; el botón de WhatsApp está visible en cada página.
- [x] **Step 3:** Lighthouse móvil sobre `/` ≥ 85 en Performance; si no llega, ajustar imágenes y fuentes.
- [ ] **Step 4:** Crear el proyecto en Vercel ligado al repo (rama de producción `main`), cargar `CONSULTAS_WEBHOOK_URL` cuando Tania implemente el Apps Script y desplegar. Verificar que la URL `*.vercel.app` responde.
- [ ] **Step 5:** Merge `diseno-web` → `main` (con el visto bueno de Tania) y commit `chore: publicación inicial`.
