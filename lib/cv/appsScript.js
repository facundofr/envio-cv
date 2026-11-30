// Solo servidor. Único punto de contacto con Google.
import { createHmac } from 'node:crypto';

// ASCII puro: la firma no depende de cómo se decodifique el texto del otro lado.
const toAsciiJson = (value) =>
  JSON.stringify(value).replace(/[^ -~]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

const envConfig = () => ({ url: process.env.CV_APPS_SCRIPT_URL, secret: process.env.CV_HMAC_SECRET });

export const isConfigured = () => Boolean(envConfig().url && envConfig().secret);

async function callScript(message, { url, secret }) {
  const payload = toAsciiJson(message);
  const ts = Date.now();
  const sig = createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');
  let text;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ts, sig, payload }),
      signal: AbortSignal.timeout(55_000),
    });
    text = await res.text();
  } catch {
    return { ok: false, code: 'SIN_RESPUESTA' };
  }
  // Apps Script responde 200 aun con errores: solo vale ok === true con el mismo ID.
  try {
    const body = JSON.parse(text);
    if (body?.ok === true && body.id === message.id) return body;
    return { ok: false, code: String(body?.code ?? 'RESPUESTA_INVALIDA').slice(0, 40) };
  } catch {
    return { ok: false, code: 'RESPUESTA_INVALIDA' };
  }
}

export async function saveApplication(application) {
  const { ok, code } = await callScript(application, envConfig());
  return ok ? { ok } : { ok, code };
}

/** Comprueba URL, firma y acceso a la planilla y la carpeta, sin guardar nada. */
export const checkConnection = (config) => callScript({ id: 'prueba', prueba: true }, config);
