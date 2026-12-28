# Fase 2: diseñador de muebles y renders realistas — documento de diseño

Fecha: 9 dic 2026 · Dueña: Tania Herrera · Amplía la sección 6 ("Configurador 3D") de `2026-12-05-web-mavimuebles-design.md` · Estado: **aprobado por Tania el 9 dic 2026**

Todo lo del diseño original sigue vigente. Este documento solo agrega y cambia lo que dice aquí.

## 1. Para qué (el porqué)

Tania: **"que me pidan cotización con el mueble ya armado"**.

Hoy el cliente elige clóset o cocina, mueve unas medidas y manda un WhatsApp. Tania igual tiene que preguntar qué quiere poner dentro, dónde va, qué colores y si cabe. La Fase 2 hace que la consulta llegue con el mueble definido: **tipo de mueble, medidas de la pieza, cómo va armado (módulo por módulo) y materiales**. Así Tania cotiza sin volver a preguntar todo.

La frase de Tania guía la experiencia: **"Tú lo diseñas y nosotros lo hacemos realidad"**. Crear el mueble es la experiencia principal de la página, no un extra. Para que "lo hacemos realidad" sea verdad, la web solo deja armar lo que el taller puede fabricar.

## 2. Metas, no metas y anti-metas

**Metas**
- **10 muebles** en "Diseña tu mueble", ordenados por ambiente (sección 5).
- **Medida de la pieza:** ancho del muro, alto y largo de la pieza; puertas y ventanas opcionales. La web avisa si el mueble no cabe.
- **Modelos listos (plantillas)** para cada mueble, y **armado a mano** con módulos: agregar, quitar, mover y cambiar el ancho de cada uno. Todo con el dedo en un celular de 390 × 844, con botones grandes y sin arrastres finos.
- **Terminaciones por zona:** cuerpo, frentes, cubierta y tiradores.
- **Materiales reales** de la lista de Tania: 49 melaminas Masisa, cubiertas Fintop y 26 cuarzos, 18 modelos de tirador en 13 terminaciones.
- **Más realismo en la página:** mejor luz, sombras suaves, vetas de madera y un modo liviano automático para celulares débiles.
- **Imágenes de Blender:** fotos de catálogo de cada modelo, recursos 3D para la página y 2 o 3 imágenes de propuesta para cada cliente.
- **Lo que llega a Tania** (WhatsApp, planilla y correo) trae el mueble completo y un enlace para abrir el diseño tal como lo armó el cliente.

**No metas (en esta fase)**
- Vender, cobrar o agendar en la web. La web solo manda pedidos de cotización; Tania decide cuándo confirma cada trabajo.
- Mostrar precio de los 8 muebles nuevos mientras Tania no lo entregue.
- Un aviso de "agenda llena": queda para después.
- Cocina en U, cómoda o cajonera suelta, veladores, biblioteca, aparador, vanitorio y mueble de lavadero. Tania no los ofrece en el diseñador.
- Puertas de vidrio, luz LED y panel varillado (aparecen en trabajos de la galería, pero no están en la lista de materiales). Se agregan si Tania lo pide.
- Correr Blender en el navegador o en Vercel.
- Un planificador de otra empresa (opción 2, descartada en la sección 4).

**Anti-metas (si pasa esto, la Fase 2 fracasó aunque funcione)**
- Que el cliente arme algo que el taller no fabrica: cuerpos de más de 1 metro, medidas fuera de rango o un mueble que no se ofrece.
- Inventar colores, marcas, modelos o precios.
- Un render presentado como trabajo real.
- Mostrar costos, márgenes, valor hora, precios de proveedor o la dirección del taller.
- Que la web publicada se rompa o se ponga lenta en el celular.
- Que se pierda una consulta: un aviso de "no cabe" nunca impide mandar el pedido.

## 3. Restricciones

- **La web ya está publicada** (desde el 6 dic). El lunes 21 de diciembre solo se pone el enlace en la bio de Instagram. La Fase 2 se trabaja en ramas propias (`web/fase2-<etapa>`) y nada pasa a `main` sin estar terminado, probado y con el **sí de Tania para cada publicación**. Antes de cada publicación, Tania recibe el enlace de prueba de Vercel para revisarlo en su celular.
- **Base existente:** Astro, three.js y `precios.json`. Se amplía el configurador actual (`src/lib/configurador/*.ts`, `src/components/configurador/*`), no se reemplaza.
- **Celular primero:** todo se diseña y se prueba en 390 × 844.
- **Planilla de consultas:** el Apps Script de Tania (`integraciones/apps-script/Consultas.gs`) exige exactamente 12 columnas. La Fase 2 usa las mismas 12 columnas, para que Tania no tenga que tocar su Apps Script.
- **Blender:** corre sin pantalla con `pip install bpy` (Blender 5.3, Python 3.13) en un entorno virtual, con Cycles en CPU. Exporta GLB sin Draco: si hace falta, se comprime después con gltf-transform. Referencia: una cocina de 1600 × 1000 con 96 muestras tarda unos 3 minutos en 4 núcleos.
- **Capacidad:** 4 cocinas al mes y unos 2 clósets por semana. La web no la cambia: no agenda ni promete fechas. El plazo publicado sigue siendo "7 días desde la confirmación" para todos los muebles.
- **Imágenes:** todo render o imagen generada lleva "Imagen referencial". Las texturas y fondos de luz son propios (hechos en Blender) o de licencia libre (CC0).

## 4. Enfoques considerados

