import assert from 'node:assert/strict';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { deflateSync } from 'node:zlib';
import { DATA_FIELDS, FIELDS, FILE_RULES } from '../lib/cv/fields.js';
import { checkConnection } from '../lib/cv/appsScript.js';
import { inspectFile } from '../lib/cv/inspectFile.js';
import { clientIp, isLimited } from '../lib/cv/rateLimit.js';
import { cleanText, isEmail, normalizePhone, validateAll } from '../lib/cv/validation.js';
import { createGoogle, makePdf, PNG } from './helpers/googleFake.js';

const OK = { nombre: 'Ana Pérez', email: 'ana@example.com', telefono: '11 2345 6789', zona: 'Colegiales (CABA)', puesto: 'Enfermería', formacion: 'Terciario graduado', situacion: 'x', origen: 'x', comentarios: '' };
for (const f of DATA_FIELDS) if (f.type === 'select') OK[f.name] = f.options.includes(OK[f.name]) ? OK[f.name] : f.options[0];

test('teléfonos válidos se normalizan', () => {
  for (const v of ['1123456789', '11 2345-6789', '(011) 2345 6789', '+54 9 11 2345 6789', '5491123456789', '0054 11 2345 6789', '11 15 2345 6789', '011 15 2345 6789']) {
    assert.equal(normalizePhone(v), '+541123456789', v);
  }
  assert.equal(normalizePhone('0341 15 456 7890'), '+543414567890');
  assert.equal(normalizePhone('02966 15 45 6789'), '+542966456789');
});

test('teléfonos inválidos se rechazan', () => {
  for (const v of ['', '123', '4556 4848', 'abc', '11 2345 678', '11 2345 67890', '9912345678', '=1+1', '11-2345-6789 int 2']) {
    assert.equal(normalizePhone(v), null, v);
  }
});

test('emails', () => {
  for (const v of ['a@b.com', 'ana.perez+cv@mail.example.com.ar']) assert.ok(isEmail(v), v);
  for (const v of ['a', 'a@b', '@b.com', 'a@b..com', 'a..b@c.com', '.a@b.com', 'a@-b.com', 'a b@c.com', 'a@b.com,c@d.com']) assert.ok(!isEmail(v), v);
});

test('la limpieza conserva dígitos, acentos y saltos de línea', () => {
  assert.equal(cleanText('Año 2009 ABCDEF 0123456789 ñandú'), 'Año 2009 ABCDEF 0123456789 ñandú');
  assert.equal(cleanText('uno\r\ndos', true), 'uno\ndos');
  assert.equal(cleanText(`a${String.fromCharCode(0)}b${String.fromCharCode(0x202e)}c`), 'a b c');
});

test('cada campo obligatorio y su largo máximo', () => {
  assert.deepEqual(validateAll(OK).errors, {});
  assert.equal(validateAll(OK).data.puesto, 'Enfermería');
  for (const f of DATA_FIELDS) {
    const { errors } = validateAll({ ...OK, [f.name]: '   ' });
    assert.equal(Boolean(errors[f.name]), f.required, f.name);
    assert.ok(validateAll({ ...OK, [f.name]: 'x'.repeat(f.max + 1) }).errors[f.name], f.name);
    assert.ok(validateAll({ ...OK, [f.name]: { a: 1 } }).errors[f.name], f.name);
  }
  assert.ok(!('extra' in validateAll({ ...OK, extra: 'x' }).data));
  assert.equal(Object.keys(validateAll(null).errors).length, 8);
});

const check = (name, buf) => inspectFile({ name, base64: buf.toString('base64') });
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 4, 0, 0, 0xff, 0xda, 0, 4, 0, 0]), Buffer.alloc(100, 1), Buffer.from([0xff, 0xd9])]);

