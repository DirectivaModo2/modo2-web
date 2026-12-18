import { validarNombre, validarEmail, validarTelefono, esDesechable } from '../../src/lib/validacion';
import { verificarPuzle } from '../../src/lib/puzle';

interface Env {
  BREVO_API_KEY?: string;
  PUZLE_SECRET?: string; // opcional: si no existe, el puzle se firma con BREVO_API_KEY
  GOOGLE_SHEETS_WEBHOOK_URL?: string; // URL de la aplicación web de Google Apps Script (opcional)
  SUPABASE_URL?: string; // proyecto de la app (opcional: sin él no se guardan preinscritos)
  SUPABASE_SERVICE_ROLE_KEY?: string; // secreto de Cloudflare Pages; nunca en el repositorio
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

const ERR_DOMINIO = 'El dominio de ese correo electrónico no parece válido. Revísalo antes de enviar.';

// Comprueba por DNS-over-HTTPS que el dominio puede recibir correo (registros MX).
// Rechaza solo cuando hay una respuesta clara (dominio inexistente o sin MX); si el DNS falla, no bloquea a nadie.
async function dominioAceptaCorreo(dominio: string): Promise<boolean> {
  try {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(dominio)}&type=MX`, {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(4000)
    });
    if (!r.ok) return true;
    const dns = (await r.json()) as { Status?: number; Answer?: { type: number; data: string }[] };
    if (dns.Status === 3) return false; // NXDOMAIN: el dominio no existe
    if (dns.Status !== 0) return true; // SERVFAIL u otros: no concluyente
    const mx = (dns.Answer || []).filter((a) => a.type === 15);
    // "0 ." es un MX nulo (RFC 7505): el dominio declara que no recibe correo.
    const validos = mx.filter((a) => {
      const host = (a.data.split(/\s+/)[1] || '').replace(/\.$/, '');
      return host !== '' && !esDesechable(host);
    });
    return validos.length > 0;
  } catch (error) {
    console.error('solicitud: no se pudo consultar el MX', error);
    return true;
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Texto de una línea: sin caracteres de control, recortado.
const linea = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, max) : '';

// Texto multilínea: conserva saltos de línea, elimina el resto de caracteres de control.
const texto = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000B-\u001F\u007F]+/g, ' ').trim().slice(0, max) : '';

// Párrafos del correo de confirmación (sin saludo ni firma). Se usan para la versión HTML y la de texto plano.
function parrafosConfirmacion(tipo: string): string[] {
  if (tipo === 'socio' || tipo === 'visitante') {
    const partes = [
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
    return partes;
  }

  return ['Hemos recibido tu mensaje correctamente. Nos pondremos en contacto contigo a la mayor brevedad.'];
}

function textoConfirmacion(nombre: string, tipo: string): string {
  return [`Hola ${nombre},`, ...parrafosConfirmacion(tipo)].join('\n\n') + '\n\nAtentamente,\nMODO 2\nZaragoza';
}

const escHtml = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Correo HTML: maquetación con tablas y estilos en línea (compatible con Gmail, Outlook y móviles).
function htmlConfirmacion(nombre: string, tipo: string): string {
  const fuente = "font-family:Arial,Helvetica,sans-serif";
  const enlace = 'color:#111827;text-decoration:underline;font-weight:bold';
  const parrafos = parrafosConfirmacion(tipo)
    .map((p) => `<p style="margin:0 0 16px 0;${fuente};font-size:16px;line-height:1.6;color:#1f2937;">${escHtml(p)}</p>`)
    .join('');
  const pie = `${fuente};font-size:11px;line-height:1.5;color:#6b7280;`;

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Confirmación de solicitud - MODO 2</title></head>
<body style="margin:0;padding:0;background-color:#f3f4f6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f4f6;">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#ffffff;">
    <tr><td align="center" style="background-color:#090A0D;padding:24px 16px;border-bottom:4px solid #f5d033;">
      <a href="https://modo2.es" style="text-decoration:none;"><img src="https://modo2.es/logo-m2.png" alt="MODO 2" width="140" style="display:block;margin:0 auto;width:140px;max-width:140px;height:auto;border:0;"></a>
    </td></tr>
    <tr><td style="padding:32px 28px 8px 28px;">
      <p style="margin:0 0 16px 0;${fuente};font-size:20px;font-weight:bold;color:#111827;">Hola ${escHtml(nombre)},</p>
      ${parrafos}
      <p style="margin:24px 0 0 0;${fuente};font-size:16px;line-height:1.6;color:#1f2937;">Atentamente,<br><strong>MODO 2</strong><br>Zaragoza</p>
    </td></tr>
    <tr><td style="padding:24px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e5e7eb;">
        <tr><td style="padding-top:20px;${fuente};font-size:14px;line-height:1.8;color:#374151;">
          <strong style="color:#111827;">Contacto y comunidad</strong><br>
          Web: <a href="https://modo2.es" style="${enlace}">modo2.es</a><br>
          Instagram: <a href="https://instagram.com/asociacion.modo2" style="${enlace}">@asociacion.modo2</a><br>
          TikTok: <a href="https://tiktok.com/@asociacion.modo2" style="${enlace}">@asociacion.modo2</a><br>
          Correo: <a href="mailto:contacto@modo2.es" style="${enlace}">contacto@modo2.es</a> · <a href="mailto:directiva@modo2.es" style="${enlace}">directiva@modo2.es</a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:20px 28px 28px 28px;background-color:#f9fafb;border-top:1px solid #e5e7eb;">
      <p style="margin:0 0 10px 0;${pie}"><strong>MODO 2</strong> · NIF: G26829788 · Registro General de Asociaciones de Aragón Nº 01-Z-7279-2026 · Zaragoza, Aragón.</p>
      <p style="margin:0 0 10px 0;${pie}">Este mensaje y sus archivos adjuntos van dirigidos exclusivamente a su destinatario y pueden contener información confidencial. Si has recibido este correo por error, te rogamos que nos lo comuniques respondiendo a este mensaje y procedas a su eliminación.</p>
      <p style="margin:0;${pie}">Tratamos tus datos conforme al RGPD exclusivamente para gestionar tu solicitud o pre-reserva. Puedes ejercer tus derechos de acceso, rectificación y supresión escribiendo a <a href="mailto:contacto@modo2.es" style="color:#6b7280;text-decoration:underline;">contacto@modo2.es</a> o <a href="mailto:directiva@modo2.es" style="color:#6b7280;text-decoration:underline;">directiva@modo2.es</a>. Consulta nuestra Política de Privacidad en <a href="https://modo2.es/privacidad/" style="color:#6b7280;text-decoration:underline;">https://modo2.es/privacidad/</a>.</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`;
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
  const prefijo = linea(data.prefijo, 6).toLowerCase();
  const telefonoEntrada = linea(data.telefono, 30);
  const provincia = linea(data.provincia, 100);
  const info = texto(data.info, 1000);
  const fuente = linea(data.fuente, 60).toLowerCase().replace(/[^a-z0-9/_.\-]/g, '') || 'directo';
  const tipo = typeof data.tipo === 'string' && Object.prototype.hasOwnProperty.call(TIPOS, data.tipo) ? data.tipo : '';

  if (!tipo || !data.rgpd) {
    return json({ success: false, error: 'Faltan datos obligatorios o no son válidos' }, 400);
  }
  const errorNombre = validarNombre(nombre);
  if (errorNombre) return json({ success: false, error: errorNombre, campo: 'nombre' }, 400);
  const errorEmail = validarEmail(email);
  if (errorEmail) return json({ success: false, error: errorEmail, campo: 'email' }, 400);
  const tel = validarTelefono(prefijo, telefonoEntrada);
  if (tel.error) return json({ success: false, error: tel.error, campo: 'telefono' }, 400);
  const telefono = tel.completo; // prefijo + número, sin espacios

  const apiKey = env.BREVO_API_KEY;
  if (!apiKey) {
    console.error('solicitud: falta la variable BREVO_API_KEY');
    return json({ success: false, error: 'Error procesando solicitud' }, 500);
  }

  // Puzle anti-bots: sin un puzle resuelto y firmado por este servidor no se procesa nada.
  if (!(await verificarPuzle(env.PUZLE_SECRET || apiKey, data.puzle))) {
    return json({ success: false, error: 'Resuelve de nuevo el puzle de verificación.', campo: 'puzle' }, 400);
  }

  // El correo debe poder recibir mensajes (MX). Se comprueba antes de guardar nada y antes de dar el "¡Gracias!".
  if (!(await dominioAceptaCorreo(email.slice(email.lastIndexOf('@') + 1)))) {
    return json({ success: false, error: ERR_DOMINIO, campo: 'email' }, 400);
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

  // 0b. Lista de preinscritos de la app (Supabase). Solo socio y visitante; mejor esfuerzo: un fallo aquí
  //     no bloquea el envío (los datos ya van en el aviso a Directiva y, si está configurada, en la hoja).
  //     Sin SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY no se hace nada. Duplicado (email + tipo) = se ignora.
  if ((tipo === 'socio' || tipo === 'visitante') && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const r = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/prereservas?on_conflict=email,tipo`, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify({ nombre, email, telefono: telefono || null, tipo }),
        signal: AbortSignal.timeout(6000)
      });
      if (!r.ok) console.error(`solicitud: preinscrito no guardado en Supabase (${r.status})`);
    } catch (error) {
      console.error('solicitud: no se pudo guardar el preinscrito en Supabase', error);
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
      htmlContent: htmlConfirmacion(nombre, tipo),
      textContent: textoConfirmacion(nombre, tipo)
    });
    if (!r.ok) console.error(`solicitud: confirmación no enviada (${r.status}): ${await r.text()}`);
  } catch (error) {
    console.error('solicitud: error enviando confirmación', error);
  }

  return json({ success: true });
}
