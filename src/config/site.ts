export const siteConfig = {
  plazasOcupadas: 0,
  totalPlazas: 32,
  emailContacto: "contacto@modo2.es",
  emailDirectiva: "directiva@modo2.es",
  telefonoWhatsapp: "634 474 446",
  urlAccesoSocios: "https://app.modo2.es",
  media: {
    heroVideo: "/media/clip-1.mp4",
    heroPoster: "/media/hero-poster.jpg",
    juntaDirectiva: "/media/junta-directiva.webp",
    filosofia: {
      legales: "/media/100-legales.jpeg",
      adnFpv: "/media/adn-fpv.jpeg",
      comunidad: "/media/comunidad.jpeg"
    },
    zonasParque: {
      pilotos: "/media/zona-pilotos-home.jpeg",
      despegue: "/media/zona-despegue-stop.jpeg",
      vuelo: "/media/zona-vuelo.jpeg",
      seguridad: "/media/zona-seguridad.jpeg",
      espectadores: "/media/zona-espectadores.jpeg",
      parking: "/media/parking-asfaltado.jpeg",
      santuario: "/media/santuario-restaurante.jpeg"
    },
    patrocinio: {
      visibilidad: "/media/patrocinio-visibilidad.jpeg",
      eventos: "/media/patrocinio-eventos.jpg"
    },
    airframe: "/media/airframe.jpeg",
    airframeLogo: "/media/airframe-logo.jpeg",
    sede00Clips: [
      "/media/sede00-clip-1.mp4",
      "/media/sede00-clip-2.mp4",
      "/media/sede00-clip-3.mp4",
      "/media/sede00-clip-4.mp4"
    ],
    sede00Fotos: [
      "/media/imagen-estructura-sede-00-4.jpeg",
      "/media/imagen-estructura-sede-00-5.jpeg",
      "/media/imagen-estructura-sede-00-6.jpeg"
    ],
    reelVideo: "/media/reel-1.mp4",
    // Orden mezclado deliberadamente para dar ritmo visual variado en la galería
    galeria: [
      { src: "/media/galeria-06.jpg", alt: "Vuelo y jornada en campo MODO 2" },
      { src: "/media/galeria-02.jpeg", alt: "Instalaciones y comunidad MODO 2" },
      { src: "/media/galeria-09.jpeg", alt: "Preparación de drones FPV en pista" },
      { src: "/media/galeria-04.jpeg", alt: "Detalle técnico de equipo y vuelo" },
      { src: "/media/galeria-01.jpeg", alt: "Actividad aérea en Aragón" },
      { src: "/media/galeria-07.jpeg", alt: "Entorno natural del parque para drones" },
      { src: "/media/galeria-03.jpg", alt: "Pilotos MODO 2 en acción" },
      { src: "/media/galeria-08.jpeg", alt: "Estructuras y circuito del campo" },
      { src: "/media/galeria-05.jpeg", alt: "Sesión de pruebas y ajustes FPV" }
    ]
  },
  calendario: [
    {
      codigo: "OPS-01",
      categoria: "SOCIOS",
      titulo: "Jornadas de vuelo libre para socios",
      frecuencia: "Fines de semana y festivos · Próxima apertura",
      estado: "PROGRAMADO 2027",
      descripcion: "Acceso regular a las zonas de vuelo del parque bajo normativa EASA/AESA y coordinación entre socios en pista.",
      acceso: "Exclusivo socios MODO 2"
    },
    {
      codigo: "OPS-02",
      categoria: "PUERTAS ABIERTAS",
      titulo: "Días de puertas abiertas y visitas con seguro diario",
      frecuencia: "Fechas señaladas · Previa aprobación",
      estado: "BAJO SOLICITUD",
      descripcion: "Jornadas abiertas para pilotos externos, colectivos y curiosos con tramitación de seguro diario asequible y supervisión.",
      acceso: "Visitantes aprobados + RRI"
    },
    {
      codigo: "OPS-03",
      categoria: "ENTRENAMIENTO FPV",
      titulo: "Entrenamientos y quedadas FPV",
      frecuencia: "Sesiones técnicas periódicas",
      estado: "ACTIVO EN APERTURA",
      descripcion: "Tandas organizadas por frecuencias de vídeo para 5\", cinewhoop y micros en el circuito de 8 estructuras de gran formato.",
      acceso: "Pilotos FPV con registro AESA"
    },
    {
      codigo: "OPS-04",
      categoria: "EVENTOS",
      titulo: "Eventos, copas y competiciones oficiales",
      frecuencia: "Calendario de temporada",
      estado: "EN PLANIFICACIÓN",
      descripcion: "Copas amistosas, demostraciones de marcas patrocinadoras, talleres técnicos y encuentros autonómicos o nacionales.",
      acceso: "Abierto según convocatoria"
    },
    {
      codigo: "OPS-05",
      categoria: "MANTENIMIENTO",
      titulo: "Jornadas de mantenimiento de pista",
      frecuencia: "Trimestral / Pre-evento",
      estado: "PISTA CERRADA AL VUELO",
      descripcion: "Revisión de redes de detención, talanquera, anclajes de obstáculos, señalética de seguridad y limpieza integral del recinto.",
      acceso: "Directiva y voluntarios"
    }
  ],
  legal: {
    nombre: "MODO 2",
    nif: "G26829788",
    registro: "01-Z-7279-2026",
    domicilio: "Zaragoza, Aragón"
  }
};
