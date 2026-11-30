import { CONSENT_VERSION, DATA_FIELDS } from '../../lib/cv/fields.js';
import { validateAll } from '../../lib/cv/validation.js';
import { inspectFile } from '../../lib/cv/inspectFile.js';
import { clientIp, isLimited } from '../../lib/cv/rateLimit.js';
import { isConfigured, saveApplication } from '../../lib/cv/appsScript.js';

// 10 MB en base64 ocupan unos 13,3 MB.
export const config = { api: { bodyParser: { sizeLimit: '14mb' } }, maxDuration: 60 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MIN_FILL_MS = 3000;
const EMAIL_LABEL = DATA_FIELDS.find((f) => f.type === 'email').label;

function sameOrigin(req) {
  const { origin } = req.headers;
  if (!origin) return false;
  const extra = (process.env.CV_ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (extra.includes(origin)) return true;
  try {
    const hosts = [req.headers.host, req.headers['x-forwarded-host']].filter(Boolean);
    return hosts.includes(new URL(origin).host);
  } catch {
    return false;
  }
}

const slug = (text) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status, message, errors) => res.status(status).json({ ok: false, message, ...(errors && { errors }) });

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(405, 'Método no permitido');
  }
  if (!sameOrigin(req)) return fail(403, 'Origen no permitido');
  if (!req.headers['content-type']?.startsWith('application/json')) return fail(415, 'Formato no admitido');
  if (isLimited(clientIp(req))) {
    return fail(429, 'Recibimos varios envíos desde tu conexión. Probá de nuevo en 15 minutos');
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'Los datos no son válidos');
  const { id, data: input, file, consent, website, elapsedMs } = body;

  // Un bot recibe error, nunca un éxito falso: si fuera una persona, perdería su postulación.
  if (website || !(elapsedMs >= MIN_FILL_MS)) {
    return fail(400, 'No pudimos validar el envío. Esperá unos segundos y probá de nuevo');
  }
  if (typeof id !== 'string' || !UUID.test(id)) return fail(400, 'Los datos no son válidos');

  const { data, errors } = validateAll(input);
  if (consent !== true) errors.consent = 'Necesitamos tu consentimiento para recibir la postulación';
  const cv = inspectFile(file && typeof file === 'object' ? file : {});
  if (!cv.ok) errors.cv = cv.message;
  if (Object.keys(errors).length) return fail(422, 'Revisá los campos marcados', errors);

  if (!isConfigured()) {
    console.error(`[cv] ${id} SIN_CONFIGURAR`);
    return fail(503, 'El envío de postulaciones no está disponible en este momento');
  }

  const person = slug(data.nombre) || 'postulante';
  const result = await saveApplication({
    id,
    email: data.email ?? '',
    emailColumn: EMAIL_LABEL,
    fields: DATA_FIELDS.map((f) => [f.label, data[f.name]]),
    consent: { version: CONSENT_VERSION, at: new Date().toISOString() },
    // El nombre lo arma el servidor; el original del usuario no se usa.
    file: { name: `CV_${person}_${id.slice(0, 8)}.pdf`, mime: 'application/pdf', sha256: cv.sha256, base64: cv.base64 },
  });

  if (!result.ok) {
    console.error(`[cv] ${id} ${result.code}`);
    return fail(502, 'No pudimos registrar tu postulación. Tus datos siguen cargados: probá de nuevo');
  }
  return res.status(200).json({ ok: true });
}