| Enfoque | Qué ofrece | Qué cuesta | Decisión |
|---|---|---|---|
| **1. Ampliar el diseñador actual, por módulos** | Cada mueble se arma con módulos. El cliente edita en una vista de frente con botones grandes y mira el resultado en 3D. Blender usa las mismas medidas. Sin mensualidad, rápido en el celular y el pedido llega exacto. | Varias semanas de trabajo, por etapas. | **Elegido por Tania** |
| 2. Planificador 3D de otra empresa | Muchas funciones desde el primer día. | Mensualidad, marca y estilo ajenos, ofrece muebles que el taller no hace, pesado en el celular y el pedido no llega en el formato de Tania. | Descartado |
| 3. Solo modelos listos, sin armado a mano | Más rápido de hacer. | El cliente no diseña de verdad, y eso va contra la frase de Tania. | Se usa como primer paso del 1, no como reemplazo |

Tania pidió "ir trabajando en la opción 2" y después "avanzar con lo que estábamos trabajando". Se interpreta como: **los modelos listos y el armado a mano se construyen juntos, sobre la misma base**. Los modelos listos salen primero porque son el punto de partida del armado.

## 5. Los 10 muebles del diseñador

| Ambiente | Mueble | Cómo se arma | Precio en la web |
|---|---|---|---|
| Cocina | Cocina lineal | Muro A: fila baja y fila de aéreos | Rango (provisorio, como hoy) |
| Cocina | Cocina en L | Muros A y B con esquinero de 90 cm | Rango (provisorio, como hoy) |
| Cocina | Cocina con isla | Cocina lineal + isla suelta | "Te enviamos el precio por WhatsApp con tu diseño" |
| Cocina | Torre o despensa | Una fila de torres altas | Ídem |
| Dormitorio | Clóset con puertas | Cuerpos con interior a elección y puertas batientes o correderas | Rango (como hoy) |
| Dormitorio | Walk-in abierto | Cuerpos sin puertas, en un muro o en L | "Te enviamos el precio…" |
| Dormitorio | Escritorio | Cubierta sobre apoyos (lateral o cajonera) y repisas o aéreos opcionales | Ídem |
| Living | Mueble de TV o rack | Fila baja, panel de muro y repisas o aéreos opcionales | Ídem |
| Living | Repisas | Columnas de repisas de muro | Ídem |
| Entrada | Recibidor | Fila baja, panel de muro y repisa opcionales | Ídem |

Los muebles que no están en la lista se siguen mostrando en Proyectos (fotos reales). Bajo la lista de muebles va un enlace: "¿Buscas otro mueble? Escríbenos por WhatsApp" (abre WhatsApp con "Hola, quiero cotizar un mueble a medida que no está en el diseñador.").

## 6. El recorrido del cliente

La página se titula **"Tú lo diseñas y nosotros lo hacemos realidad"**, y el botón del inicio que lleva al diseñador también lo dice. El recorrido tiene 6 pasos. Se puede volver a cualquier paso sin perder lo hecho.

1. **Elige tu mueble.** Los 10 muebles, agrupados por ambiente, cada uno con su imagen de catálogo (render de Blender con la etiqueta "Imagen referencial"). Mientras no existan los renders, se usa un dibujo simple del mueble.
2. **Tu pieza.** Ancho del muro (y del segundo muro en L), alto y largo de la pieza. Puertas y ventanas: opcional, hasta 3, con botones "Agregar puerta" y "Agregar ventana". Vienen con medidas típicas ya puestas, así que el cliente puede seguir sin cambiar nada.
3. **Elige un modelo.** 2 o 3 modelos listos por mueble, que se ajustan solos al muro.
4. **Arma tu mueble.** Vista de frente: cada módulo es un rectángulo que se toca para editarlo. El 3D está a un toque ("Frente | 3D").
5. **Terminaciones.** Cuerpo, frentes, cubierta (solo cocinas e isla) y tiradores (modelo y terminación).
6. **Recibe tu cotización.** El resumen del mueble, el rango o el texto "Te enviamos el precio por WhatsApp con tu diseño", y el formulario de hoy (nombre, comuna y teléfono). Registra la consulta y abre WhatsApp.

Paso 4 en un celular de 390 de ancho:

```
┌────────────────────────────────────┐
│ Mueble de TV            [Frente|3D]│
│  ┌──────┬────────────┬──────┐      │
│  │ ▤▤▤  │            │ ▯ ▯  │      │
│  │  1   │     2      │  3   │      │
│  └──────┴────────────┴──────┘      │
│  ◄────────── 180 cm ──────────►    │
│  Quedan 140 cm libres en el muro   │
├────────────────────────────────────┤
│ Módulo 2 · Abierto                 │
│ Ancho      [ − ]   60 cm   [ + ]   │
│ [◀ Mover]  [Mover ▶]  [Cambiar]    │
│ [Quitar]        [Ajustar al muro]  │
│ [ + Agregar módulo ]               │
├────────────────────────────────────┤
│ Paso 4 de 6     [Atrás] [Siguiente]│
└────────────────────────────────────┘
```

- **Ancho:** botones de −5 y +5 cm; al tocar el número se puede escribir la medida exacta (se redondea a medio centímetro, como hoy).
- **Mover:** cambia el módulo de lugar con su vecino. La posición es el orden de izquierda a derecha. Para dejar un hueco (bajo una ventana o junto a la TV) se agrega un **espacio libre**.
- **Agregar módulo:** abre una lista con dibujo y nombre de los módulos que admite ese mueble.
- **Ajustar al muro:** reparte el espacio que sobra entre los módulos (sin pasar sus límites) o completa con un espacio libre.
- Botones de al menos 48 × 48 px. Ningún paso exige arrastrar. En el 3D se puede girar con el dedo, pero no es necesario para diseñar.
- La vista de frente es un dibujo plano (no 3D), así que también funciona en celulares sin WebGL.

## 7. Módulos y reglas de fabricación

