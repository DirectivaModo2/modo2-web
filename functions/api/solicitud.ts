export async function onRequestPost(context) {
  const { request, env } = context;
  const data = await request.json();
  const { nombre, email, telefono, provincia, tipo, modalidad, info } = data;
  const apiKey = env.BREVO_API_KEY;

  const headers = {
    'api-key': apiKey,
    'Content-Type': 'application/json'
  };

  try {
    // 1. Guardar/Actualizar Contacto en Brevo
    await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: email,
        attributes: { NOMBRE: nombre, TELEFONO: telefono, PROVINCIA: provincia, TIPO: tipo, MODALIDAD: modalidad },
        updateEnabled: true
      })
    });

    // 2. Email a Directiva
    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sender: { email: 'contacto@modo2.es', name: 'Web MODO 2' },
        to: [{ email: 'directiva@modo2.es' }],
        replyTo: { email: email, name: nombre },
        subject: `Nueva solicitud: ${tipo}`,
        textContent: `Nueva solicitud recibida:\nNombre: ${nombre}\nEmail: ${email}\nTel: ${telefono}\nProvincia: ${provincia}\nTipo: ${tipo}\nModalidad: ${modalidad}\nInfo: ${info}`
      })
    });

    // 3. Email de confirmación al usuario
    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sender: { email: 'contacto@modo2.es', name: 'ASOCIACIÓN MODO 2' },
        to: [{ email: email, name: nombre }],
        subject: 'Confirmación de solicitud - ASOCIACIÓN MODO 2',
        textContent: `Hola ${nombre},\n\nHemos recibido tu solicitud correctamente. Nos pondremos en contacto contigo a la mayor brevedad.\n\nAtentamente,\nASOCIACIÓN MODO 2\nMonzalbarba, Zaragoza`
      })
    });

    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: 'Error procesando solicitud' }), { status: 500 });
  }
}
