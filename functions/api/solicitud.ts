interface Env {
  BREVO_API_KEY?: string;
  GOOGLE_SHEETS_WEBHOOK_URL?: string; // URL de la aplicación web de Google Apps Script (opcional)
}

// Evita que Google Sheets interprete como fórmula un texto que empiece por = + - @
const aCelda = (v: string): string => (/^[=+\-@]/.test(v) ? `'${v}` : v);

// Tipos de solicitud admitidos (lista cerrada: el valor enviado por el cliente nunca llega tal cual al asunto del email).
const TIPOS: Record<string, string> = {
  socio: 'Pre-reserva Socio Fundador',
  visitante: 'Interés como visitante (pase de día)',
  patrocinador: 'Patrocinio / colaboración',
  duda: 'Consulta'
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Texto de una línea: sin caracteres de control, recortado.
const linea = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, max) : '';

// Texto multilínea: conserva saltos de línea, elimina el resto de caracteres de control.
const texto = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]+/g, ' ').trim().slice(0, max) : '';

function textoConfirmacion(nombre: string, tipo: string): string {
  const firma = '\n\nAtentamente,\nMODO 2\nZaragoza';

  if (tipo === 'socio' || tipo === 'visitante') {
    const partes = [
      `Hola ${nombre},`,
      'Hemos recibido tu pre-reserva en MODO 2.',
      'Es gratuita y sin compromiso: no supone ningún pago, no te obliga a hacerte socio ni a comprar entrada de día, y no bloquea plaza. Solo nos sirve para recoger interés real y estimar cuánta gente quiere venir.',
      'Apertura del parque: próximamente, fecha en confirmación con el Ayuntamiento.'
    ];
    if (tipo === 'socio') {
      partes.push(
        'Las 32 plazas de Socio Fundador (números #04 al #35) se asignan por orden de pago efectivo cuando se abra el plazo oficial de inscripción y pago. Socio Fundador: 50 €/año sin cuota de inscripción, acceso sin coste por sesión y derecho a voto.'
      );
    } else {
      partes.push(
        'Los visitantes acceden con pase o entrada de día, más seguro diario obligatorio únicamente en caso de no tener uno propio que cubra la sesión.'
      );
    }
    partes.push('Nos pondremos en contacto contigo para informarte.');
    return partes.join('\n\n') + firma;
  }

  return `Hola ${nombre},\n\nHemos recibido tu mensaje correctamente. Nos pondremos en contacto contigo a la mayor brevedad.${firma}`;
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;

  let data: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('formato');
    data = parsed as Record<string, unknown>;
  } catch {
    return json({ success: false, error: 'Solicitud no válida' }, 400);
  }

  // Honeypot: si un bot rellena este campo, respondemos "ok" sin procesar nada.
  if (typeof data.web === 'string' && data.web.trim() !== '') return json({ success: true });

  const nombre = linea(data.nombre, 100);
  const email = linea(data.email, 254).toLowerCase();
  const telefono = linea(data.telefono, 30);
  const provincia = linea(data.provincia, 100);
  const info = texto(data.info, 1000);
  const fuente = linea(data.fuente, 60).toLowerCase().replace(/[^a-z0-9/_.\-]/g, '') || 'directo';
  const tipo = typeof data.tipo === 'string' && Object.prototype.hasOwnProperty.call(TIPOS, data.tipo) ? data.tipo : '';

  if (!nombre || !EMAIL_RE.test(email) || !tipo || !data.rgpd) {
    return json({ success: false, error: 'Faltan datos obligatorios o no son válidos' }, 400);
  }

  const apiKey = env.BREVO_API_KEY;
  if (!apiKey) {
    console.error('solicitud: falta la variable BREVO_API_KEY');
    return json({ success: false, error: 'Error procesando solicitud' }, 500);
  }

  const brevo = (ruta: string, cuerpo: unknown) =>
    fetch(`https://api.brevo.com/v3/${ruta}`, {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(cuerpo)
    });

  // 0. Respaldo en hoja de Google Drive (mejor esfuerzo; no bloquea el envío si falla).
  let guardadoEnHoja = false;
  if (env.GOOGLE_SHEETS_WEBHOOK_URL) {
    try {
      const r = await fetch(env.GOOGLE_SHEETS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: new Date().toISOString(),
          tipo: TIPOS[tipo],
          nombre: aCelda(nombre),
          email: aCelda(email),
          telefono: aCelda(telefono),
          provincia: aCelda(provincia),
          fuente: aCelda(fuente),
          info: aCelda(info)
        }),
        signal: AbortSignal.timeout(8000)
      });
      guardadoEnHoja = r.ok;
      if (!r.ok) console.error(`solicitud: Google Sheets respondió ${r.status}`);
    } catch (error) {
      console.error('solicitud: no se pudo guardar en Google Sheets', error);
    }
  }

  // 1. Aviso a Directiva. Es el paso crítico: si falla y la solicitud tampoco está en la hoja, el usuario debe saberlo (y reintentar).
  try {
    const r = await brevo('smtp/email', {
      sender: { email: 'contacto@modo2.es', name: 'Web MODO 2' },
      to: [{ email: 'directiva.m2@gmail.com' }],
      replyTo: { email, name: nombre },
      subject: `Nueva solicitud web: ${TIPOS[tipo]}`,
      textContent:
        `Nueva solicitud recibida (pre-reserva sin compromiso, sin pago):\n\n` +
        `Tipo: ${TIPOS[tipo]}\nNombre: ${nombre}\nEmail: ${email}\nTel: ${telefono || '—'}\n` +
        `Provincia/Localidad: ${provincia || '—'}\nOrigen del enlace: ${fuente}\n\nInfo:\n${info || '—'}`
    });
    if (!r.ok) throw new Error(`Brevo smtp/email ${r.status}: ${await r.text()}`);
  } catch (error) {
    console.error('solicitud: no se pudo avisar a la directiva', error);
    // Si al menos quedó guardada en la hoja, no perdemos la solicitud: seguimos (Brevo se reintenta abajo).
    if (!guardadoEnHoja) return json({ success: false, error: 'Error procesando solicitud' }, 502);
  }

  // 2. Guardar/actualizar contacto en Brevo (mejor esfuerzo: los datos ya están en el email a Directiva).
  //    El atributo FUENTE debe existir en Brevo; si no existe, se reintenta sin él.
  try {
    const base: Record<string, string> = { NOMBRE: nombre, TIPO: tipo };
    if (telefono) base.TELEFONO = telefono;
    if (provincia) base.PROVINCIA = provincia;
    const intento = (attributes: Record<string, string>) =>
      brevo('contacts', { email, attributes, updateEnabled: true });
    let r = await intento({ ...base, FUENTE: fuente });
    if (!r.ok) r = await intento(base);
    if (!r.ok) console.error(`solicitud: contacto no guardado en Brevo (${r.status}): ${await r.text()}`);
  } catch (error) {
    console.error('solicitud: error guardando contacto en Brevo', error);
  }

  // 3. Email de confirmación al usuario (mejor esfuerzo).
  try {
    const r = await brevo('smtp/email', {
      sender: { email: 'contacto@modo2.es', name: 'MODO 2' },
      to: [{ email, name: nombre }],
      subject: 'Confirmación de solicitud - MODO 2',
      textContent: textoConfirmacion(nombre, tipo)
    });
    if (!r.ok) console.error(`solicitud: confirmación no enviada (${r.status}): ${await r.text()}`);
  } catch (error) {
    console.error('solicitud: error enviando confirmación', error);
  }

  return json({ success: true });
}