| Módulo | Qué es | Dónde se usa |
|---|---|---|
| Base | Mueble bajo con puertas | Cocinas, isla, TV, recibidor |
| Cajonera | Mueble con cajones (2 a 4) | Cocinas, isla, escritorio, TV, recibidor; en clóset y walk-in, cajones abajo dentro del cuerpo y barra arriba si cabe, como hoy |
| Base para lavaplatos | Base con el lavaplatos encima | Cocinas e isla |
| Base con encimera | Base con la encimera (placa) encima | Cocinas e isla |
| Aéreo | Mueble colgado con puertas | Cocinas, escritorio, TV |
| Aéreo abierto | Mueble colgado sin puertas | Cocinas, escritorio, TV |
| Espacio para campana | Hueco entre aéreos, con la campana dibujada | Cocinas |
| Torre | Mueble alto: con repisas, con espacio para horno y microondas, o para el refrigerador con altillo | Cocinas, torre o despensa |
| Colgador | Cuerpo con una o dos barras para colgar | Clóset, walk-in |
| Repisas | Cuerpo con repisas, o columna de repisas de muro | Clóset, walk-in, repisas |
| Abierto | Nicho sin puertas | TV, recibidor |
| Lateral | Panel que sostiene la cubierta del escritorio | Escritorio |
| Espacio para refrigerador / para cocina | Hueco con el equipo dibujado de referencia | Cocinas |
| Espacio libre | Hueco sin mueble | Todos |
| Panel de muro | Panel liso de melamina detrás del mueble | TV, recibidor (opcional) |

**La regla que manda:** lo que el taller no puede fabricar **no se puede armar** (los botones no dejan pasar los límites); lo que no cabe en la pieza **se avisa**, pero se puede mandar igual.

- Cada cuerpo o módulo mide **hasta 100 cm** de ancho (sobre eso la melamina se pandea y las puertas pesan mucho, como en el clóset de hoy). Los espacios libres y los huecos de equipos no son muebles y tienen sus propios límites.
- En el escritorio, la cubierta no puede quedar más de 100 cm sin apoyo.
- Puertas: 1 por módulo bajo 80 cm de ancho y 2 desde 80 cm, como hoy.
- Hasta 15 módulos por fila.
- Las medidas de cada mueble y módulo están en el Anexo B. Son medidas estándar propuestas: Víctor las puede corregir y se cambian en un archivo de datos, sin tocar el diseño.

## 8. Medida de la pieza y avisos

**Lo que se pide:** ancho del muro A, alto de la pieza, largo de la pieza (es el muro B en los muebles en L y sirve para revisar el pasillo de la isla). Puertas: distancia desde la esquina izquierda, ancho (80) y alto (200). Ventanas: distancia desde la esquina izquierda, ancho (100), alto (100) y altura desde el piso (100). Las puertas y ventanas se dibujan en la vista de frente y en el 3D.

**Avisos** (aparecen bajo el dibujo, en un recuadro visible, y van en el mensaje de WhatsApp):
- "Tu mueble mide 340 cm y el muro 320 cm: no cabe. Achica o quita un módulo." + botón "Ajustar al muro".
- "Tu mueble mide 250 cm de alto y la pieza 240 cm: no cabe."
- "El módulo 3 tapa la puerta. Muévelo o deja un espacio libre ahí."
- "El aéreo 2 tapa la ventana."
- "Entre la cocina y la isla quedan 70 cm. Lo cómodo es dejar al menos 90 cm para pasar."

**Información (no es aviso):** "Quedan 40 cm libres en el muro."

## 9. Materiales

Cada color muestra la etiqueta **"tono referencial"**: el tono en pantalla sale de las cartas de color públicas de Masisa y Finsa, y el color exacto se elige con el muestrario.

**Melaminas Masisa (49), para cuerpo y frentes por separado:** Blanco, Blanco Frosty, Negro, Gris Grafito, Gris Ceniza, Aluminio, Pacífico, Verde Glaciar, Verde Boreal, Terracota Charyn, Uyuni, Manglar, Gres, Acacia Arena, Lino, Carvalo, Olmo Alpino, Roble Santana, Roble Milano, Roble Antracita, Roble Moro, Castaño Blanco, Nogal Amazónico, Nogal Biloba, Nogal Ceniza, Fresno Humo, Ciprés Dorado, Bosco, Savia, Sahara, Colina, Valle, Cava, Sierra, Cumbre, Santorini, Teca Limo, Teca Italia, Cedro, Magma, Fibra, Concreto, Enigma, Fogón, Maple, Coihue, Peral, Cerezo y Coihue Chocolate. Se agrupan en unicolores, maderas y diseños, según el catálogo de Masisa. Por defecto: cuerpo Blanco.

