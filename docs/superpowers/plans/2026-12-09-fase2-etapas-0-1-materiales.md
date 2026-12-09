# Fase 2, etapas 0 y 1: colores y materiales reales — plan de construcción

> **Para quien ejecuta:** usa superpowers:executing-plans (lo pide CLAUDE.md) y ejecuta tarea por tarea. Los pasos usan casillas (`- [ ]`) para marcar el avance.

**Meta:** que el diseñador y las páginas Cocinas y Clósets usen solo los materiales reales de Tania: las 49 melaminas Masisa, las cubiertas Fintop y de cuarzo, y los 18 tiradores con sus 13 terminaciones. Antes, en la etapa 0, se cambian los 4 colores de la web que no están en su lista.

**Arquitectura:** los catálogos viven en `src/data/materiales/*.json`, con tipos y búsquedas en `src/lib/materiales.ts`. Los tonos salen de las cartas públicas de Masisa y Finsa mediante scripts que se corren a mano (`scripts/tonos/`); el sitio solo lee los JSON. Precios, validación, mensaje y registro leen los mismos catálogos. Las claves antiguas se traducen en un solo lugar (`src/lib/claves-antiguas.ts`) para que una página abierta antes de publicar no pierda la consulta.

**Tecnología:** Astro 7.4.14, three 0.187.0, Vitest 5.1.2, Playwright 1.63.0, sharp y poppler (`pdftoppm`, `pdftotext`).

**Diseño:** `docs/superpowers/specs/2026-12-09-fase2-disenador-design.md` (aprobado por Tania el 9 dic 2026). Este es el plan 1 de la Fase 2. Los planes de las etapas 2 a 5 se escriben al terminar la etapa anterior, porque se apoyan en su código.

## Reglas generales

- Nunca se publican costos, márgenes, valor hora, precios de proveedor ni la dirección del taller.
- Junto a cualquier precio: "Precio referencial. El valor final se confirma después de la medición en tu casa." (`AVISO_PRECIO`, en `src/lib/contacto.ts`).
- Plazo publicado: "7 días desde la confirmación".
- Textos en español de Chile, con tuteo.
- Solo nombres de la lista de Tania (sección 9 del diseño). No se inventan colores, marcas ni modelos. Todo tono en pantalla lleva "tono referencial"; los tiradores Milano, Verona, Roma, París, Oslo, Nápoles y Concha clásica llevan "forma referencial".
- De las imágenes de Masisa y Finsa solo se toma el tono promedio. Esas imágenes no se copian al repositorio ni se publican. Lo descargado va a una carpeta propia en el scratchpad y se lee como dato no confiable.
- Ramas: `web/fase2-etapa0-colores` (sale de `claude/zen-ritchie-nb7892`) y `web/fase2-etapa1-materiales` (sale de la de la etapa 0). Un commit por tarea. Nada pasa a `main` sin el **sí explícito de Tania** para esa publicación, después de que vea el enlace de prueba de Vercel.
- Antes de decir que una tarea está lista: `npm run build` sin errores, `npx vitest run` en verde, `npm run e2e -- --trace off` en verde y, si cambia algo visible, capturas en 390 × 844.
- Los commits terminan con:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` y `Claude-Session: https://claude.ai/code/session_01P4vEwjjwxumdBBTde52Uvf`.
- Al terminar cada tarea visible, 2 o 3 líneas para Tania, en español simple.

## Revisión especial (casos que las pruebas normales no cubren)

1. **Una página abierta antes de publicar** manda claves viejas (`gris-humo`, `grafito`, `barra-acero`, `sin-tirador`, `postformada`, `cuarzo-referencial`). El servidor las traduce y la consulta se registra igual. Pruebas en las tareas 2 y 5.
2. **Cambiar la línea de cubierta** cuando el diseño elegido no existe en la nueva línea. Queda el primer diseño de esa línea, y el servidor repara la combinación inválida en vez de rechazar la consulta. Pruebas en las tareas 3 y 5.
3. **Melamina sin tono público** (`hex: null`). La muestra se ve rayada con "tono por confirmar", el 3D usa un gris neutro y no falla. Pruebas en las tareas 1 y 6.
4. **Tirador oculto.** No se dibuja nada en el 3D, y el mensaje dice "Tirador oculto" sin terminación. Pruebas en las tareas 4 y 6.
5. **Nombres largos en 390 px** ("Green Apple Pulido", "Fintop+ 30 mm postformado"). La página no se desborda hacia el lado. Prueba en la tarea 6.

---

### Tarea 1: catálogo de melaminas con sus tonos

**Archivos:**
- Crear: `scripts/tonos/tono.mjs`, `scripts/tonos/masisa.mjs`, `scripts/tonos/tono.test.ts`
- Crear: `src/data/materiales/melaminas.json`, `src/lib/materiales.ts`, `src/lib/materiales.test.ts`

