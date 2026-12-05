# Web MaviMuebles — documento de diseño

Fecha: 5 dic 2026 · Dueña: Tania Herrera · Repo: `taniaherreraescobar-pixel/mavimuebles-web` · Publicación: Vercel

## 1. Para qué existe (el porqué)

MaviMuebles vende cocinas y clósets de melamina a medida, con instalación a domicilio en toda la Región Metropolitana. Hoy las consultas llegan por Instagram (@mavimuebless, 4.100 seguidores), Marketplace y referidos. Muchas se pierden porque la respuesta es lenta y no hay seguimiento ni cierre.

La web tiene **un solo trabajo**: que quien llega desde Instagram, Marketplace o la publicidad termine en **una conversación de WhatsApp con el pedido ya armado** (tipo de mueble, medidas, color, comuna y rango de precio), y que esa consulta quede registrada para hacerle seguimiento.

Reemplaza el link de Beacons de la bio de Instagram.

## 2. Metas, no metas y anti-metas

**Metas**
- Web publicada en Vercel el **lunes 21 de diciembre de 2026**.
- Configurador 3D de clóset y cocina, con rango de precio y envío por WhatsApp.
- Galería de trabajos reales y testimonios reales de clientes.
- Cada consulta queda registrada (planilla o base de datos) con fecha, origen y estado, para el seguimiento.
- Medición desde el primer día: visitas, clics a WhatsApp y consultas enviadas.

**Capacidad que la web no debe sobrepasar:** 4 cocinas al mes y unos 2 clósets por semana.

**No metas (primera versión)**
- Tienda online, pagos en línea o carrito.
- Curso online y venta de decoración (fases posteriores).
- Cotizador interno con costos (es un proyecto aparte: 5–9 ene 2027).
- Dominio propio: se conecta después, junto con Google Search Console y Analytics.

**Anti-metas (si pasa esto, la web fracasó aunque funcione)**
- Mostrar costos, márgenes, valor hora o precios de proveedor. El cliente solo ve un **rango final**.
- Mostrar la dirección del taller. El servicio es a domicilio.
- Prometer algo que no se cumple. El plazo es **7 días después de la confirmación** (se corrige el texto "15 días hábiles" del cotizador viejo).
- Imágenes de stock o generadas con IA presentadas como trabajos reales. Las imágenes IA se rotulan "referencial".
- Una web lenta en el celular: la mayoría llega desde Instagram en el teléfono.

## 3. Restricciones

- Los precios cambian: la plancha de melamina subió de $45.000 a **$52.000**. Los rangos de precio no pueden estar escritos en el código. Viven en un archivo de configuración (`precios.json`) que se actualiza sin tocar el diseño.
- No hay dominio todavía: la web vive en `*.vercel.app` hasta que se compre.
- Fotos y videos: Google Drive, carpetas "Mavimuebless" (33 fotos y 18 videos subidos el 5 dic) y "MAVI página productos" (39 fotos y 3 videos de 2022).
- Logo: existen 4 versiones en imagen (fondo negro con casa gris, negra y blanca; fondo blanco). Se rehace en SVG vectorial y se mantienen las originales.

## 4. Marca

- **Colores** (medidos en el logo): celeste `#17D4DF`, negro `#000000`, grafito `#333840`, gris `#737373`, blanco `#FFFFFF`. El celeste se usa solo como acento: botones de acción, la "M" y detalles.
- **Tipografía:** sans geométrica de mayúsculas espaciadas, como el texto "MAVIMUEBLES" del logo (Montserrat o similar) para títulos, y una sans legible para el texto.
- **Fotos:** luz clara, como el Instagram.
- **Voz:** tuteo, cercana pero experta, directa. Muestra el taller real y el antes y después. Nada de promesas infladas.
- **Logo SVG:** marco superior celeste, casa con H/M interior y texto "MAVIMUEBLES" con la M celeste. Variantes: para fondo oscuro, para fondo claro y solo el ícono (favicon y foto de perfil).

## 5. Enfoques considerados

| Enfoque | Qué ofrece | Qué cuesta | Decisión |
|---|---|---|---|
| **A. Sitio estático rápido (Astro) + configurador 3D (three.js) + una función en Vercel para registrar consultas** | Carga muy rápido en el celular, buen SEO local, fácil de editar y precios en un archivo | Hay que programar el configurador 3D | **Elegido** |
| B. Next.js como aplicación completa | Más flexible para un panel de administración futuro | Más pesado y complejo para una web de vitrina | Descartado por ahora |
| C. Constructor visual (Wix o Shopify) | Edición sin código | No permite el configurador 3D a medida ni usar tu repo de GitHub | Descartado |

Decisiones de Tania: **rango de precio + WhatsApp** en el cotizador público; **configurador web + propuestas 3D por cliente**; publicación en **Vercel**.

## 6. Qué contiene