**Cubiertas (solo cocinas e isla):**
- **Fintop (Finsa)**, según su carta de color (https://www.finsa.com/documents/d/guest/carta_de_color_fintop-pdf). Primero se elige la línea y después el diseño; la lista de diseños se filtra según la línea.
  - Fintop+ 38 mm postformado (por defecto): Hickory Frida, Haya Colmar, Roble Amazona, Nogal Valentina, Mármol Blanco, Creta Marfil, Cemento y Mármol Hades.
  - Fintop+ 30 mm postformado: Blanco Super, Merino, Haya Colmar, Serenade Alba, Roble Aurora, Roble Hércules, Roble Hera, Noce Panarea, Wild Wood, Mármol Blanco, Creamy Travertino, Luna Nueva, Cemento, Creta Basalto, Mármol Hades, Granito Gala, Granito Labrador y Negro Trento.
  - Fintop SQ 38 mm, canto recto: Merino, Hickory Varo, Navia Natural, Navia Brown, Mármol Kerala, Pietra Alba, Gravity Hueso y Gravity Niebla.
  - Fintop Xtrim 13 mm: Lecer, Serenade Alba, Roble Amazona, Noce Panarea, Mármol Blanco, Mármol Kerala, Creamy Travertino, Mármol Hades, Creta Marfil, Pietra Alba, Atacama Cemento y Atacama Terra.
- **Cuarzo (26):** Blanco Absoluto, Blanco Perla, Blanco Galaxy, Calacatta Soft, Vennatto, Vennattino, Carrara, Blanco Zeus, Blanco Maple, Gris Diamante, Dark Grey, Pure Gray, Cemento Spa, Concrete, Ash, Snow Powder, Black Galaxy, Negro Marquina, Negro Stellar, Black Mamba, Onyx, Green Apple Pulido, Carmin Pulido, Azul Diamante, White Mamba y Red Mamba.

**Tiradores:** primero el modelo y después la terminación.
- **Modelos (18):** Milano, Barcelona, Verona, Roma, París, Oslo, Nápoles, Arco, Concha clásica, Botón redondo, Barra tubular, Barra cuadrada, Perfil C, Perfil J, Gola J, Gola C, Tirador embutido y Tirador oculto.
- **Terminaciones (13):** Negro mate, Blanco mate, Cromo brillante, Níquel satinado, Acero inoxidable, Aluminio natural, Dorado brillante, Dorado cepillado, Latón antiguo, Bronce, Cobre, Gris grafito y Madera natural.
- **Forma en el 3D:** Barcelona, Arco, Barra tubular, Perfil C, Perfil J y Botón redondo salen en el catálogo de herrajes Masisa (Placacentro, 2019) y se dibujan con su forma. Barra cuadrada, Gola J, Gola C, Tirador embutido y Tirador oculto tienen una forma conocida y se dibujan así. Milano, Verona, Roma, París, Oslo, Nápoles y Concha clásica se dibujan con una forma genérica y la etiqueta **"forma referencial"**. El mensaje de WhatsApp siempre lleva el nombre del modelo y su terminación.
- La opción actual "sin tirador" se reemplaza por Gola y Tirador oculto, que sí están en la lista.

Las páginas Cocinas y Clósets muestran los colores reales (hoy muestran 8 referenciales, 4 de ellos fuera de la lista de Tania).

## 10. Precios

- **Clóset con puertas, cocina lineal y cocina en L:** siguen mostrando su rango, calculado con `precios.json`. La cocina sigue marcada como provisoria (`"revisar": true`).
  - Clóset: el ancho es la suma de los cuerpos y los cajones son el total de cajones; lo demás, como hoy.
  - Cocina: metros de la fila baja con muebles × precio por metro bajo, más metros de aéreos × precio por metro aéreo, más la esquina en L. Una torre cuenta como bajo + aéreo en su ancho. Los espacios libres y los huecos de equipos no se cobran, como hoy.
  - Un diseño igual al de hoy da el mismo rango que hoy.
- **Los 8 muebles nuevos:** sin rango. Muestran "Te enviamos el precio por WhatsApp con tu diseño". Cada uno tiene su entrada en `precios.json` con `"revisar": true` y sin montos. Cuando Tania entregue un precio, se completa ahí y aparece el rango.
- **Recargos (hasta que Tania diga otra cosa):** Blanco sin recargo; los demás unicolores 1,15; maderas y diseños 1,18. Con cuerpo y frentes de colores distintos se usa el promedio de los dos recargos. Fintop sin recargo (cualquier línea), cuarzo 1,35, tiradores sin recargo.
- **Junto a cualquier precio**, en pantalla y en el mensaje: "Precio referencial. El valor final se confirma después de la medición en tu casa."

## 11. Lo que le llega a Tania

**Mensaje de WhatsApp** (ejemplo de un mueble sin precio):

```
Hola, quiero cotizar un mueble de TV a medida.

Mi diseño: https://mavimuebles-web.vercel.app/disena-tu-mueble#d=1.eyJ0Ijo...
Mueble de TV, a partir del modelo "Rack 1,8 m" (modificado)
Pieza: muro de 320 cm, alto 250 cm, 1 ventana
Módulos, de izquierda a derecha:
1. Cajonera 60 cm (3 cajones)
2. Abierto 60 cm
3. Base 60 cm (1 puerta)
Medida total: 180 × 50 × 40 cm (ancho × alto × fondo)
Cuerpo: Blanco · Frentes: Roble Santana
Tiradores: Barra tubular, Negro mate
Precio: te lo enviamos por WhatsApp con este diseño.

Nombre: Ana Pérez
Comuna: Maipú
Código: MV-261209-K7QX
```

- Con precio, la línea de precio dice "Rango referencial: $X – $Y" y debajo va el texto obligatorio del precio.
- Si hay avisos, se agrega: "Ojo: según mis medidas, el mueble no cabe en el muro (sobran 20 cm)."
- **"Mi diseño"** es un enlace que abre el diseñador con el mueble tal como lo dejó el cliente. Solo guarda el mueble y la pieza, **nunca** el nombre, la comuna ni el teléfono. Tania lo abre para ver el diseño en 3D, y es lo que usa Blender para la propuesta del cliente.

**Planilla** (mismas 12 columnas, sin tocar el Apps Script):
- "Mueble": el nombre del mueble (por ejemplo, "Mueble de TV").
- "Medidas": la pieza, la medida total y los módulos.
- "Color": cuerpo, frentes, cubierta y tirador.
- "Mínimo" y "Máximo": vacíos cuando el mueble no tiene precio.
- El correo de aviso a Tania lleva el mensaje completo, con el enlace al diseño.

## 12. Realismo en la página

- **Modo completo:** luz de ambiente de un fondo HDRI chico, sombras suaves, oclusión ambiental (N8AO), texturas de madera y piedra, y tono de color AgX.
- **Modo liviano:** sin oclusión ni sombras en tiempo real (una sombra suave pre-hecha bajo el mueble), resolución 1×, luz de ambiente simple y texturas chicas.
- **Cómo se elige:** parte en liviano si el celular tiene 4 núcleos o menos, 4 GB de memoria o menos, o modo de ahorro de datos. Si no, parte en completo y baja a liviano si gira a menos de 30 cuadros por segundo durante los primeros 3 segundos. En la vista 3D hay un selector "Calidad: alta / liviana".
- **Se mide** en 390 × 844 con CPU 4 veces más lenta y red 4G rápida: tiempo hasta ver el mueble y cuadros por segundo al girar. Metas en el Anexo C.
- **"Ver render realista":** muestra la imagen de catálogo más parecida al diseño (mismo modelo o el más cercano, y el color principal más parecido), con la etiqueta "Imagen referencial: modelo [nombre] en [color]. Tu diseño puede ser distinto." Aparece cuando existan los renders de catálogo.

## 13. Imágenes de Blender

Los scripts van en `herramientas/blender/` y leen la **misma geometría** que la página: un script de Node exporta las piezas de un diseño a JSON con las funciones de `src/lib/configurador/`. Así el render y el 3D de la página coinciden en medidas.

- **a) Catálogo:** una imagen por modelo listo en **4 colores principales**: Blanco, Negro, Gris Grafito y una madera clara. Con unos 22 modelos son unas 90 imágenes, de unas 3 horas de render en total. Formato webp en varios tamaños, con carga diferida. Se usan en "Elige tu mueble", en "Ver render realista" y como respaldo en celulares sin WebGL. Todas llevan la etiqueta "Imagen referencial".
- **b) Recursos para la página:** modelos GLB livianos de tiradores, refrigerador, encimera, campana y lavaplatos; texturas de madera y piedra hechas en Blender; y la sombra suave pre-hecha del modo liviano.
- **c) Propuesta para cada cliente:** Tania reenvía el mensaje del cliente a una sesión de Claude. El agente corre un solo comando con el enlace "Mi diseño" y genera 3 imágenes: frente, vista de 3/4 y puertas abiertas. Cada imagen lleva impreso "Imagen referencial · MaviMuebles" y el código de la consulta, porque por WhatsApp la imagen viaja sola. Toma unos 10 minutos. Las imágenes de clientes no se publican en la web ni se guardan en el repositorio.
- `herramientas/blender/LEEME.md` explica en español simple cómo se usa cada script.

