/**
 * Postulaciones de Sanatorio Colegiales: guarda el CV en Drive y los datos en Sheets.
 * 1) Ejecutar instalar() una vez. 2) Implementar como aplicación web.
 */
var FIJAS = ['Fecha', 'ID', 'Estado', 'CV', 'ID archivo', 'Hash CV', 'Consentimiento'];
var VIGENCIA_MS = 5 * 60 * 1000;
var DUPLICADO_MS = 24 * 60 * 60 * 1000;
var MESES_CONSERVACION = 12;

/** Crea carpeta, planilla y secreto. Se puede repetir: no pisa lo existente. */
function instalar() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('CV_FOLDER_ID')) {
    p.setProperty('CV_FOLDER_ID', DriveApp.createFolder('Postulaciones - CV (privado)').getId());
  }
  if (!p.getProperty('CV_SHEET_ID')) {
    var planilla = SpreadsheetApp.create('Postulaciones - Esperamos tu CV');
    planilla.setSpreadsheetTimeZone('America/Argentina/Buenos_Aires');
    p.setProperty('CV_SHEET_ID', planilla.getId());
  }
  if (!p.getProperty('CV_HMAC_SECRET')) {
    p.setProperty('CV_HMAC_SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  }
  Logger.log('Listo. Planilla: https://docs.google.com/spreadsheets/d/' + p.getProperty('CV_SHEET_ID'));
  Logger.log('El secreto está en Configuración del proyecto > Propiedades del script > CV_HMAC_SECRET');
}

function doPost(e) {
  var out;
  try {
    out = recibir_(e);
  } catch (err) {
    // Sin datos personales en el log.
    console.error('CV: ' + (err && err.message));
    out = { ok: false, code: 'ERROR_INTERNO' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function recibir_(e) {
  var p = PropertiesService.getScriptProperties();
  var secreto = p.getProperty('CV_HMAC_SECRET');
  if (!secreto) return { ok: false, code: 'SIN_INSTALAR' };
  var req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return { ok: false, code: 'PEDIDO_INVALIDO' };
  }
  if (!req || typeof req.payload !== 'string' || typeof req.sig !== 'string' || typeof req.ts !== 'number') {
    return { ok: false, code: 'PEDIDO_INVALIDO' };
  }
  if (Math.abs(Date.now() - req.ts) > VIGENCIA_MS) return { ok: false, code: 'FIRMA_VENCIDA' };
  var firma = hex_(Utilities.computeHmacSha256Signature(req.ts + '.' + req.payload, secreto, Utilities.Charset.UTF_8));
  if (!iguales_(firma, req.sig)) return { ok: false, code: 'FIRMA_INVALIDA' };

  var d = JSON.parse(req.payload);
  if (d.prueba === true) {
    // Prueba de conexión: abre la planilla y la carpeta, no guarda nada.
    return {
      ok: true,
      id: d.id,
      planilla: SpreadsheetApp.openById(p.getProperty('CV_SHEET_ID')).getUrl(),
      carpeta: DriveApp.getFolderById(p.getProperty('CV_FOLDER_ID')).getUrl()
    };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, code: 'OCUPADO' };
  try {
    return guardar_(d, p);
  } finally {
    lock.releaseLock();
  }
}

function guardar_(d, p) {
  var hoja = SpreadsheetApp.openById(p.getProperty('CV_SHEET_ID')).getSheets()[0];
  var cols = columnas_(hoja, d.fields.map(function (f) { return f[0]; }));
  if (existe_(hoja, cols, d)) return { ok: true, id: d.id, duplicado: true };

  var archivo = null;
  try {
    var blob = Utilities.newBlob(Utilities.base64Decode(d.file.base64), d.file.mime, d.file.name);
    archivo = DriveApp.getFolderById(p.getProperty('CV_FOLDER_ID')).createFile(blob);

    var v = {
      'ID': d.id,
      'Estado': 'Nueva',
      'CV': archivo.getUrl(),
      'ID archivo': archivo.getId(),
      'Hash CV': d.file.sha256,
      'Consentimiento': d.consent.version + ' | ' + d.consent.at
    };
    d.fields.forEach(function (f) { v[f[0]] = f[1]; });
    var ahora = new Date();
    // El apóstrofo inicial obliga a Sheets a tratar el valor como texto, nunca como fórmula.
    var fila = cols.map(function (c) { return c === 'Fecha' ? ahora : v[c] ? "'" + v[c] : ''; });
    var n = hoja.getLastRow() + 1;
    hoja.getRange(n, 1, 1, cols.length).setValues([fila]);
    SpreadsheetApp.flush();
    if (hoja.getRange(n, cols.indexOf('ID') + 1).getValue() !== d.id) throw new Error('fila no verificada');
    return { ok: true, id: d.id };
  } catch (err) {
    // Nada a medias: se quitan la fila (si llegó a escribirse) y el archivo.
    try { borrarFila_(hoja, cols, d.id); } catch (e2) { console.error('CV: no se pudo revertir la fila ' + d.id); }
    try { if (archivo) archivo.setTrashed(true); } catch (e3) { console.error('CV: no se pudo revertir el archivo ' + d.id); }
    console.error('CV: ' + d.id + ' ' + err.message);
    return { ok: false, code: 'NO_GUARDADO' };
  }
}

/** Encabezados actuales; agrega al final las columnas que falten. */
function columnas_(hoja, etiquetas) {
  var ancho = hoja.getLastColumn();
  var cols = ancho ? hoja.getRange(1, 1, 1, ancho).getValues()[0] : [];
  var faltan = FIJAS.concat(etiquetas).filter(function (c) { return cols.indexOf(c) < 0; });
  if (faltan.length) {
    hoja.getRange(1, cols.length + 1, 1, faltan.length).setValues([faltan]);
    hoja.setFrozenRows(1);
    cols = cols.concat(faltan);
  }
  return cols;
}

function filas_(hoja, cols) {
  var n = hoja.getLastRow();
  return n > 1 ? hoja.getRange(2, 1, n - 1, cols.length).getValues() : [];
}

/** Mismo ID (reintento), o mismo email y mismo CV en las últimas 24 horas. */
function existe_(hoja, cols, d) {
  var iId = cols.indexOf('ID');
  var iHash = cols.indexOf('Hash CV');
  var iFecha = cols.indexOf('Fecha');
  var iMail = cols.indexOf(d.emailColumn);
  return filas_(hoja, cols).some(function (f) {
    if (f[iId] === d.id) return true;
    return iMail >= 0 && d.email && f[iMail] === d.email && f[iHash] === d.file.sha256
      && Date.now() - new Date(f[iFecha]).getTime() < DUPLICADO_MS;
  });
}

function borrarFila_(hoja, cols, id) {
  var i = filas_(hoja, cols).findIndex(function (f) { return f[cols.indexOf('ID')] === id; });
  if (i >= 0) hoja.deleteRow(i + 2);
}

function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function iguales_(a, b) {
  if (a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// --- Conservación: DESACTIVADA hasta que RR.HH. o Legales confirme el plazo ---

/** Programa la limpieza diaria. Ejecutar a mano una sola vez. */
function activarLimpieza() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'limpiarVencidas') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('limpiarVencidas').timeBased().everyDays(1).atHour(4).create();
}

/** Envía a la papelera los CV vencidos y vacía los datos personales de la fila. */
function limpiarVencidas() {
  var p = PropertiesService.getScriptProperties();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    var hoja = SpreadsheetApp.openById(p.getProperty('CV_SHEET_ID')).getSheets()[0];
    var cols = columnas_(hoja, []);
    var limite = new Date();
    limite.setMonth(limite.getMonth() - MESES_CONSERVACION);
    filas_(hoja, cols).forEach(function (f, i) {
      var fecha = new Date(f[cols.indexOf('Fecha')]);
      if (isNaN(fecha) || fecha >= limite || f[cols.indexOf('Estado')] === 'Eliminada') return;
      try {
        DriveApp.getFileById(f[cols.indexOf('ID archivo')]).setTrashed(true);
      } catch (err) {
        console.error('CV: no se pudo eliminar el archivo ' + f[cols.indexOf('ID')]);
        return;
      }
      var nueva = cols.map(function (c, j) {
        return c === 'Fecha' || c === 'ID' ? f[j] : c === 'Estado' ? 'Eliminada' : '';
      });
      hoja.getRange(i + 2, 1, 1, cols.length).setValues([nueva]);
    });
  } finally {
    lock.releaseLock();
  }
}
