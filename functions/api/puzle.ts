import { crearPuzle } from '../../src/lib/puzle';

interface Env {
  PUZLE_SECRET?: string; // opcional: si no existe se usa BREVO_API_KEY como clave de firma
  BREVO_API_KEY?: string;
}

// Entrega un puzle nuevo: posición del hueco (en milésimas) y su firma. Nunca se cachea.
export async function onRequestGet(context: { env: Env }) {
  const secreto = context.env.PUZLE_SECRET || context.env.BREVO_API_KEY;
  if (!secreto) {
    console.error('puzle: falta PUZLE_SECRET o BREVO_API_KEY');
    return new Response(JSON.stringify({ error: 'No disponible' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
  return new Response(JSON.stringify(await crearPuzle(secreto)), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