## 14. Orden de trabajo y publicación

Cada etapa se trabaja en su rama, se prueba (build, vitest, pruebas en el navegador y capturas en 390 × 844) y se publica solo con el sí de Tania. Cada etapa publicada ya sirve para recibir mejores pedidos, aunque las siguientes no estén listas.

| Etapa | Qué incluye | Fecha estimada |
|---|---|---|
| 1. Materiales reales | 49 melaminas, Fintop y cuarzos, tiradores por modelo y terminación, en el diseñador de hoy (con un solo color por mueble, como hoy) y en las páginas Cocinas y Clósets. En el 3D, los tiradores se dibujan con formas simples por familia (barra, perilla, perfil, gola, embutido y oculto) en el color de su terminación; las formas detalladas llegan en la etapa 4 | Lista para revisar el 14 dic; se publica después del 21 |
| 2. Muebles por módulos | Los 10 muebles, modelos listos, medida de la pieza con avisos, armado a mano, terminaciones por zona, nuevo mensaje y enlace "Mi diseño" | Primera semana de enero |
| 3. Realismo en la página | Modos completo y liviano, y medición | Segunda semana de enero |
| 4. Catálogo de Blender | Recursos GLB y texturas, imágenes de catálogo y "Ver render realista" | Tercera semana de enero |
| 5. Propuestas por cliente | El comando de propuesta con sus 3 imágenes | Tercera o cuarta semana de enero |

Las fechas son estimadas; el plan las fija. Si la etapa 2 se alarga, los modelos listos se pueden publicar antes que el armado a mano, siempre con el sí de Tania.

## 15. Antes del 21 (opcional, solo con el sí de Tania)

Cambiar los 4 colores que hoy no están en la lista de Tania (Gris humo, Cemento, Roble claro y Nogal) por los 4 de su lista que más se parecen, y renombrar Grafito como Gris Grafito. Antes de publicar, Tania ve una imagen con los 8 colores. Es el único cambio de la Fase 2 que podría ir antes del 21.

## 16. Decisiones que tomó quien escribe (para que Tania las revise)

1. Los modelos listos y el armado a mano se construyen juntos (lectura de "ir trabajando en la opción 2").
2. Un aviso de "no cabe" nunca impide mandar el pedido; el aviso viaja en el mensaje.
3. El mensaje trae el enlace "Mi diseño", sin datos personales.
4. La planilla mantiene sus 12 columnas, para no tocar el Apps Script.
5. "Cocina con isla" es una cocina lineal más la isla. La isla se ofrece con muebles por un lado y, como opción, con barra (30 cm de vuelo para pisos). La isla con cocina en L queda fuera por ahora.
6. "Repisas" son repisas de muro. Un mueble de repisas de piso sería una biblioteca, que Tania no ofrece.
7. Panel de muro liso como opción en TV y recibidor (aparece en trabajos de la galería).
8. "Sin tirador" se reemplaza por Gola y Tirador oculto.
9. Con cuerpo y frentes de colores distintos, el recargo es el promedio de los dos.
10. Una torre en la cocina se cobra como bajo + aéreo en su ancho.
11. Los 4 colores principales de los renders: Blanco, Negro, Gris Grafito y una madera clara.
12. Las medidas estándar del Anexo B, hasta que Víctor las corrija.
13. Hasta 3 puertas o ventanas por pieza, y hasta 15 módulos por fila.
14. Las imágenes de propuesta llevan impreso "Imagen referencial · MaviMuebles" y el código.
15. El walk-in en L lleva repisas abiertas en la esquina.
16. En la etapa 1 el diseñador sigue con un solo color por mueble; los colores por zona (cuerpo y frentes) llegan en la etapa 2.

## 17. Lo que queda a criterio de quien construye

