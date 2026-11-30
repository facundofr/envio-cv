// Emulador mínimo de Google para ejecutar el Code.gs real en las pruebas. Nunca se usa en el sitio.
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function createGoogle() {
  const props = new Map();
  const files = new Map();
  const rows = []; // rows[0] = encabezados
  const g = { props, files, rows, failWrite: null, formulas: 0, locked: false };

  // Como Sheets: un apóstrofo inicial fuerza texto; "=" o "+" iniciales se evalúan como fórmula.
  const store = (v) => {
    if (typeof v !== 'string') return v;
    if (v.startsWith("'")) return v.slice(1);
    if (/^[=+]/.test(v)) { g.formulas += 1; return '#FORMULA'; }
    return v;
  };
  const sheet = {
    getLastRow: () => rows.length,
    getLastColumn: () => Math.max(0, ...rows.map((r) => r.length)),
    setFrozenRows() {},
    deleteRow: (n) => rows.splice(n - 1, 1),
    getRange: (r, c, h = 1, w = 1) => ({
      getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? '')),
      getValue: () => rows[r - 1]?.[c - 1] ?? '',
      setValues(vals) {
        if (r > 1 && g.failWrite === 'before') throw new Error('fallo simulado');
        vals.forEach((line, i) => {
          rows[r - 1 + i] ??= [];
          line.forEach((v, j) => { rows[r - 1 + i][c - 1 + j] = store(v); });
        });
        if (r > 1 && g.failWrite === 'after') throw new Error('fallo simulado');
      },
    }),
  };
  const folder = {
    getId: () => 'carpeta',
    getUrl: () => 'https://drive.google.com/carpeta',
    createFile(blob) {
      const id = `file-${randomUUID()}`;
      const file = { ...blob, trashed: false, getId: () => id, getUrl: () => `https://drive.google.com/file/d/${id}`, setTrashed(v) { file.trashed = v; } };
      files.set(id, file);
      return file;
    },
  };
  const ctx = vm.createContext({
    console: { error() {} },
    Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
    DriveApp: { createFolder: () => folder, getFolderById: () => folder, getFileById: (id) => { if (!files.has(id)) throw new Error('no existe'); return files.get(id); } },
    SpreadsheetApp: { create: () => ({ getId: () => 'planilla', setSpreadsheetTimeZone() {} }), openById: () => ({ getUrl: () => 'https://docs.google.com/planilla', getSheets: () => [sheet] }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => !g.locked, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    Utilities: {
      Charset: { UTF_8: 'utf8' },
      getUuid: randomUUID,
      // Apps Script devuelve bytes con signo.
      computeHmacSha256Signature: (v, k) => [...new Int8Array(createHmac('sha256', k).update(v, 'utf8').digest())],
      base64Decode: (s) => Buffer.from(s, 'base64'),
      newBlob: (bytes, mime, name) => ({ bytes, mime, name }),
    },
  });
  vm.runInContext(readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  ctx.instalar();
  g.post = (text) => JSON.parse(ctx.doPost({ postData: { contents: text } }));
  g.clean = () => ctx.limpiarVencidas();
  g.secret = props.get('CV_HMAC_SECRET');
  g.records = () => rows.slice(1).map((r) => Object.fromEntries(rows[0].map((h, i) => [h, r[i]])));
  g.liveFiles = () => [...files.values()].filter((f) => !f.trashed);
  return g;
}

/** PDF mínimo con objetos adicionales opcionales. */
export const makePdf = (extra = '') =>
  Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n${extra}\ntrailer<</Root 1 0 R>>\n%%EOF\n`, 'latin1');

export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
