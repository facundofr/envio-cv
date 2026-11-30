// Límite por IP en memoria. Con varios procesos de Node, el límite es por proceso.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_HITS = 10;
const MAX_KEYS = 5000;
const hits = new Map();

export function clientIp(req) {
  // Solo se confía en la última IP: es la que agrega el proxy propio.
  if (process.env.CV_TRUST_PROXY === '1') {
    const last = String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim();
    if (last) return last;
  }
  return req.socket?.remoteAddress ?? 'desconocida';
}

export function isLimited(ip, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) return true;
  recent.push(now);
  hits.delete(ip);
  hits.set(ip, recent);
  if (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value);
  return false;
}