test('archivos válidos', () => {
  for (const [n, b] of [['cv.pdf', makePdf()], ['CV.PDF', makePdf()], ['../../x.pdf', makePdf()]]) {
    const r = check(n, b);
    assert.ok(r.ok, `${n}: ${r.message}`);
    assert.equal(r.sha256, createHash('sha256').update(b).digest('hex'));
  }
});

test('tamaño: 10 MB exactos sí, un byte más no', () => {
  const sized = (n) => { const base = makePdf(); return Buffer.concat([base.subarray(0, 9), Buffer.alloc(n - base.length, 32), base.subarray(9)]); };
  assert.equal(sized(FILE_RULES.maxBytes).length, FILE_RULES.maxBytes);
  assert.ok(check('a.pdf', sized(FILE_RULES.maxBytes)).ok);
  assert.ok(!check('a.pdf', sized(FILE_RULES.maxBytes + 1)).ok);
});

test('contenido falso o extensión no permitida', () => {
  const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(500)]);
  for (const [n, b] of [['a.pdf', exe], ['a.png', exe], ['a.jpg', exe], ['a.exe', makePdf()], ['a.pdf.exe', makePdf()], ['a.docx', makePdf()], ['cv.png', PNG], ['cv.jpg', jpg], ['cv.jpg', makePdf()], ['pdf', makePdf()], ['pdf.svg', makePdf()], ['a.pdf', PNG], ['a.png', makePdf()], ['a.pdf', Buffer.alloc(0)], ['a.pdf', Buffer.from('%PDF-1.4 cortado')]]) {
    assert.ok(!check(n, b).ok, n);
  }
  assert.ok(!inspectFile({ name: 'a.pdf', base64: '****' }).ok);
  assert.ok(!inspectFile({}).ok);
});

test('PDF con contenido activo, también escapado o comprimido', () => {
  const objStm = (inner) => {
    const z = deflateSync(Buffer.from(inner));
    return `5 0 obj<</Type/ObjStm/Filter/FlateDecode/Length ${z.length}>>stream\n${z.toString('latin1')}\nendstream endobj`;
  };
  for (const extra of ['3 0 obj<</S/JavaScript/JS(app.alert(1))>>endobj', '3 0 obj<</S/J#61vaScript>>endobj', '3 0 obj<</S/Launch>>endobj', '3 0 obj<</Names<</EmbeddedFiles 4 0 R>>>>endobj', objStm('<</S/JavaScript>>'), 'trailer<</Encrypt 9 0 R>>']) {
    assert.ok(!check('a.pdf', makePdf(extra)).ok, extra.slice(0, 40));
  }
  assert.ok(check('a.pdf', makePdf(objStm('<</Type/Page>>'))).ok);
  // Bytes de imagen que contienen "/JS " por azar no son contenido activo.
  assert.ok(check('a.pdf', makePdf('4 0 obj<</Length 9>>stream\nab/JS cd\nendstream endobj')).ok);
});

test('límite por IP e IP del proxy', () => {
  for (let i = 0; i < 10; i += 1) assert.equal(isLimited('1.1.1.1', 1000), false);
  assert.equal(isLimited('1.1.1.1', 1000), true);
  assert.equal(isLimited('2.2.2.2', 1000), false);
  assert.equal(isLimited('1.1.1.1', 1000 + 16 * 60 * 1000), false);
  const req = { headers: { 'x-forwarded-for': '9.9.9.9, 5.5.5.5' }, socket: { remoteAddress: '127.0.0.1' } };
  assert.equal(clientIp(req), '127.0.0.1');
  process.env.CV_TRUST_PROXY = '1';
  assert.equal(clientIp(req), '5.5.5.5');
  delete process.env.CV_TRUST_PROXY;
});

