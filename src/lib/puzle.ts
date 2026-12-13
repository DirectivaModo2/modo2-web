// Puzle deslizante anti-bots sin estado en servidor.
// El servidor elige la posición del hueco y la firma con HMAC; al enviar el formulario recalcula la firma
// y comprueba que la pieza quedó encajada y que el arrastre tiene forma y tiempo humanos.
// Coordenadas en milésimas (0–1000) del ancho/alto de la imagen, para que valga en cualquier tamaño de pantalla.

export const PUZLE_TTL_MS = 10 * 60 * 1000; // el puzle caduca a los 10 minutos
export const PUZLE_EDAD_MIN_MS = 3000; // no se acepta un puzle resuelto antes de 3 s desde que se emitió
export const PUZLE_TOLERANCIA = 30; // milésimas de margen al encajar la pieza
export const PUZLE_ARRASTRE_MIN_MS = 250;
export const PUZLE_ARRASTRE_MAX_MS = 60000;
export const PUZLE_MUESTRAS_MIN = 6;

export interface PuzleEmitido {
  x: number;
  y: number;
  exp: number;
  token: string;
}

const enc = new TextEncoder();

async function firma(secreto: string, texto: string): Promise<string> {
  const clave = await crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', clave, enc.encode(texto)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function crearPuzle(secreto: string): Promise<PuzleEmitido> {
  const r = new Uint32Array(2);
  crypto.getRandomValues(r);
  const x = 300 + (r[0] % 501); // hueco entre el 30 % y el 80 % del ancho
  const y = 80 + (r[1] % 521); // y entre el 8 % y el 60 % del alto
  const exp = Date.now() + PUZLE_TTL_MS;
  return { x, y, exp, token: await firma(secreto, `${x}.${y}.${exp}`) };
}

const entero = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) ? v : null);

// Devuelve true solo si el token es auténtico, no ha caducado y el arrastre es plausible.
export async function verificarPuzle(secreto: string, datos: unknown): Promise<boolean> {
  if (!datos || typeof datos !== 'object') return false;
  const d = datos as Record<string, unknown>;
  const x = entero(d.x), y = entero(d.y), exp = entero(d.exp), px = entero(d.px), ms = entero(d.ms), n = entero(d.n);
  if (x === null || y === null || exp === null || px === null || ms === null || n === null) return false;
  if (typeof d.token !== 'string') return false;

  if (!iguales(d.token, await firma(secreto, `${x}.${y}.${exp}`))) return false; // no lo emitió este servidor
  const ahora = Date.now();
  if (exp < ahora) return false; // caducado
  if (ahora - (exp - PUZLE_TTL_MS) < PUZLE_EDAD_MIN_MS) return false; // demasiado rápido
  if (Math.abs(px - x) > PUZLE_TOLERANCIA) return false; // la pieza no encaja
  if (ms < PUZLE_ARRASTRE_MIN_MS || ms > PUZLE_ARRASTRE_MAX_MS) return false; // arrastre instantáneo o eterno
  if (n < PUZLE_MUESTRAS_MIN || n > 5000) return false; // un salto directo no es un arrastre
  return true;
}
