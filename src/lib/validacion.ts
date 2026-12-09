// Validaciones compartidas: las usa el formulario (navegador) y la Function (servidor).
// Sin dependencias ni acceso a red: solo funciones puras.

export const ERR_NOMBRE = 'Escribe tu nombre y apellidos, o tu nick / @usuario (mínimo 2 letras, sin números sueltos ni letras repetidas).';

// Devuelve un mensaje de error, o null si el nombre/nick parece real.
export function validarNombre(v: string): string | null {
  const s = v.trim().replace(/\s+/g, ' ');
  const letras = (s.match(/\p{L}/gu) || []).map((l) => l.toLowerCase());
  if (letras.length < 2) return ERR_NOMBRE;
  if (new Set(letras).size < 2) return ERR_NOMBRE; // "aaaa", "aa"
  if (/(.)\1{3,}/iu.test(s)) return ERR_NOMBRE; // cualquier carácter repetido 4+ veces seguidas
  if (/(asdf|qwer|zxcv|sdfg|wert|dfgh)/i.test(s)) return ERR_NOMBRE; // golpes de teclado
  return null;
}

// ---------- Correo electrónico ----------
const EMAIL_RE =
  /^[a-z0-9_](?:[a-z0-9._%+\-]{0,62}[a-z0-9_])?@(?:[a-z0-9](?:[a-z0-9\-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

const ERRATAS_DOMINIO: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmil.com': 'gmail.com',
  'gmaill.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com',
  'gmail.comm': 'gmail.com', 'gmail.es': 'gmail.com', 'gmail.co': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com',
  'hotmaill.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.comm': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outloook.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yahoo.comm': 'yahoo.com',
  'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com'
};
const TLD_ERRATA = /\.(con|cmo|ocm|vom|comm|coom|cim)$/i;

// Dominios de correo desechable muy conocidos (lista parcial: el filtro principal es la comprobación MX).
const DESECHABLES = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz',
  'sharklasers.com', 'grr.la', '10minutemail.com', '10minutemail.net', 'tempmail.com', 'temp-mail.org',
  'temp-mail.io', 'tempmailo.com', 'tempail.com', 'trashmail.com', 'trashmail.net', 'yopmail.com',
  'yopmail.fr', 'getnada.com', 'nada.email', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com',
  'fakeinbox.com', 'mailnesia.com', 'mintemail.com', 'emailondeck.com', 'moakt.com', 'mohmal.com',
  'burnermail.io', 'spamgourmet.com', 'mytemp.email', 'tmail.ws', 'tmpmail.org', 'tmpmail.net',
  'discard.email', 'mailcatch.com', 'inboxkitten.com', 'emailfake.com', 'fakemail.net', 'getairmail.com',
  'mailtemp.info', 'tempinbox.com', 'spambox.us', 'owlymail.com', 'luxusmail.org', 'harakirimail.com',
  'mailsac.com', 'anonbox.net', 'byom.de', 'cs.email', 'dropmail.me', 'minuteinbox.com'
]);

export function esDesechable(dominio: string): boolean {
  const d = dominio.toLowerCase();
  const partes = d.split('.');
  for (let i = 0; i < partes.length - 1; i++) if (DESECHABLES.has(partes.slice(i).join('.'))) return true;
  return false;
}

// Devuelve un mensaje de error, o null si la sintaxis es correcta y no hay erratas obvias.
export function validarEmail(v: string): string | null {
  const e = v.trim().toLowerCase();
  if (e.length > 254 || e.includes('..') || !EMAIL_RE.test(e)) {
    return 'Revisa el correo electrónico: no parece una dirección válida.';
  }
  const dominio = e.slice(e.lastIndexOf('@') + 1);
  const corregido = ERRATAS_DOMINIO[dominio];
  if (corregido) return `Parece una errata en el correo: ¿querías escribir ${e.slice(0, e.lastIndexOf('@'))}@${corregido}?`;
  if (TLD_ERRATA.test(dominio)) return 'Revisa la terminación del correo (parece una errata, por ejemplo «.con» en vez de «.com»).';
  if (esDesechable(dominio)) return 'No admitimos correos temporales o desechables. Usa tu correo habitual.';
  return null;
}

// ---------- Teléfono ----------
export const PREFIJOS = ['+34', '+33', '+351', '+376', '+44', '+49', '+39', '+1', 'otro'];

function rachaMaxima(d: string): number {
  let max = 1, asc = 1, desc = 1;
  for (let i = 1; i < d.length; i++) {
    const diff = (Number(d[i]) - Number(d[i - 1]) + 10) % 10;
    asc = diff === 1 ? asc + 1 : 1;
    desc = diff === 9 ? desc + 1 : 1;
    max = Math.max(max, asc, desc);
  }
  return max;
}

const falso = (d: string) => new Set(d).size <= 2 || rachaMaxima(d) >= 7; // 000000000, 123456789, 612345678…

// Teléfono opcional. Devuelve el número completo (prefijo + número, sin espacios) o un error.
export function validarTelefono(prefijo: string, entrada: string): { error?: string; completo: string } {
  const crudo = (entrada || '').trim();
  if (!crudo) return { completo: '' };
  if (!PREFIJOS.includes(prefijo)) return { error: 'Prefijo de teléfono no válido.', completo: '' };
  const n = crudo.replace(/[\s.\-()]/g, '');
  if (!/^\+?\d+$/.test(n)) return { error: 'El teléfono solo puede contener números.', completo: '' };

  if (prefijo === 'otro') {
    if (!n.startsWith('+')) return { error: 'Con «Otro», escribe el número completo con su prefijo, por ejemplo +52 5512345678.', completo: '' };
    const d = n.slice(1);
    if (d.length < 7 || d.length > 15 || falso(d)) return { error: 'El teléfono no parece un número real. Revísalo.', completo: '' };
    return { completo: n };
  }

  if (n.startsWith('+') || n.startsWith('00')) {
    return { error: 'El prefijo se elige en el desplegable: escribe solo el número, sin prefijo.', completo: '' };
  }
  // En Francia, Reino Unido y Alemania el 0 inicial es de marcación nacional y no forma parte del número internacional.
  const nacional = ['+33', '+44', '+49'].includes(prefijo) && n.startsWith('0') ? n.slice(1) : n;
  const ok = prefijo === '+34' ? /^[6-9]\d{8}$/.test(nacional) : nacional.length >= 7 && nacional.length <= 15;
  if (!ok || falso(nacional)) {
    return {
      error: prefijo === '+34'
        ? 'El teléfono español debe tener 9 dígitos y empezar por 6, 7, 8 o 9.'
        : 'El teléfono debe tener entre 7 y 15 dígitos y ser un número real.',
      completo: ''
    };
  }
  return { completo: prefijo + nacional };
}