test('campos según el Google Forms: orden, obligatoriedad y opciones', () => {
  assert.deepEqual(FIELDS.map((f) => f.label + (f.required ? '*' : '')), [
    'Nombre completo*', 'Correo electrónico*', 'Teléfono de contacto*', 'Zona de residencia*', 'Puesto/s de interés*',
    'Formación académica*', '¿Cual es tu situación laboral actual?*', 'Adjunte su CV*', '¿Cómo llegaste a nosotros?*',
    'Comentarios y/o observaciones',
  ]);
  const options = (n) => FIELDS.find((f) => f.name === n).options;
  assert.equal(options('puesto').length, 53);
  assert.equal(new Set(options('puesto')).size, 53);
  assert.equal(options('formacion').length, 9);
  // Posiciones medidas en la barra de scroll de las capturas .
  assert.equal(options('zona').length, 176);
  const zonas = options('zona');
  assert.equal(new Set(zonas).size, zonas.length);
  for (const [i, name] of [[0, '9 de Abril'], [12, 'Belgrano'], [25, 'Carapachay'], [39, 'Crucecita'], [54, 'Florencio Varela Centro'], [69, 'Hurlingham Centro'], [83, 'La Unión'], [97, 'Mataderos'], [111, 'Piñeyro'], [126, 'Sáenz Peña'], [140, 'Sourigues'], [153, 'Villa Bosch']]) {
    assert.ok(zonas[i].startsWith(`${name} (`), `${i}: ${zonas[i]}`);
  }
  assert.equal(zonas.at(-1), 'William C. Morris (Hurlingham)');
  for (const z of zonas) assert.deepEqual(validateAll({ ...OK, zona: z }).errors, {}, z);
  for (const o of options('puesto')) assert.deepEqual(validateAll({ ...OK, puesto: o }).errors, {}, o);
  for (const bad of ['Presidente', 'arquitecto', '=1+1']) assert.ok(validateAll({ ...OK, puesto: bad }).errors.puesto, bad);
});

const pending = FIELDS.filter((f) => f.pending).map((f) => f.label);
if (pending.length) test.todo(`faltan las opciones de: ${pending.join(', ')}`);

