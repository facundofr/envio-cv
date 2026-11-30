// Solo servidor. Inspecciona el contenido real del archivo. No reemplaza a un antivirus.
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { FILE_RULES } from './fields.js';

const reject = (message) => ({ ok: false, message });
const FORBIDDEN = /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|GoToE|ImportData|SubmitForm)(?![A-Za-z0-9])/;
const UNVERIFIED = 'El PDF no se pudo verificar. Probá exportarlo nuevamente';

// En PDF un nombre puede escribirse con escapes: /J#61vaScript
const decodeNames = (text) => text.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

function inspectPdf(buf) {
  const text = buf.toString('latin1');
  if (!text.startsWith('%PDF-')) return 'El archivo no es un PDF válido';
  if (!text.slice(-2048).includes('%%EOF')) return 'El PDF está incompleto o dañado';

  // Se separan los streams: sus bytes comprimidos darían falsos positivos.
  let outside = '';
  let pos = 0;
  let inflated = 0;
  const marker = /stream\r?\n/g;
  let m;
  while ((m = marker.exec(text))) {
    if (text.slice(m.index - 3, m.index) === 'end') continue;
    const start = m.index + m[0].length;
    const end = text.indexOf('endstream', start);
    if (end < 0) break;
    const before = text.slice(pos, m.index);
    outside += before;
    if (/\/ObjStm/.test(decodeNames(before.slice(-1000)))) {
      // Los objetos también pueden venir comprimidos: se descomprimen con tope.
      try {
        const out = inflateSync(buf.subarray(start, end), { maxOutputLength: 8 * 1024 * 1024 });
        inflated += out.length;
        if (inflated > 32 * 1024 * 1024) return UNVERIFIED;
        outside += ` ${out.toString('latin1')} `;
      } catch {
        // Cifrado o dañado: en ambos casos no se puede revisar.
        return /\/Encrypt(?![A-Za-z0-9])/.test(text) ? 'El PDF está protegido. Subilo sin contraseña' : UNVERIFIED;
      }
    }
    pos = end;
    marker.lastIndex = end + 'endstream'.length;
  }
  outside = decodeNames(outside + text.slice(pos));

  if (/\/Encrypt(?![A-Za-z0-9])/.test(outside)) return 'El PDF está protegido. Subilo sin contraseña';
  if (FORBIDDEN.test(outside)) return 'El PDF tiene contenido activo o adjuntos. Exportalo nuevamente como PDF simple';
  return null;
}

export function inspectFile({ name, base64 }) {
  if (typeof name !== 'string' || typeof base64 !== 'string' || !base64) return reject('Adjuntá tu CV');
  if (base64.length > Math.ceil(FILE_RULES.maxBytes / 3) * 4) return reject(`El archivo supera los ${FILE_RULES.maxLabel}`);
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return reject('El archivo no se pudo leer');

  if (!/\.pdf$/i.test(name)) return reject('El archivo tiene que ser PDF');

  const buf = Buffer.from(base64, 'base64');
  if (buf.length > FILE_RULES.maxBytes) return reject(`El archivo supera los ${FILE_RULES.maxLabel}`);
  const problem = inspectPdf(buf);
  if (problem) return reject(problem);

  return {
    ok: true,
    base64,
    sha256: createHash('sha256').update(buf).digest('hex'),
  };
}
