# MaviMuebles: contexto del negocio y hoja de ruta

Actualizado: 5 dic 2026. Fuente: conversación de planificación con Tania en claude.ai (proyecto "Marketing MaviMuebles").

## 1. El negocio hoy
- **Producto:** cocinas y clósets de melamina a medida (también muebles de TV, escritorios y repisas). Materiales Masisa y otros; herrajes Kutz, Ducasse y otros, comprados en Imperial; corte y enchape en LIB.
- **Equipo:** Tania (ventas, clientes, marketing e instalaciones) y Víctor (maestro y socio: producción e instalación).
- **Capacidad:** unas **4 cocinas al mes** y unos **2 clósets por semana**.
- **Plazo de entrega:** 7 días desde la confirmación.
- **Cobertura:** todo Santiago y alrededores (Chicureo, Melipilla y otras), a domicilio.
- **Canales actuales:** Instagram @mavimuebless (4.100 seguidores, cuenta comercial, ligada a Metricool), Facebook Marketplace (3 a 4 consultas al día) y referidos de clientes anteriores.
- **Dolores:** responde lento, no hace seguimiento ni cierre, el anticipo es inconsistente, no hay registro de ventas y se pierde tiempo en terreno sin un plan.
- **Precio ancla:** clóset blanco de melamina de 15 mm a $590.000. Plancha de melamina a $52.000 (sube). Hay un Excel de precios por actualizar.
- **Metas:** 10.000 seguidores al **5 de febrero de 2027**; ganancia de 4 millones al mes en 6 meses (meta ambiciosa: 10 millones); sueldo de 1 millón o más para cada socio.
- **Publicidad:** $200.000 al mes.

## 2. Hoja de ruta con fechas

| Fase | Fechas | Entregable | Dónde se trabaja |
|---|---|---|---|
| Web: diseño y plan | 5 dic ✅ | Spec + plan en este repo | claude.ai → este repo |
| Web: construcción | 5 – 20 dic | Las 11 tareas del plan | **Claude Code, este repo** |
| **Web publicada** | **lun 21 dic** | Sitio en Vercel; link en la bio de IG (reemplaza Beacons) | Claude Code + Vercel |
| Contenido: base | 7 – 11 dic | Brand Kit en Canva (ya existe uno), 6 plantillas de carrusel y calendario de 30 días | claude.ai (Canva, Metricool) |
| Contenido: publicación | desde mar 8 dic | **1 reel diario** + 2 carruseles a la semana, programados en Metricool | claude.ai + Tania graba |
| Voz IA | dic | Voz de Tania clonada en ElevenLabs (cuenta Starter) para las voces en off | Tania graba 1–2 min sin eco |
| Publicidad | desde **lun 14 dic** | Meta Ads: unos $80.000 para seguidores y visitas al perfil y unos $120.000 para conversaciones de WhatsApp (se ajusta tras la primera semana) | claude.ai |
| Sorteo en colaboración | mediados de dic | 1 sorteo segmentado a Santiago, con un proveedor o una tienda de decoración | claude.ai |
| Automatizaciones | 22 – 30 dic | Planilla de consultas + aviso por correo (Apps Script, tarea 5); seguimiento de cotizaciones en los días 2, 5 y 10; respuestas rápidas en WhatsApp Business; palabras clave en DM de IG (ManyChat); pedido de reseña en Google al entregar | Claude Code + claude.ai |
| Estructura de precios | dic – ene | Precios rentables y atractivos para todo el negocio, a partir del Excel y del ancla de $590.000; actualiza `precios.json` | claude.ai → este repo |
| Cotizador interno pro | 5 – 9 ene 2027 | Cotizador privado (sucesor de `referencias/cotizador-interno-original.html`) con la marca, envío por WhatsApp y PDF | Claude Code (repo aparte o ruta privada) |
| Dominio + Google | cuando se compre | Dominio `.cl`, Google Search Console y GA4 | Vercel + Google |

## 3. Plan de seguidores (4.100 → 10.000 al 5 feb 2027)
- **Hitos:** 4.800 al 13 dic → **6.000 al 31 dic** → 7.500 al 15 ene → **10.000 al 5 feb**.
- **Revisión del 31 de diciembre:** si va bajo 5.500, se sube el presupuesto del sorteo o de la publicidad en enero.
- **Palancas:** un reel diario (Tania graba sola, con trípode y en primera persona), publicidad para visitas al perfil, un sorteo en colaboración, posts colaborativos con clientes y cuentas de decoración, y sumarse a tendencias.
- **Prohibido:** comprar seguidores.
- **El indicador que manda es el de ventas:** conversaciones de WhatsApp a la semana → cotizaciones → cierres. Se mide aparte de los seguidores.

## 4. Contenido
- **Ejes:** (1) transformaciones de antes y después; (2) proceso en el taller y la instalación; (3) ideas para aprovechar el espacio (clósets y cocinas chicas); (4) cómo elegir: colores, cubiertas y herrajes; (5) clientes reales y testimonios.
- **Formatos:** reels de 7 a 20 segundos con un gancho en el primer segundo y texto en pantalla; carruseles de 6 a 8 láminas con un llamado a "cotiza por WhatsApp" o "diseña tu mueble en la web".
- **Herramientas conectadas:** Canva Pro (Brand Kit existente), Metricool (IG y Facebook conectados), vidIQ (análisis de IG), ElevenLabs (voz), Kling y Higgsfield (video IA, solo como referencia) y Meshy (3D).

## 5. Datos que faltan
- Medida exacta del clóset de $590.000 y precios actuales de cocinas.
- Excel de precios actualizado.
- Carpeta de las capturas de testimonios (con permiso para publicarlos).
- ID del píxel de Meta.
