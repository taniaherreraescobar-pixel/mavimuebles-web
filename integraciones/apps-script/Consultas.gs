/**
 * Registro de consultas de la web de MaviMuebles.
 * Se pega en Extensiones → Apps Script de la hoja "Consultas MaviMuebles".
 * Pasos completos en LEEME.md (misma carpeta).
 *
 * La web envía cada consulta a esta app web. El script:
 *  1. agrega una fila en la pestaña "Consultas";
 *  2. manda un correo de aviso a mavimuebleschile@gmail.com.
 */

var CORREO_AVISO = 'mavimuebleschile@gmail.com';
var PESTANA = 'Consultas';
var ENCABEZADOS = [
  'Fecha', 'Código', 'Origen', 'Nombre', 'Teléfono', 'Comuna',
  'Mueble', 'Medidas', 'Color', 'Desde', 'Hasta', 'Estado',
];
var ESTADOS = ['nueva', 'cotizada', 'ganada', 'perdida'];

function doPost(e) {
  var candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    var datos = JSON.parse(e.postData.contents);
    if (!datos || !datos.fila || datos.fila.length !== ENCABEZADOS.length) {
      return responder({ ok: false, error: 'Formato no válido' });
    }
    var fila = datos.fila.map(limpiar);
    fila[0] = new Date(datos.fila[0]);
    hoja().appendRow(fila);
    MailApp.sendEmail(CORREO_AVISO, 'Nueva consulta ' + String(datos.codigo || ''), String(datos.resumen || ''));
    return responder({ ok: true });
  } finally {
    candado.releaseLock();
  }
}

/** Evita que un texto que empieza con = + - @ se convierta en fórmula. */
function limpiar(valor) {
  if (typeof valor === 'string' && /^[=+\-@]/.test(valor)) return "'" + valor;
  return valor;
}

function hoja() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var h = libro.getSheetByName(PESTANA) || libro.insertSheet(PESTANA);
  if (h.getLastRow() === 0) {
    h.appendRow(ENCABEZADOS);
    h.setFrozenRows(1);
    h.getRange(1, 1, 1, ENCABEZADOS.length).setFontWeight('bold');
    var reglaEstado = SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).build();
    h.getRange(2, ENCABEZADOS.length, 1000, 1).setDataValidation(reglaEstado);
    h.getRange(2, 10, 1000, 2).setNumberFormat('$#,##0');
    h.getRange(2, 1, 1000, 1).setNumberFormat('dd-mm-yyyy hh:mm');
  }
  return h;
}

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}

/** Ejecútala una vez desde el editor para dar los permisos y ver una fila de prueba. */
function probar() {
  doPost({
    postData: {
      contents: JSON.stringify({
        codigo: 'MV-000000-PRUE',
        resumen: 'Consulta de prueba. Si te llegó este correo, el registro funciona. Puedes borrar la fila.',
        fila: [new Date().toISOString(), 'MV-000000-PRUE', 'prueba', 'Prueba', '+56900000000', 'Santiago',
          'Clóset', '200 × 240 × 55 cm', 'Blanco', 540000, 660000, 'nueva'],
      }),
    },
  });
}