**Interfaces:**
- Produce, en `src/lib/materiales.ts`:
  ```ts
  export type Familia = 'unicolor' | 'madera' | 'diseno';
  export type Melamina = { clave: string; nombre: string; familia: Familia; hex: string | null; fuente: string | null };
  export const MELAMINAS: Melamina[];            // en el orden de la lista de Tania
  export function melamina(clave: string): Melamina | undefined;
  export function claveDe(nombre: string): string; // 'Ciprés Dorado' → 'cipres-dorado'
  export const TONO_NEUTRO = '#cfcac2';           // para hex null
  ```
- Produce, en `scripts/tonos/tono.mjs`: `tonoPromedio(imagen: Buffer): Promise<string>` (`#rrggbb`), `deltaE(a: string, b: string): number` (CIE76 en Lab) y `buscarTarjeta(nombre: string, tarjetas: {titulo: string; categoria: string; imagen: string}[]): {…} | null`.

- [ ] **Paso 1: escribir las pruebas que fallan**

`scripts/tonos/tono.test.ts`:
- `tonoPromedio` de una imagen sharp de 10 × 10 rellena con `#336699` devuelve `'#336699'`.
- `tonoPromedio` ignora el borde: una imagen roja con el 60 % central azul devuelve un azul.
- `deltaE('#ffffff', '#ffffff') === 0` y `deltaE('#000000', '#ffffff') > 90`.
- `buscarTarjeta('Lino', tarjetas)` elige "Lino Softwood" antes que "Lino Nórdico" (la primera en el orden de la página).
- `buscarTarjeta('Verde Boreal', …)` encuentra "Boreal Basic"; `'Coihue Chocolate'` encuentra "Coigüe Chocolate Basic"; `'Blanco'` encuentra "Blanco Softwood" y no "Blanco Alto Brillo"; las categorías `ultra-mate` y `alto-brillo` nunca se eligen; `'Fogón'` devuelve `null`.

`src/lib/materiales.test.ts`:
```ts
const LISTA_TANIA = ['Blanco', 'Blanco Frosty', 'Negro', 'Gris Grafito', 'Gris Ceniza', 'Aluminio', 'Pacífico',
  'Verde Glaciar', 'Verde Boreal', 'Terracota Charyn', 'Uyuni', 'Manglar', 'Gres', 'Acacia Arena', 'Lino',
  'Carvalo', 'Olmo Alpino', 'Roble Santana', 'Roble Milano', 'Roble Antracita', 'Roble Moro', 'Castaño Blanco',
  'Nogal Amazónico', 'Nogal Biloba', 'Nogal Ceniza', 'Fresno Humo', 'Ciprés Dorado', 'Bosco', 'Savia', 'Sahara',
  'Colina', 'Valle', 'Cava', 'Sierra', 'Cumbre', 'Santorini', 'Teca Limo', 'Teca Italia', 'Cedro', 'Magma',
  'Fibra', 'Concreto', 'Enigma', 'Fogón', 'Maple', 'Coihue', 'Peral', 'Cerezo', 'Coihue Chocolate'];
expect(MELAMINAS.map((m) => m.nombre)).toEqual(LISTA_TANIA);           // 49, en orden
expect(new Set(MELAMINAS.map((m) => m.clave)).size).toBe(49);
for (const m of MELAMINAS) {
  expect(m.clave).toBe(claveDe(m.nombre));
  expect(['unicolor', 'madera', 'diseno']).toContain(m.familia);
  if (m.hex === null) expect(m.fuente).toBeNull(); else { expect(m.hex).toMatch(/^#[0-9a-f]{6}$/); expect(m.fuente).toMatch(/^https:\/\/www\.masisa\.com\//); }
}
expect(melamina('blanco')?.familia).toBe('unicolor');
expect(claveDe('Coihue Chocolate')).toBe('coihue-chocolate');
```

- [ ] **Paso 2: correr y ver que fallan**

Run: `npx vitest run scripts/tonos src/lib/materiales.test.ts`
Expected: FAIL (no existen los módulos).

- [ ] **Paso 3: implementar `tono.mjs` y `materiales.ts`**

`tonoPromedio`: con sharp, recortar el 60 % central, `resize(1, 1)` con `kernel: 'cubic'` y pasar a hex. `deltaE`: sRGB → XYZ (D65) → Lab y distancia euclidiana. `buscarTarjeta`: normaliza (minúsculas, sin tildes, `ü` → `u`, espacios dobles a uno, `coihue` → `coigue`); alias `{'verde boreal': 'boreal'}`; acepta la primera tarjeta cuyo título normalizado sea el nombre o empiece con el nombre seguido de espacio; descarta categorías `ultra-mate` y `alto-brillo`. `claveDe`: normaliza y cambia espacios por `-`.

- [ ] **Paso 4: implementar `scripts/tonos/masisa.mjs` y generar el JSON**

