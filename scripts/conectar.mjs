// Guarda la conexión con Google en .env.local, solo si la comprobación real funciona.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { checkConnection } from '../lib/cv/appsScript.js';

const ENV = new URL('../.env.local', import.meta.url);
const HELP = {
  SIN_RESPUESTA: 'No hubo respuesta. Revisá la conexión a internet y la URL.',
  RESPUESTA_INVALIDA: 'Google no devolvió la respuesta esperada. En la implementación, el acceso tiene que ser "Cualquier persona" (no "con cuenta de Google") y "Ejecutar como" tiene que ser "Yo".',
  FIRMA_INVALIDA: 'El secreto no coincide. Copialo de Configuración del proyecto → Propiedades del script → CV_HMAC_SECRET.',
  FIRMA_VENCIDA: 'La hora de esta computadora está mal. Sincronizala y probá de nuevo.',
  SIN_INSTALAR: 'Falta ejecutar la función "instalar" en Apps Script.',
  ERROR_INTERNO: 'El script respondió, pero no pudo abrir la planilla o la carpeta. Ejecutá "instalar" y aceptá los permisos. Si cambiaste Code.gs, implementá una versión nueva.',
};

// Línea por línea: así no se pierde la segunda si se pegan las dos juntas.
const rl = createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator]();
const ask = async (text) => {
  process.stdout.write(text);
  return ((await lines.next()).value ?? '').trim();
};
const url = await ask('URL de la aplicación web (termina en /exec): ');
const secret = await ask('Secreto (CV_HMAC_SECRET): ');
rl.close();

async function connect() {
  if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(url)) {
    throw new Error('La URL no es válida. Tiene que empezar con https://script.google.com/ y terminar en /exec (no en /dev).');
  }
  if (!/^[0-9a-f]{64}$/.test(secret)) throw new Error('El secreto no es válido: son 64 letras y números.');

  console.log('\nComprobando la conexión con Google…');
  const result = await checkConnection({ url, secret });
  if (!result.ok) throw new Error(`No se guardó nada. ${HELP[result.code] ?? ''} (${result.code})`);

  const keep = existsSync(ENV)
    ? readFileSync(ENV, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !/^\s*(CV_APPS_SCRIPT_URL|CV_HMAC_SECRET)\s*=/.test(l))
    : [];
  writeFileSync(ENV, `${[...keep, `CV_APPS_SCRIPT_URL=${url}`, `CV_HMAC_SECRET=${secret}`].join('\n')}\n`);
  console.log(`\nConectado. La configuración quedó en .env.local (no compartir ese archivo).
Planilla: ${result.planilla}
Carpeta:  ${result.carpeta}

Reiniciá el sitio y enviá una postulación de prueba.`);
}

// Sin process.exit: en Windows, cortar con conexiones abiertas hace fallar a Node.
await connect().catch((err) => {
  console.error(`\n${err.message}`);
  process.exitCode = 1;
});