// --- Apps Script (Code.gs real sobre un emulador) ---
const application = (over = {}) => ({
  id: randomUUID(),
  email: 'ana@example.com',
  emailColumn: 'Correo electrónico',
  fields: DATA_FIELDS.map((f) => [f.label, f.name === 'telefono' ? '+541123456789' : OK[f.name]]),
  consent: { version: 'v1', at: '2026-11-30T00:00:00Z' },
  file: { name: 'CV_x.pdf', mime: 'application/pdf', sha256: createHash('sha256').update(makePdf()).digest('hex'), base64: makePdf().toString('base64') },
  ...over,
});
const sign = (g, app, { ts = Date.now(), secret = g.secret } = {}) => {
  const payload = JSON.stringify(app);
  return JSON.stringify({ ts, payload, sig: createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex') });
};

test('guarda fila y archivo asociados, y los bytes coinciden', () => {
  const g = createGoogle();
  const app = application();
  assert.deepEqual(g.post(sign(g, app)), { ok: true, id: app.id });
  const [r] = g.records();
  const file = g.files.get(r['ID archivo']);
  assert.equal(createHash('sha256').update(file.bytes).digest('hex'), r['Hash CV']);
  assert.equal(r.ID, app.id);
  assert.equal(r['Teléfono de contacto'], '+541123456789');
  assert.equal(r['Nombre completo'], 'Ana Pérez');
});

test('no ejecuta fórmulas', () => {
  const g = createGoogle();
  g.post(sign(g, application({ fields: [['Nombre', '=IMPORTXML("http://x")'], ['Correo electrónico', '+1+1'], ['Puesto', '@x']] })));
  assert.equal(g.formulas, 0);
  assert.equal(g.records()[0].Nombre, '=IMPORTXML("http://x")');
});

test('firma inválida, vencida, alterada o pedido mal formado no guardan nada', () => {
  const g = createGoogle();
  const app = application();
  assert.equal(g.post(sign(g, app, { secret: 'otro' })).code, 'FIRMA_INVALIDA');
  assert.equal(g.post(sign(g, app, { ts: Date.now() - 6 * 60 * 1000 })).code, 'FIRMA_VENCIDA');
  const altered = JSON.parse(sign(g, app));
  altered.payload = altered.payload.replace('Ana', 'Eva');
  assert.equal(g.post(JSON.stringify(altered)).code, 'FIRMA_INVALIDA');
  for (const bad of ['', 'null', '{}', 'x', '[]']) assert.equal(g.post(bad).ok, false);
  assert.equal(g.records().length, 0);
  assert.equal(g.files.size, 0);
});

test('reintento y postulación repetida no duplican', () => {
  const g = createGoogle();
  const app = application();
  g.post(sign(g, app));
  assert.equal(g.post(sign(g, app)).duplicado, true);
  assert.equal(g.post(sign(g, application())).duplicado, true);
  assert.equal(g.records().length, 1);
  assert.equal(g.liveFiles().length, 1);
  g.post(sign(g, application({ email: 'otra@example.com', fields: [['Correo electrónico', 'otra@example.com']] })));
  assert.equal(g.records().length, 2);
});

test('si falla la planilla, antes o después de escribir, no queda nada a medias', () => {
  for (const when of ['before', 'after']) {
    const g = createGoogle();
    g.failWrite = when;
    const app = application();
    assert.equal(g.post(sign(g, app)).code, 'NO_GUARDADO');
    assert.equal(g.records().length, 0, when);
    assert.equal(g.liveFiles().length, 0, when);
    g.failWrite = null;
    assert.equal(g.post(sign(g, app)).ok, true);
  }
});

test('ocupado devuelve error', () => {
  const g = createGoogle();
  g.locked = true;
  assert.equal(g.post(sign(g, application())).code, 'OCUPADO');
});

test('limpieza: elimina solo lo vencido', () => {
  const g = createGoogle();
  g.post(sign(g, application()));
  g.post(sign(g, application({ email: 'b@example.com', fields: [['Correo electrónico', 'b@example.com']] })));
  g.rows[1][0] = new Date(Date.now() - 400 * 24 * 3600 * 1000);
  g.clean();
  const [old, recent] = g.records();
  assert.equal(old.Estado, 'Eliminada');
  assert.equal(old['Nombre completo'], '');
  assert.equal(recent.Estado, 'Nueva');
  assert.equal(g.liveFiles().length, 1);
});

test('prueba de conexión: comprueba todo y no guarda nada', async () => {
  const g = createGoogle();
  let reply = (body) => JSON.stringify(g.post(body));
  const server = http.createServer((req, res) => {
    if (req.method === 'GET') { res.end(decodeURIComponent(req.url.slice(1))); return; }
    let body = '';
    req.on('data', (c) => { body += c; });
    // Como Apps Script: responde con una redirección.
    req.on('end', () => { res.writeHead(302, { location: `/${encodeURIComponent(reply(body))}` }); res.end(); });
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const url = `http://127.0.0.1:${server.address().port}/exec`;
  try {
    const ok = await checkConnection({ url, secret: g.secret });
    assert.equal(ok.ok, true);
    assert.match(ok.planilla, /^https/);
    assert.equal((await checkConnection({ url, secret: 'otro' })).code, 'FIRMA_INVALIDA');
    reply = () => '<html>Iniciar sesión</html>';
    assert.equal((await checkConnection({ url, secret: g.secret })).code, 'RESPUESTA_INVALIDA');
    reply = () => '{"ok":true}';
    assert.equal((await checkConnection({ url, secret: g.secret })).code, 'RESPUESTA_INVALIDA');
    assert.equal(g.records().length, 0);
    assert.equal(g.files.size, 0);
  } finally {
    server.close();
    server.closeAllConnections();
  }
  assert.equal((await checkConnection({ url, secret: g.secret })).code, 'SIN_RESPUESTA');
});