- Estructura de archivos, nombres y componentes dentro de la base actual.
- Cómo se codifica el enlace "Mi diseño", con versión, para que los enlaces viejos sigan abriendo.
- El dibujo de la vista de frente y de los íconos de módulos, dentro de la marca.
- Texturas, fondo HDRI y librerías de three.js, siempre dentro de los presupuestos del Anexo C.
- El contenido exacto de cada modelo listo, dentro de la lista del Anexo B; conviene basarlos en trabajos reales de la galería.
- Cómo se agrupan las melaminas (unicolor, madera o diseño) según el catálogo de Masisa.

## 18. Pendientes de Tania (no frenan la construcción)

- Precios de venta de los 8 muebles nuevos.
- Que Víctor revise las medidas estándar del Anexo B.
- ¿Agregar puertas de vidrio, luz LED o panel varillado? Aparecen en trabajos de la galería.
- Qué madera se vende más, para los renders de catálogo.
- Fotos de los tiradores Milano, Verona, Roma, París, Oslo, Nápoles y Concha clásica, para dibujarlos con su forma real.
- Recargos reales de colores, cubiertas y tiradores.

---

## Anexo A (para quien construye): datos y funciones

Todo lo que define el mueble es un **diseño** serializable, y todo se calcula con funciones puras probadas con vitest:

```ts
type Diseno = {
  v: 1;
  tipo: 'cocina-lineal' | 'cocina-l' | 'cocina-isla' | 'torre-despensa' | 'closet'
      | 'walk-in' | 'escritorio' | 'mueble-tv' | 'repisas' | 'recibidor';
  plantilla: string;            // modelo de partida
  pieza: { anchoA: number; largo: number; alto: number;
           aberturas: { tipo: 'puerta' | 'ventana'; muro: 'a' | 'b';
                        desde: number; ancho: number; alto: number; altura: number }[] };
  filas: Record<string, Modulo[]>;   // p. ej. 'bajo-a', 'alto-a', 'bajo-b', 'isla', 'cuerpos'
  opciones: { puertas?: 'batientes' | 'correderas'; espesor?: 15 | 18; panel?: boolean;
              barra?: boolean; altoMueble?: number; fondoMueble?: number };
  materiales: { cuerpo: string; frentes: string; cubierta?: { linea: string; diseno: string };
                tirador: { modelo: string; acabado: string } };
};
type Modulo = { tipo: string; ancho: number; variante?: string; cajones?: number };
```

- `plantillas(tipo)`, `aplicarPlantilla(tipo, clave, pieza)`.
- `agregar`, `quitar`, `mover(fila, i, ±1)`, `cambiarAncho`, `cambiarTipo` y `ajustarAlMuro`: devuelven un diseño nuevo y nunca uno que pase los límites de fabricación.
- `piezasDiseno(d): Pieza[]` para el 3D y para Blender, y `huecosDiseno(d)` para los equipos dibujados. Extiende `Pieza` y reutiliza `piezasCloset` y `piezasCocina`.
- `revisarPieza(d): Aviso[]` con los avisos de la sección 8.
- `cotizarDiseno(d): Rango | null` (`null` = sin precio).
- `codificar(d)` y `decodificar(texto)` para el enlace "Mi diseño". `decodificar` valida y lleva todo a sus límites, igual que la validación del servidor.
- `validarConsulta` acepta el diseño nuevo, rechaza claves que no estén en los catálogos y recalcula avisos y rango en el servidor.
- Los catálogos viven en `src/data/` (melaminas, cubiertas, tiradores y medidas), separados de `precios.json`.

**Pruebas mínimas:** límites de cada módulo y mueble; ningún módulo fuera de la pieza ni de otro módulo; reparto de anchos de "Ajustar al muro"; cada modelo listo cabe en su pieza por defecto y no tiene avisos; codificar y decodificar dan el mismo diseño; un diseño igual al de hoy da el mismo rango que hoy; los muebles sin precio no muestran montos; el texto obligatorio acompaña a todo precio; el mensaje incluye mueble, pieza, módulos, materiales y enlace; y el enlace no lleva datos personales. Pruebas en el navegador: el recorrido completo de cada mueble en 390 × 844, el respaldo sin WebGL y la bajada a modo liviano.

## Anexo B: medidas estándar propuestas (Víctor las confirma)

| Mueble | Filas | Alto | Fondo | Largo |
|---|---|---|---|---|
| Cocina lineal | baja y aéreos en el muro A | bajo 90 (con cubierta) · aéreos de 150 a 220 · torre 200–240 | bajo 60 · aéreo 35 | muro 120–450 |
| Cocina en L | baja y aéreos en A y B; esquinero de 90 | ídem | ídem | cada muro 120–450 |
| Cocina con isla | lineal + isla, con sus muebles mirando hacia la cocina; la barra, hacia el otro lado | isla 90 | isla 60 (90 con barra) | isla 120–300; pasillo de 90 o más (aviso) |
| Torre o despensa | torres | 200–240 | 40–60 | 40–300 |
| Clóset con puertas | cuerpos | 200–260 | 55–60 | 60–300 (como hoy) |
| Walk-in abierto | cuerpos, un muro o en L; en L, la esquina lleva repisas abiertas | 200–260 | 45–60 | 60–400 por muro |
| Escritorio | apoyos + cubierta; repisas o aéreos opcionales | 75 | 50–70 | 80–200 |
| Mueble de TV o rack | baja; panel y repisas o aéreos opcionales | 40–60 | 35–45 | 100–300 |
| Repisas | columnas de repisas | 1 a 6 repisas, separadas 25–50 | 20–30 | 30–300 |
| Recibidor | baja; panel y repisa opcionales | 75–100 | 30–40 | 60–200 |