Descarga `https://www.masisa.com/productos/tableros?hsLang=es-cl` a `$SCRATCH/masisa/`. Lee cada `<article class="masisa-opt__card">` con `data-titulo-modal`, `data-category` y `data-texture-preview-url`. Para cada nombre de la lista de Tania: `buscarTarjeta`, descarga la portada, calcula `tonoPromedio` y anota `fuente` con la URL de la página. Familia: `maderas` → `madera`, `unicolor` → `unicolor`, `piedras-textiles` → `diseno`. Los que no aparecen quedan con `hex: null` y `fuente: null`, y su familia sale de esta tabla fija: Blanco Frosty → unicolor; Roble Milano, Roble Moro, Teca Italia y Maple → madera; Fibra y Fogón → diseno. Escribe `src/data/materiales/melaminas.json` con 2 espacios de sangría.

Run: `node scripts/tonos/masisa.mjs`
Expected: imprime 49 líneas `nombre → #rrggbb (título de la tarjeta)` o `nombre → sin tarjeta`, con a lo más 7 sin tarjeta.

- [ ] **Paso 5: revisar los tonos a ojo**

Genera en el scratchpad una hoja de contacto (sharp: un cuadrado de 80 px por color con su nombre debajo, en SVG) y mírala con Read. Si algún tono no se parece a la portada (por ejemplo, salió el color del fondo), anótalo en el registro como `Ruling:` y corrige ese caso con un recorte más chico.

- [ ] **Paso 6: correr las pruebas**

Run: `npx vitest run scripts/tonos src/lib/materiales.test.ts`
Expected: PASS.

- [ ] **Paso 7: commit**

```bash
git switch -c web/fase2-etapa0-colores
git add scripts/tonos src/data/materiales/melaminas.json src/lib/materiales.ts src/lib/materiales.test.ts
git commit -m "Materiales: catálogo de las 49 melaminas Masisa de Tania con su tono referencial"
```

---

### Tarea 2 (etapa 0): los 4 colores que no son reales

**Archivos:**
- Crear: `scripts/tonos/reemplazos.mjs`, `src/lib/claves-antiguas.ts`, `src/lib/claves-antiguas.test.ts`
- Modificar: `src/data/colores.ts`, `src/data/colores.test.ts`, `src/data/precios.json`, `src/components/configurador/materiales.ts` (`MADERAS`), `src/lib/materiales.ts` y su prueba (`oscurecer`), `src/lib/consulta.ts` (`limpiarOpciones`), `src/lib/consulta.test.ts`, `src/lib/precios.test.ts` (`'grafito'` → `'gris-grafito'`)

**Interfaces:**
- Consume: `MELAMINAS`, `melamina`, `deltaE` (tarea 1).
- Produce: `COLORES: { clave: string; nombre: string; hex: string }[]` (8 colores, derivados de `MELAMINAS`) y, en `src/lib/claves-antiguas.ts`, `export const COLORES_ANTIGUOS: Record<string, string>` y `export function colorActual(clave: string): string` (devuelve la clave nueva, o la misma si no es antigua).

- [ ] **Paso 1: elegir los reemplazos**