### Páginas
1. **Inicio:** propuesta de valor ("Cocinas y clósets a medida en Santiago · instalación en 7 días desde la confirmación"), trabajos destacados, cómo trabajamos en 4 pasos, testimonios, botón a "Diseña tu mueble" y botón de WhatsApp siempre visible.
2. **Cocinas** y 3. **Clósets:** qué incluye, materiales (Masisa) y herrajes (Kutz e Imperial), colores, galería filtrada y preguntas frecuentes.
4. **Proyectos:** galería de trabajos reales con filtros (cocina, clóset, otros) y antes/después.
5. **Diseña tu mueble:** el configurador 3D (ver abajo).
6. **Cómo trabajamos y garantía:** visita y medición, diseño 3D, fabricación e instalación; anticipo; 1 año de garantía en accesorios.
7. **Opiniones:** testimonios reales con nombre y comuna (con permiso).
8. **Contacto:** WhatsApp, correo, comunas que atiende y horario. **Sin dirección.**
9. **Propuesta de cliente** (`/propuesta/<codigo>`): página privada, no indexada, con el formato de la cocina 1,60 × 2,00: modelo 3D a escala, colores, abrir puertas, planos y despiece. La primera versión incluye la plantilla y la cocina existente como ejemplo.

### Configurador 3D ("Diseña tu mueble")
- **Clóset:** ancho (60–300 cm), alto (200–260 cm), fondo (55–60 cm); puertas batientes o correderas; cantidad de cajones; barras y repisas. Los cuerpos se reparten solos según el ancho.
- **Cocina:** lineal o en L, largo de cada muro, muebles base y aéreos en módulos y espacio para refrigerador y cocina.
- **Terminaciones:** colores de melamina Masisa (lista real que confirme Tania), cubierta y tiradores.
- **Interacción:** girar, acercar, abrir puertas y cajones, y ver cotas.
- **Resultado:** rango "desde $X hasta $Y" calculado con `precios.json`, más un formulario corto (nombre, comuna y teléfono) → registra la consulta → abre WhatsApp con el mensaje armado (mueble, medidas, color, rango y código de consulta).
- **Aviso fijo:** "Precio referencial. El valor final se confirma después de la medición en tu casa."

### Registro de consultas
- Cada envío se guarda (Supabase o Google Sheets; lo define el plan de construcción) con: fecha, origen (Instagram, Marketplace, publicidad o directo), mueble, medidas, rango, comuna, teléfono y estado (nueva, cotizada, ganada, perdida).
- Tania recibe un aviso por correo con cada consulta nueva.
- Ese registro alimenta el seguimiento automático (fase de automatizaciones, 22–30 dic).

### Medición
- Vercel Web Analytics desde el día uno.
- Seguimiento de eventos: clic en WhatsApp, configurador usado y consulta enviada.
- Píxel de Meta para la publicidad (falta el ID).
- Google Analytics 4 y Search Console cuando exista el dominio.

### SEO local
- Títulos y descripciones por comuna y servicio ("clósets a medida Puente Alto", etc.).
- Datos estructurados de negocio local de servicio a domicilio, sin dirección.
- Fotos comprimidas con texto alternativo.

## 7. Calendario

| Fecha | Entrega |
|---|---|
| mar 8 – mié 9 dic | Logo SVG + sistema visual + estructura navegable para revisar |
| jue 10 – mar 15 dic | Páginas con fotos y textos reales; WhatsApp y registro de consultas funcionando |
| mié 16 – vie 18 dic | Configurador 3D de clóset y cocina + rangos de precio |
| sáb 19 – dom 20 dic | Revisión en celular, velocidad y textos finales |
| **lun 21 dic** | **Web publicada en Vercel; link en la bio de Instagram** |

## 8. Lo que queda a criterio de quien construye
- Estructura de carpetas, componentes y librerías dentro del enfoque A.
- Elegir entre Supabase o Google Sheets para el registro de consultas: lo más simple que permita avisos y seguimiento.
- Diseño exacto de cada página, dentro de la marca de la sección 4.

## 9. Datos confirmados por Tania (5 dic, 02:18)
- **WhatsApp:** +56 9 3388 9061 · **Correo:** mavimuebleschile@gmail.com
- **Cobertura:** todo Santiago y alrededores, incluidos Chicureo y Melipilla. Sin dirección del taller.
- **Precio ancla:** clóset de melamina blanca de 15 mm = **$590.000** (medida de referencia por confirmar; se asume 2,0 m de ancho × 2,4 m de alto). Los rangos de cocina se derivan de forma provisional y se marcan para revisión hasta que Tania entregue precios.
- **Materiales y marcas:** catálogo amplio de Masisa y otras; herrajes Kutz, Ducasse y otros, comprados en Imperial. El configurador parte con 8 colores referenciales y se aclara que hay más en el catálogo.
- **Testimonios:** capturas y fotos de clientes, que se publican (falta indicar la carpeta).
- **Grabación de contenido:** principalmente Tania sola.
- **Aprobación:** "quiero empezar a construir lo antes posible" (5 dic). Construcción adelantada: parte el sábado 5 de diciembre.

## 10. Pendiente (no frena la construcción)
- Medida exacta del clóset de $590.000 y precios de cocina.
- Carpeta de las capturas de testimonios.
- ID del píxel de Meta.
