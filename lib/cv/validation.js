// Validaciones compartidas por navegador y servidor.
import { DATA_FIELDS, FILE_RULES } from './fields.js';

const EMAIL = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$/i;
const CONTROL = /(?!\n)[\p{Cc}\p{Cf}]/gu;

/** Devuelve el teléfono argentino como +54 y 10 dígitos, o null si no es válido. */
export function normalizePhone(value) {
  const text = String(value ?? '').trim();
  if (!/^[+\d\s().-]+$/.test(text)) return null;
  let d = text.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length > 10 && d.startsWith('54')) d = d.slice(2);
  if (d.length > 10 && d.startsWith('9')) d = d.slice(1);
  if (d.startsWith('0')) d = d.slice(1);
  // Forma local de celular: código de área + 15 + número
  if (d.length === 12) {
    const lengths = d.startsWith('11') ? [2] : [3, 4];
    const area = lengths.find((n) => d.slice(n, n + 2) === '15');
    if (area) d = d.slice(0, area) + d.slice(area + 2);
  }
  return /^(11|2\d|3\d)\d{8}$/.test(d) ? `+54${d}` : null;
}

export function isEmail(value) {
  const local = value.split('@')[0];
  return EMAIL.test(value) && !local.startsWith('.') && !local.endsWith('.') && !value.includes('..');
}

export function cleanText(value, multiline) {
  let text = String(value ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(CONTROL, ' ');
  if (!multiline) text = text.replace(/\s+/g, ' ');
  return text.trim();
}

/** Mensaje de error del campo, o true si es válido. */
export function validateField(field, raw) {
  if (raw != null && typeof raw !== 'string') return 'El valor no es válido';
  const value = cleanText(raw, field.type === 'textarea');
  if (!value) return field.required ? 'El campo es obligatorio' : true;
  if (value.length > field.max) return `Máximo ${field.max} caracteres`;
  if (field.type === 'email' && !isEmail(value)) return 'Ingresá un email válido. Ejemplo: nombre@correo.com';
  if (field.type === 'tel' && !normalizePhone(value)) return 'Ingresá un teléfono válido con código de área';
  if (field.type === 'select' && !field.options.includes(value)) return 'Elegí una opción de la lista';
  return true;
}

/** Valida y normaliza todos los campos. Ignora claves desconocidas. */
export function validateAll(input, fields = DATA_FIELDS) {
  const data = {};
  const errors = {};
  for (const field of fields) {
    const raw = input && typeof input === 'object' && Object.hasOwn(input, field.name) ? input[field.name] : '';
    const result = validateField(field, raw);
    if (result !== true) {
      errors[field.name] = result;
      continue;
    }
    const value = cleanText(raw, field.type === 'textarea');
    if (field.type === 'tel') data[field.name] = value ? normalizePhone(value) : '';
    else data[field.name] = field.type === 'email' ? value.toLowerCase() : value;
  }
  return { data, errors };
}

/** Control rápido en el navegador. El servidor inspecciona el contenido real. */
export function validateFileMeta(file) {
  if (!file) return 'Adjuntá tu CV';
  if (!/\.pdf$/i.test(file.name)) return 'El archivo tiene que ser PDF';
  if (file.size === 0) return 'El archivo está vacío';
  if (file.size > FILE_RULES.maxBytes) return `El archivo supera los ${FILE_RULES.maxLabel}`;
  return true;
}