| Módulo | Ancho (cm) |
|---|---|
| Base, aéreo, aéreo abierto, abierto | 30–100 |
| Cajonera | 40–90 (2 a 4 cajones) |
| Base para lavaplatos | 60–100 |
| Base con encimera | 60–90 |
| Espacio para campana | 60–90 |
| Torre | 40–100 |
| Colgador y repisas (cuerpo de clóset o walk-in) | 40–100 |
| Columna de repisas de muro | 30–100 |
| Espacio para refrigerador | 60–100 (70 por defecto) |
| Espacio para cocina | 50–90 (60 por defecto) |
| Espacio libre | 10–200 (hasta 100 en el escritorio) |

**Modelos listos propuestos (2 o 3 por mueble):**
- Cocina lineal: "Lineal 3 m con refrigerador y cocina" (el diseño por defecto de hoy) y "Lineal 3 m con torre".
- Cocina en L: "L 3 × 2 m" y "L con torre".
- Cocina con isla: "Lineal 3 m + isla 1,8 m" e "Isla con barra".
- Torre o despensa: "Despensa 60 cm", "Torre para horno y microondas" y "Torre para refrigerador".
- Clóset con puertas: "2 cuerpos, 2 m" (el diseño por defecto de hoy), "3 cuerpos con cajonera" y "Correderas 2,4 m".
- Walk-in abierto: "Un muro 2,4 m" y "En L".
- Escritorio: "1,2 m con cajonera" y "1,4 m con repisas".
- Mueble de TV o rack: "Rack 1,8 m" y "Mueble de TV 2,4 m con panel".
- Repisas: "3 repisas de 80 cm" y "2 columnas".
- Recibidor: "1 m con cajones" y "1,2 m con panel y repisa".

## Anexo C: presupuesto de rendimiento

Medido en 390 × 844, con CPU 4 veces más lenta y red 4G rápida (modo liviano: CPU 6 veces más lenta):

| | Modo completo | Modo liviano |
|---|---|---|
| Descarga del 3D (three.js, fondo de luz, texturas y GLB) | 2,5 MB o menos | 1 MB o menos |
| Tiempo hasta ver el mueble | 4 s o menos | 4 s o menos |
| Cuadros por segundo al girar | 30 o más | 30 o más |

- La vista de frente y el formulario funcionan antes de que cargue el 3D. El 3D se descarga solo cuando hace falta, como hoy.
- Las imágenes de catálogo se cargan en diferido, en webp y con el tamaño justo para cada pantalla.
- Las mediciones y sus capturas quedan anotadas en el plan, en cada tarea de la etapa 3.

## Avance al 25 dic 2026 (rama `web/fase2-realismo-y-diseno`)

Tania pidió integrar la variedad de manillas, colores y materiales, subir la calidad del 3D y de la página, y usar 3D Builds en vez de Blender.

- **Etapa 1 (materiales):** lista. Además, las 18 manillas se eligen con su dibujo, hay color aparte para aéreos y para interior y costados, y el visor se acerca a la manilla. Regla de precio con dos colores: frentes = promedio de bajos y aéreos; total = promedio de frentes y cuerpo.
- **Etapa 3 (realismo):** lista en el visor: luz de ventana, sombras que se afinan al quedar quieto, vetas, equipos de referencia, calidad alta o liviana, y "Guardar imagen" rotulada.
- **Etapa 4 (renders):** en vez de Blender, las manillas se modelaron en 3D Builds (`herramientas/manillas`) y los renders salen del mismo visor (`herramientas/renders`). Hay 7 combinaciones en `src/data/combinaciones.json`, que abren el diseñador con esos materiales puestos.
- **Página:** portada nueva, `/materiales/`, y foto real y combinaciones en Cocinas y Clósets.
- **Pendiente:** etapa 2 (10 muebles por módulos), etapa 5 (propuestas por cliente) y las confirmaciones de Tania: formas reales de Milano, Verona, Roma, París, Oslo, Nápoles y Concha clásica; puertas de vidrio, luces LED y panel listonado.

## Diseñador de 10 muebles, sin precios (25 dic 2026, rama `web/fase2-disenador-modulos`)

Tania pidió que el diseñador se parezca en uso al de IKEA "arma tu escritorio", que sirva para distintos muebles y que **no muestre precios**: cada cotización se maneja aparte con cada cliente. Esto reemplaza todo lo que este documento dice sobre mostrar un rango de precio.

- **Forma de uso:** primero se elige el mueble (10, por ambiente) y se abre el editor a pantalla completa: 3D grande, partes (Modelo, Medidas, Módulos, Colores, Cubierta, Manillas) y tarjetas con dibujo. Tocar un módulo en el 3D abre sus opciones. "Resumen" lista qué incluye y manda el diseño por WhatsApp. Se tomó la forma de uso, no la marca: ni imágenes, ni íconos, ni nombres, ni colores de IKEA.
- **Sin precios:** salieron del diseñador, del mensaje de WhatsApp, del correo, de la planilla (las columnas Desde y Hasta quedan vacías) y de los textos de la web. `src/lib/precios.ts` y `src/data/precios.json` siguen en el repo, sin uso en la web.
- **El diseño viaja en el enlace** (`/disena-tu-mueble/#d=…`): sirve para seguir otro día, para compartir y para que Tania abra desde WhatsApp lo mismo que armó el cliente.
- **Decisiones propias, por confirmar con Víctor:** anchos mínimos y máximos de cada módulo (`src/lib/disenador/catalogo.ts`). No hay paso para dibujar la pieza: el largo del muro es el deslizador de Medidas. Los artefactos y el televisor son de referencia y no van incluidos.
- **No se ofrece hasta que Tania confirme:** puertas de vidrio, luces LED y panel listonado.
- **Dibujos de las tarjetas:** `node herramientas/renders/sacar.mjs <carpeta> --web` y después `node herramientas/renders/miniaturas.mjs <carpeta>`.
- **Pendiente:** etapa 5 (propuestas por cliente).

### Módulos nuevos de clóset y walk-in (pedidos por Tania, 25 dic 2026)