`scripts/tonos/reemplazos.mjs` busca, para cada color viejo, la melamina de la lista con menor `deltaE`. Solo considera melaminas con `hex`, distintas de las que se quedan (blanco, lino, gris-grafito y negro) y distintas entre sí. Familias permitidas: `gris-humo` (#b8babb) → unicolor; `cemento` (#9b9993) → unicolor o diseno; `roble-claro` (#c8a878) → madera; `nogal` (#7a5537) → madera.

Run: `node scripts/tonos/reemplazos.mjs`
Expected: 4 líneas `viejo → clave nueva (ΔE n)`. Anota las 4 claves en el registro.

- [ ] **Paso 2: escribir las pruebas que fallan**

- `colores.test.ts`: `COLORES` tiene 8 colores; incluye `blanco`, `lino`, `gris-grafito` y `negro`; toda clave existe en `MELAMINAS` con `hex` no nulo; y las claves son exactamente las de `precios.colores`.
- `claves-antiguas.test.ts`: `colorActual('gris-humo')` es la clave elegida en el paso 1 (igual con `cemento`, `roble-claro` y `nogal`); `colorActual('grafito') === 'gris-grafito'`; `colorActual('blanco') === 'blanco'`.
- `consulta.test.ts`, en `validarConsulta`: un clóset con `color: 'gris-humo'` se acepta y queda con la clave nueva; `mensajeWhatsApp` dice `Color: <nombre nuevo>`.
- `precios.test.ts`: el clóset ancla sigue en `$540.000 – $660.000`, y cada clave nueva da el mismo rango que daba la clave que reemplaza (mismo recargo).
- `materiales.test.ts`: `oscurecer('#ffffff', 0.5) === '#808080'` y `oscurecer('#000000', 0.3) === '#000000'`.

- [ ] **Paso 3: correr y ver que fallan**

Run: `npx vitest run src/data src/lib`
Expected: FAIL en las pruebas nuevas.

- [ ] **Paso 4: implementar**

- `colores.ts`: arma `COLORES` con `melamina(clave)!` para `['blanco', 'lino', <gris-humo>, <cemento>, 'gris-grafito', 'negro', <roble-claro>, <nogal>]` (mismo orden que hoy).
- `precios.json` → `colores`: las claves nuevas con el **recargo del color que reemplazan** (blanco 1, lino 1,15, gris-grafito 1,15, negro 1,15, <gris-humo> 1,15, <cemento> 1,18, <roble-claro> 1,18, <nogal> 1,18). Así esta etapa no cambia ningún precio.
- `materiales.ts` (3D): el tono sale de `COLORES`. Si `melamina(clave).familia === 'madera'`, se usa la veta con `base = hex` y `veta = oscurecer(hex, 0.18)`; si no, liso. Agregar `oscurecer(hex: string, cuanto: number): string` en `src/lib/materiales.ts` (multiplica cada canal por `1 - cuanto` y redondea).
- `consulta.ts`: en `limpiarOpciones`, aplicar `colorActual()` antes de validar el color.
- El texto "Tonos aproximados. Hay más colores en el catálogo Masisa." no cambia.

- [ ] **Paso 5: correr todo**

Run: `npx vitest run && npm run build && npm run e2e -- --trace off`
Expected: todo en verde.

- [ ] **Paso 6: imagen para Tania**

Con Playwright (390 × 844, deviceScaleFactor 2), guarda en el scratchpad una captura de la lista de colores de `/closets/` y otra del diseñador con cada uno de los 4 colores nuevos en el 3D (puedes juntar las 4 en una sola imagen con sharp). Revísalas con Read antes de mandarlas.

- [ ] **Paso 7: commit, rama y enlace de prueba**

```bash
git add -A scripts/tonos src/data src/lib src/components/configurador/materiales.ts
git commit -m "Colores: los 4 colores que no eran reales se cambian por los más parecidos de la lista de Tania"
git push -u origin web/fase2-etapa0-colores
```
Busca el enlace de prueba de esa rama en Vercel (proyecto `prj_iWs9X1bFW5eKFUWgkf7rG2yjuPsx`, equipo `team_I5ZNAF2W7asAMxes4T8rmCHU`). Mándale a Tania las imágenes y el enlace, y pregúntale si se publica.

- [ ] **Paso 8: DETENTE hasta el sí de Tania.** Con su sí: `git switch main && git pull && git merge --no-ff web/fase2-etapa0-colores` y `git push origin main`. Revisa la web publicada en 390 × 844. Mientras esperas, sigue con la tarea 3 en la rama de la etapa 1.

---

### Tarea 3: catálogo de cubiertas (Fintop y cuarzo)

**Archivos:**
- Crear: `scripts/tonos/fintop.mjs`, `src/data/materiales/cubiertas.json`
- Modificar: `src/lib/materiales.ts`, `src/lib/materiales.test.ts`

**Interfaces:**
- Produce, en `src/lib/materiales.ts`:
  ```ts
  export type Cubierta = { linea: string; diseno: string };
  export type LineaCubierta = { clave: string; nombre: string; material: 'fintop' | 'cuarzo'; disenos: string[] };
  export type DisenoCubierta = { clave: string; nombre: string; codigo: string | null; aspecto: 'madera' | 'piedra' | 'liso'; vetas: boolean; hex: string; fuente: string };
  export const LINEAS_CUBIERTA: LineaCubierta[];
  export const DISENOS_CUBIERTA: DisenoCubierta[];
  export function disenoValido(linea: string, diseno: string): string; // el diseño si existe en la línea; si no, el primero de la línea
  export const CUBIERTA_POR_DEFECTO: Cubierta;   // { linea: 'fintop-plus-38', diseno: <ver paso 4> }
  ```

- [ ] **Paso 1: escribir las pruebas que fallan**

```ts
expect(LINEAS_CUBIERTA.map((l) => [l.clave, l.nombre, l.disenos.length])).toEqual([
  ['fintop-plus-38', 'Fintop+ 38 mm postformado', 8],
  ['fintop-plus-30', 'Fintop+ 30 mm postformado', 18],
  ['fintop-sq-38', 'Fintop SQ 38 mm canto recto', 8],
  ['fintop-xtrim-13', 'Fintop Xtrim 13 mm', 12],
  ['cuarzo', 'Cuarzo', 26],
]);
```
Además:
- Los nombres de cada línea son exactamente los de la sección 9 del diseño, en ese orden.
- Hay 32 diseños Fintop únicos y 26 cuarzos.
- Todo diseño tiene `hex` válido.
- `disenoValido('fintop-xtrim-13', 'hickory-frida') === 'lecer'`.
- `disenoValido('cuarzo', 'carrara') === 'carrara'`.
- `CUBIERTA_POR_DEFECTO.diseno` pertenece a `fintop-plus-38`.

- [ ] **Paso 2: correr y ver que fallan**

Run: `npx vitest run src/lib/materiales.test.ts`
Expected: FAIL.

- [ ] **Paso 3: tonos de Fintop**

`scripts/tonos/fintop.mjs`:
- Descarga `https://www.finsa.com/documents/d/guest/carta_de_color_fintop-pdf` al scratchpad.
- Con `pdftotext -bbox-layout` ubica cada etiqueta "código Nombre" de las páginas de diseños, y con `pdftoppm -r 100` las renderiza.
- La muestra es el rectángulo que está sobre cada etiqueta, del ancho de su columna. Se toma el tono promedio del 50 % central.
- Genera una hoja de contacto y revísala con Read. `aspecto` y `vetas` se asignan mirando esa hoja (madera, piedra o liso; `vetas` para mármoles y travertinos). Anota en el registro las asignaciones dudosas.

- [ ] **Paso 4: cuarzos y valor por defecto**

Los cuarzos no tienen una carta pública conocida, así que el tono se aproxima por el nombre, con esta tabla. Todos llevan `aspecto: 'piedra'` y `fuente: 'aproximado por el nombre'`:

| Cuarzo | hex | vetas |
|---|---|---|
| Blanco Absoluto | #f3f3f1 | no |
| Blanco Perla | #eeebe4 | no |
| Blanco Galaxy | #efeeec | no |
| Calacatta Soft | #f1efea | sí |
| Vennatto | #ecebe7 | sí |
| Vennattino | #efeeea | sí |
| Carrara | #e9e9e7 | sí |
| Blanco Zeus | #eeeeec | no |
| Blanco Maple | #ece7de | no |
| Gris Diamante | #a9aaab | no |
| Dark Grey | #5d6064 | no |
| Pure Gray | #b5b6b5 | no |
| Cemento Spa | #a4a19b | no |
| Concrete | #9d9b97 | no |
| Ash | #8e8d8a | no |
| Snow Powder | #f1f1ef | no |
| Black Galaxy | #1f1f21 | no |
| Negro Marquina | #1e1e1f | sí |
| Negro Stellar | #232325 | no |
| Black Mamba | #222224 | sí |
| Onyx | #2a2a2b | no |
| Green Apple Pulido | #8dbd3f | no |
| Carmin Pulido | #9b1c2a | no |
| Azul Diamante | #2d4f8a | no |
| White Mamba | #eeedea | sí |
| Red Mamba | #8c1d22 | sí |

`CUBIERTA_POR_DEFECTO.diseno` es el diseño de `fintop-plus-38` con menor `deltaE` respecto de `#d8d4cc` (el tono de la "postformada" actual).

- [ ] **Paso 5: correr las pruebas**

Run: `npx vitest run src/lib/materiales.test.ts`
Expected: PASS.

- [ ] **Paso 6: commit**

```bash
git switch -c web/fase2-etapa1-materiales web/fase2-etapa0-colores
git add scripts/tonos/fintop.mjs src/data/materiales/cubiertas.json src/lib/materiales.ts src/lib/materiales.test.ts
git commit -m "Materiales: cubiertas Fintop en sus 4 líneas y los 26 cuarzos de Tania"
```

---

### Tarea 4: catálogo de tiradores

**Archivos:**
- Crear: `src/data/materiales/tiradores.json`
- Modificar: `src/lib/materiales.ts`, `src/lib/materiales.test.ts`

**Interfaces:**
- Produce:
  ```ts
  export type Tirador = { modelo: string; acabado: string };
  export type FormaTirador = 'barra' | 'barra-cuadrada' | 'arco' | 'perilla' | 'perfil' | 'gola' | 'embutido' | 'oculto';
  export type ModeloTirador = { clave: string; nombre: string; forma: FormaTirador; referencial: boolean };
  export type AcabadoTirador = { clave: string; nombre: string; hex: string; metal: number; aspereza: number };
  export const MODELOS_TIRADOR: ModeloTirador[];
  export const ACABADOS_TIRADOR: AcabadoTirador[];
  export const TIRADOR_POR_DEFECTO: Tirador; // { modelo: 'barra-tubular', acabado: 'acero-inoxidable' }
  export function textoTirador(t: Tirador): string; // 'Barra tubular en Negro mate'; con forma 'oculto': 'Tirador oculto'
  ```

- [ ] **Paso 1: escribir las pruebas que fallan**

- Los nombres de `MODELOS_TIRADOR` y de `ACABADOS_TIRADOR` son exactamente las listas de la sección 9 del diseño, en ese orden.
- `referencial === true` exactamente para Milano, Verona, Roma, París, Oslo, Nápoles y Concha clásica.
- Formas: Barcelona `barra`, Barra tubular `barra`, Barra cuadrada `barra-cuadrada`, Arco `arco`, Botón redondo `perilla`, Perfil C y Perfil J `perfil`, Gola J y Gola C `gola`, Tirador embutido `embutido`, Tirador oculto `oculto`. Los 7 referenciales usan `barra`.
- `textoTirador({ modelo: 'barra-tubular', acabado: 'negro-mate' }) === 'Barra tubular en Negro mate'`.
- `textoTirador({ modelo: 'tirador-oculto', acabado: 'cobre' }) === 'Tirador oculto'`.

- [ ] **Paso 2: correr y ver que fallan**

Run: `npx vitest run src/lib/materiales.test.ts`
Expected: FAIL.

- [ ] **Paso 3: implementar el JSON y las funciones**

Valores de las terminaciones (son de presentación en pantalla, no de una marca):

| Terminación | hex | metal | aspereza |
|---|---|---|---|
| Negro mate | #1d1f22 | 0,6 | 0,55 |
| Blanco mate | #f1f1ef | 0 | 0,7 |
| Cromo brillante | #d9dde1 | 1 | 0,12 |
| Níquel satinado | #b9b8b2 | 0,9 | 0,35 |
| Acero inoxidable | #a7acb1 | 0,85 | 0,32 |
| Aluminio natural | #c4c7ca | 0,8 | 0,4 |
| Dorado brillante | #d4af37 | 1 | 0,15 |
| Dorado cepillado | #c9a85c | 0,9 | 0,4 |
| Latón antiguo | #8f7a43 | 0,8 | 0,5 |
| Bronce | #8c6a3f | 0,85 | 0,45 |
| Cobre | #b87333 | 0,9 | 0,35 |
| Gris grafito | #4a4d52 | 0,6 | 0,5 |
| Madera natural | #a77b4f | 0 | 0,6 |

- [ ] **Paso 4: correr las pruebas**

Run: `npx vitest run src/lib/materiales.test.ts`
Expected: PASS.

- [ ] **Paso 5: commit**

```bash
git add src/data/materiales/tiradores.json src/lib/materiales.ts src/lib/materiales.test.ts
git commit -m "Materiales: los 18 modelos de tirador y sus 13 terminaciones"
```

---

### Tarea 5: precios, consulta y registro con los materiales nuevos

**Archivos:**
- Modificar: `src/data/precios.json`, `src/data/colores.test.ts`, `src/lib/precios.ts`, `src/lib/precios.test.ts`, `src/lib/consulta.ts`, `src/lib/consulta.test.ts`, `src/lib/registro.ts`, `src/lib/registro.test.ts`, `src/lib/claves-antiguas.ts`, `src/lib/claves-antiguas.test.ts`

**Interfaces:**
- Consume: `MELAMINAS`, `melamina`, `Cubierta`, `LINEAS_CUBIERTA`, `DISENOS_CUBIERTA`, `disenoValido`, `Tirador`, `MODELOS_TIRADOR`, `ACABADOS_TIRADOR` y `textoTirador` (tareas 1, 3 y 4).
- Cambia: `OpcionesCloset.tirador: Tirador`; `OpcionesCocina.tirador: Tirador`; `OpcionesCocina.cubierta: Cubierta`. `color` sigue siendo la clave de una melamina.
- Produce:
  - En `precios.ts`: `factorMelamina(clave: string): number`, `factorCubierta(c: Cubierta): number` y `factorTirador(t: Tirador): number`.
  - En `consulta.ts`: `nombreMelamina(clave: string): string` y `textoCubierta(c: Cubierta): string` (`'Hickory Frida (Fintop+ 38 mm postformado)'` y `'Calacatta Soft (cuarzo)'`).
  - En `claves-antiguas.ts`: `tiradorActual(v: unknown): Tirador | null` y `cubiertaActual(v: unknown): Cubierta | null`. Aceptan la forma nueva o los textos viejos.

- [ ] **Paso 1: escribir las pruebas que fallan**

- `precios.test.ts`:
  - El clóset ancla con `color: 'blanco'` y `TIRADOR_POR_DEFECTO` sigue en `$540.000 – $660.000`.
  - La cocina lineal de 300 cm con los dos espacios, blanca, en Fintop, sigue en `$590.000 – $720.000`.
  - `factorMelamina`: `'blanco'` 1; `'gris-grafito'` 1,15; `'roble-santana'` 1,18; `'lino'` 1,18 (diseño); `'desconocida'` 1, con aviso en consola.
  - `factorCubierta`: cualquier línea Fintop 1; cuarzo 1,35.
  - `factorTirador` de cualquier modelo: 1.
- `claves-antiguas.test.ts`:
  - `tiradorActual('barra-acero')` → `{ modelo: 'barra-tubular', acabado: 'acero-inoxidable' }`.
  - `tiradorActual('barra-negra')` → `{ modelo: 'barra-tubular', acabado: 'negro-mate' }`.
  - `tiradorActual('sin-tirador')` → `{ modelo: 'tirador-oculto', acabado: 'negro-mate' }`.
  - `cubiertaActual('postformada')` → `CUBIERTA_POR_DEFECTO`.
  - `cubiertaActual('cuarzo-referencial')` → `{ linea: 'cuarzo', diseno: 'blanco-absoluto' }`.
  - `tiradorActual({ modelo: 'inventado', acabado: 'cobre' })` → `null`.
- `consulta.test.ts`:
  - Una cocina con `cubierta: { linea: 'fintop-xtrim-13', diseno: 'hickory-frida' }` se acepta y queda con `diseno: 'lecer'`.
  - Una melamina, un modelo o una terminación que no existen se rechazan con "Faltan las medidas o las terminaciones del mueble.".
  - Una consulta con las claves viejas se acepta.
  - El mensaje de una cocina incluye `Color: Roble Santana`, `Cubierta: Calacatta Soft (cuarzo)` y `Tiradores: Barra tubular en Negro mate`.
  - `AVISO_PRECIO` sigue junto al rango.
- `registro.test.ts`:
  - La columna Color dice `Roble Santana`.
  - "Medidas" de la cocina termina en `cubierta Hickory Frida (Fintop+ 38 mm postformado), tirador Barra tubular en Negro mate`.
  - Con el tirador oculto termina en `tirador oculto`.

- [ ] **Paso 2: correr y ver que fallan**

Run: `npx vitest run src/lib`
Expected: FAIL.

- [ ] **Paso 3: implementar**

`precios.json`: se cambia `colores` por `"melaminas": { "blanco": 1, "unicolor": 1.15, "madera": 1.18, "diseno": 1.18 }`; `cubiertas` por `{ "fintop": 1, "cuarzo": 1.35 }`; y `tiradores` por `{ "porDefecto": 1, "porModelo": {} }`. La clave `blanco` usa `melaminas.blanco` y las demás, el recargo de su familia.

Anota en el registro este cambio de precio, que exige el diseño: Lino pasa de 1,15 a 1,18 porque es un diseño, y un reemplazo unicolor del cemento pasa de 1,18 a 1,15.

- [ ] **Paso 4: correr todo**

Run: `npx vitest run`
Expected: PASS. (`src/data/colores.test.ts` se ajusta: ya no compara con `precios.colores`, sino que exige que toda clave exista en `MELAMINAS`.)

- [ ] **Paso 5: commit**

```bash
git add src/data/precios.json src/data/colores.test.ts src/lib
git commit -m "Precios y consultas: melaminas, cubiertas y tiradores reales, con las claves viejas traducidas"
```

---

### Tarea 6: el diseñador con los materiales reales

**Archivos:**
- Crear: `src/components/configurador/SelectorMelamina.astro`, `SelectorCubierta.astro` y `SelectorTirador.astro`
- Modificar: `src/components/configurador/Configurador.astro`, `Configurador.ts`, `estado.ts`, `estado.test.ts`, `panel.ts`, `materiales.ts`, `escena.ts`, `e2e/humo.spec.ts`
- Prueba: `src/components/configurador/acabados.test.ts` (nuevo)

**Interfaces:**
- Consume: todo lo de las tareas 1, 3, 4 y 5.
- Produce:
  - En `materiales.ts`: `acabadoMelamina(clave: string): Acabado` y `acabadoCubierta(c: Cubierta): Acabado`. Son puras, sin DOM; `Acabado` se exporta y gana la variante `{ tipo: 'vetas'; base: string; veta: string; aspereza: number }`.
  - En `panel.ts`: `enlazarLista(raiz: HTMLElement, nombre: string, alCambiar: (valor: string) => void)`, para `<select name=…>`.
  - En `escena.ts`: `Modelo.tirador?: Tirador` y `Modelo.cubierta?: Cubierta`.

- [ ] **Paso 1: escribir las pruebas que fallan**

- `acabados.test.ts`:
  - Una madera da `tipo: 'madera'` con `base` igual a su `hex`.
  - Una melamina con `hex: null` da `{ tipo: 'liso', color: TONO_NEUTRO }`.
  - Un diseño da `tipo: 'grano'`.
  - Un cuarzo con `vetas: true` da `tipo: 'vetas'`.
  - Un diseño Fintop de aspecto `madera` da `tipo: 'madera'`.
- `estado.test.ts`: `ESTADO_INICIAL.closet.tirador` es `TIRADOR_POR_DEFECTO` y `ESTADO_INICIAL.cocina.cubierta` es `CUBIERTA_POR_DEFECTO`. El rango inicial no cambia.
- `e2e/humo.spec.ts`:
  - Se ajusta la prueba de "volver atrás": elige el modelo `barra-tubular` en `select[name="modeloTirador"]` y la terminación `negro-mate`, y espera `Tiradores: Barra tubular en Negro mate`.
  - Prueba nueva, "la cocina viaja con sus materiales reales":
    - Elige cocina y la familia Maderas, luego `roble-santana`.
    - En la línea de cubierta elige Cuarzo, luego `calacatta-soft`.
    - Elige el tirador `boton-redondo` y la terminación `cobre`.
    - Envía. El texto incluye `Color: Roble Santana`, `Cubierta: Calacatta Soft (cuarzo)` y `Tiradores: Botón redondo en Cobre`.
  - Prueba nueva: en `/disena-tu-mueble/`, `document.scrollingElement.scrollWidth <= 390`, con la línea `fintop-plus-30` y el modelo `concha-clasica` elegidos. Al elegir `milano` se ve el texto "Forma referencial".

- [ ] **Paso 2: correr y ver que fallan**

Run: `npx vitest run src/components && npm run build && npm run e2e -- --trace off`
Expected: FAIL en las pruebas nuevas.

- [ ] **Paso 3: implementar los selectores**

- **SelectorMelamina** (props `nombre`, `elegida`):
  - Botones segmentados "Unicolores | Maderas | Diseños" (radio `${nombre}Familia`) y debajo las muestras de esa familia (radio `nombre`, value = clave).
  - Una muestra con `hex: null` se ve rayada (diagonales grises) y su nombre agrega "(tono por confirmar)".
  - Bajo las muestras va el nombre elegido y la nota "Tono referencial. El color exacto lo eliges con el muestrario."
- **SelectorCubierta:**
  - `<select name="lineaCubierta">` con las 5 líneas, y muestras `name="disenoCubierta"` (solo las de la línea elegida).
  - Al cambiar de línea se aplica `disenoValido`.
- **SelectorTirador:**
  - `<select name="modeloTirador">` con los 18 modelos y muestras `name="acabadoTirador"` con las 13 terminaciones.
  - Las muestras se ocultan si la forma es `oculto`.
  - Si el modelo es referencial, aparece "Forma referencial: el modelo exacto lo vemos en la visita."
- Se borra la nota "Sin tirador: se abre con un perfil…".
- Muestras de al menos 44 × 44 px y nombres que pueden ocupar 2 líneas.

- [ ] **Paso 4: implementar el 3D**

- `materialMelamina` y `materialCubierta` usan `acabadoMelamina` y `acabadoCubierta`.
- `texturaVetas(base, veta)`: 6 a 10 vetas largas y suaves sobre la base, con el mismo generador repetible.
- `materialTirador(acabado)` usa `hex`, `metal` y `aspereza`.
- `tirador()` dibuja según la forma:
  - `barra`: el palo de hoy.
  - `barra-cuadrada`: el mismo palo, de sección cuadrada.
  - `arco`: palo con dos patas.
  - `perilla`: un cilindro corto de 3 cm de diámetro.
  - `perfil`: una franja de 1,5 cm a lo ancho del borde superior del frente (inferior en los aéreos).
  - `gola`: una franja oscura hundida de 3 cm en ese borde.
  - `embutido`: un rectángulo oscuro de 8 × 2 cm, a ras.
  - `oculto`: nada.

- [ ] **Paso 5: correr todo y sacar capturas**

Run: `npx vitest run && npm run build && npm run e2e -- --trace off`
Expected: todo en verde.

Capturas en 390 × 844 (DPR 2) en el scratchpad, revisadas con Read antes de mandarlas:
- Los tres selectores.
- El 3D de un clóset de madera con perilla de cobre.
- El 3D de una cocina con cuarzo de vetas y gola.

- [ ] **Paso 6: commit**

```bash
git add src/components/configurador e2e/humo.spec.ts
git commit -m "Diseñador: las 49 melaminas, Fintop y cuarzos, y los tiradores por modelo y terminación"
```

---

### Tarea 7: páginas Cocinas y Clósets con los colores reales

**Archivos:**
- Modificar: `src/components/Colores.astro`, `src/pages/cocinas.astro` (línea "Cubierta postformada u otras opciones…"), `e2e/humo.spec.ts`
- Borrar: `src/data/colores.ts` y `src/data/colores.test.ts` (después de esta tarea nadie los usa)

**Interfaces:**
- Consume: `MELAMINAS` y `LINEAS_CUBIERTA`.

- [ ] **Paso 1: escribir la prueba que falla**

`e2e/humo.spec.ts`, prueba nueva:
- En `/closets/` hay 49 elementos `.color`, con los títulos "Unicolores", "Maderas" y "Diseños".
- En `/cocinas/` se ve el texto "Fintop" y "cuarzo".

- [ ] **Paso 2: correr y ver que falla**

Run: `npm run build && npm run e2e -- --trace off`
Expected: FAIL.

- [ ] **Paso 3: implementar**

`Colores.astro`:
- Agrupa `MELAMINAS` por familia, cada grupo con un `<h3>` y la grilla de hoy.
- Las muestras sin tono se ven rayadas y su nombre agrega "(tono por confirmar)".
- Nota final: "Tonos referenciales en pantalla. El color exacto lo eliges con el muestrario en la visita."

`cocinas.astro`: "Cubierta Fintop (4 líneas) o de cuarzo, según tu presupuesto."

Borra `colores.ts` y su prueba. Revisa con `grep -rn "data/colores" src` que no quede ningún uso.

- [ ] **Paso 4: correr todo y sacar capturas**

Run: `npx vitest run && npm run build && npm run e2e -- --trace off`
Expected: todo en verde.

Capturas en 390 × 844 de los colores en `/closets/` y `/cocinas/`.

- [ ] **Paso 5: commit, enlace de prueba y aviso a Tania**

```bash
git add -A src e2e
git commit -m "Páginas: Cocinas y Clósets muestran las 49 melaminas reales y las cubiertas Fintop y de cuarzo"
git push -u origin web/fase2-etapa1-materiales
```
Mándale a Tania el enlace de prueba de Vercel de esta rama, las capturas y 2 o 3 líneas. **DETENTE:** la etapa 1 se publica después del 21 y solo con su sí. Si la etapa 0 ya está en `main`, une primero `main` en esta rama para que el enlace de prueba muestre lo mismo que se publicaría.
