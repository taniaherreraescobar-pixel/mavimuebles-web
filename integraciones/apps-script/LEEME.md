# Registro de consultas: cómo activarlo (5 minutos)

Cada vez que alguien pide su cotización en la web, la consulta queda en una planilla de Google y te llega un correo a **mavimuebleschile@gmail.com**. Para eso hay que crear la planilla una vez y entregarle a la web una dirección (URL).

Hazlo con la cuenta de Google donde quieras tener la planilla (recomendado: mavimuebleschile@gmail.com).

## Pasos

1. Entra a [sheets.new](https://sheets.new). Se abre una hoja nueva.
2. Arriba a la izquierda, cámbiale el nombre a **Consultas MaviMuebles**.
3. En el menú, ve a **Extensiones → Apps Script**. Se abre otra pestaña con un editor.
4. Borra todo lo que aparece en el editor y pega el contenido completo del archivo `Consultas.gs` (está en esta misma carpeta).
5. Haz clic en el disco (**Guardar**).
6. Arriba, en la lista de funciones, elige **probar** y haz clic en **Ejecutar**.
   - Google te pedirá permisos: elige tu cuenta → **Configuración avanzada** → **Ir a ... (no seguro)** → **Permitir**. Es tu propio script; el aviso aparece siempre con scripts nuevos.
   - Revisa: en la hoja aparece la pestaña **Consultas** con una fila de prueba, y te llega un correo "Nueva consulta MV-000000-PRUE". Puedes borrar esa fila.
7. Arriba a la derecha: **Implementar → Nueva implementación**.
   - En el engranaje, elige **Aplicación web**.
   - **Ejecutar como:** Yo.
   - **Quién tiene acceso:** Cualquier usuario.
   - Clic en **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).
8. Envíame esa URL. Yo la cargo en Vercel como `CONSULTAS_WEBHOOK_URL`.

No publiques esa URL en redes ni en la web: es la puerta de entrada a tu planilla.

## Cómo usar la planilla

- La columna **Estado** parte en "nueva". Cámbiala a "cotizada", "ganada" o "perdida" con la lista desplegable a medida que avanzas.
- La columna **Origen** dice de dónde llegó la persona: "instagram", "marketplace", "publicidad" o "directo". Para que funcione, el link de la bio debe terminar en `?utm_source=instagram`, y el de Marketplace en `?utm_source=marketplace`.
- No cambies el orden de las columnas: la web escribe en ese orden.

## Si cambias el script

Después de pegar una versión nueva: **Implementar → Gestionar implementaciones → lápiz → Versión: Nueva versión → Implementar**. La URL no cambia.