- **Doble barra:** dos barras para ropa corta (40 a 100 cm). Reemplaza al contador "Barras" que tenía "Para colgar", que queda con una sola barra.
- **Cajones y repisas:** de 1 a 6 cajones abajo y de 1 a 6 repisas arriba (40 a 100 cm). Si no caben todas las repisas, se quitan las que sobran.
- **Espacio para TV:** nicho a la vista de 80 a 140 cm, con 1 a 4 filas de cajones abajo (dos columnas desde 90 cm) y altillo con puertas, como el proyecto real `closet-nicho-tv`. La TV se dibuja de referencia y no va incluida. Con puertas correderas queda detrás de las hojas, y el editor lo avisa.
- **Modelo listo nuevo:** "Muro a muro con TV, 3 m" (el clóset pasa a tener 4 modelos).
- Los anchos y altos son propuestas: falta que Víctor los revise.

### Más distribuciones de cocina, ventanas y render final (pedidos por Tania, 25 dic 2026)

- **13 muebles.** Cocinas nuevas: en U (tres muros), de dos muros (enfrentados, con pasillo de 90 a 160 cm) y con península (con o sin barra). La cocina en L y la península pueden ir a la izquierda o a la derecha. Hay 11 modelos listos nuevos, varios con ventana.
- **Ventanas:** parte nueva del editor, solo en cocinas. Por cada muro se marca si hay ventana y se ponen ancho, alto, distancia al borde izquierdo y altura desde el piso. Delante de una ventana no se cuelgan muebles ni campana; si una torre o el refrigerador la tapa, el editor avisa. Las ventanas van en el enlace del diseño, en el resumen y en el mensaje de WhatsApp.
- **Render final:** el botón "Ver render" reemplaza a "Guardar imagen" en el editor. Toma la vista actual, suaviza luces y sombras y agrega decoración en las cocinas (planta, frutero, tablas y pisos si hay barra). Se puede cancelar, guardar o pasar a cotizar. Va rotulado "Imagen referencial. Los artefactos y la decoración no van incluidos." Se hace en el equipo de la persona, sin servicios externos y con un tope cercano a 20 segundos.
- **Evento nuevo de medición:** `render_visto`, con el mueble.
- **Falta que Víctor revise:** largos y anchos de las distribuciones nuevas, el pasillo mínimo de 90 cm y la altura mínima de las ventanas.

## Portada nueva y fotos limpias (25 dic 2026)

Pedido de Tania: una portada más profesional, con fotos más limpias, tomando ideas de sfm-nn.ru (solo ideas: nada de su marca, textos ni imágenes).

- **Qué se tomó:** foto grande que manda, tarjetas por ambiente, proceso mitad foto y mitad negro, y cierre con las dos acciones. **Qué no:** carrusel automático, cifras inventadas y locales con dirección.
- **Orden:** foto principal, cuatro datos, ambientes, trabajos, antes y después, diseñador, proceso, opiniones, cierre con cobertura.
- **Fotos:** `herramientas/fotos/limpiar.py` con `herramientas/fotos/fotos.json` reemplaza a `scripts/optimizar-fotos.mjs`. Endereza verticales, corrige el tono, aclara y recorta. No agrega ni borra partes del trabajo. Lo único que se tapa son datos personales (`tapar`): las fotos familiares del refrigerador de la cocina con isla.
- **Celular:** el botón flotante de WhatsApp se aparta mientras el botón de WhatsApp de la página está a la vista.

## Cocinas al frente, marcas y Quiénes somos (28 dic 2026)

Pedido de Tania: cambiar la portada, dar foco a las últimas cocinas, sacar las fotos oscuras, dejar los mejores
proyectos en el inicio y los demás en las otras páginas, decir que se trabaja con marcas reconocidas y con garantía,
y una página de quiénes son.

- Portada: la cocina en U blanca y madera (noviembre de 2026). La foto va de borde a borde.
- Las fotos nuevas venían con el logo puesto. Se usan solo las que permiten recortarlo; no se borra ni se inventa nada.
- `destacado: true` en `proyectos.json` significa "va en el inicio" (la mitad o más, cocinas). `/closets` muestra primero los que no están ahí.
- Salieron de la web 7 proyectos y varias fotos sueltas por oscuras, desordenadas o tapadas por el logo. Los originales siguen en el Drive.
- Marcas: solo las confirmadas (Masisa, Finsa/Fintop, Kutz, Ducasse). La garantía publicada es la de MaviMuebles: 1 año en accesorios. No se promete garantía de fábrica mientras Tania no la confirme.
- `/quienes-somos`: la historia es la que contó Tania (empezaron en 2019 con muebles estándar, compraron maquinaria, armaron la fábrica en pandemia). El origen del nombre no se publica, por pedido suyo. Tania y Víctor aceptan salir con nombre y foto. Falta la foto o video trabajando.
- Redes en `src/lib/contacto.ts` (`REDES`). Facebook es la página conectada en Metricool. Sin TikTok y sin mencionar el anticipo, por pedido de Tania.
- Portada: por pedido de Tania, el panel del texto es negro transparente (64 %) sobre la foto a todo el ancho.
- La foto de la cocina con la isla al centro salió de la web, porque a Tania no le gusta.
- Marcas: por pedido de Tania van con su logo (Masisa, Finsa, Kutz, Ducasse e Imperial) en `src/assets/marcas/`. Imperial se nombra como marca; sus precios siguen siendo internos.
- Sale la foto de los cajones grises abiertos (`cocina-logia-grafito/2.jpg`), por pedido de Tania.
- Cobertura: "Todo Santiago y alrededores, dentro de la Región Metropolitana", por pedido de Tania. Ya no se invita a escribir desde fuera de esa zona.
- `/quienes-somos`: la cabecera lleva una foto libre (Wikimedia, con crédito) de una escuadradora, rotulada "Imagen referencial", hasta tener la real.
