import type { Product } from "@/types/product";

/**
 * Catálogo de ejemplo. Cada producto está marcado con `isSampleContent: true`: son ideas de
 * producto reales del dueño de la plataforma, pero ninguno está terminado ni a la venta todavía. Los
 * de estado "idea" ni siquiera existen: están para medir interés antes de construirlos.
 * Se reemplaza o amplía desde aquí (o, cuando exista, desde el panel administrativo) sin tocar
 * ninguna página — todas leen el catálogo a través de `src/lib/catalog.ts`.
 */
export const products: Product[] = [
  {
    id: "imeon",
    slug: "imeon",
    name: "Imeon",
    categorySlug: "inventario-y-operaciones",
    shortDescription: "Inventario por IMEI y punto de venta para tiendas de celulares e iPhone en Colombia.",
    description: [
      "Imeon es un sistema de inventario por IMEI y punto de venta para tiendas de celulares. Su lema lo resume: cada equipo, rastreado, desde que entra a la tienda hasta que sale.",
      "Cada equipo queda con su serie, condición, batería y precio, y con un historial de cambios que no se borra. La venta, la garantía y el servicio técnico se ligan al IMEI del equipo.",
    ],
    problem:
      "En una tienda de celulares cada equipo es único: saber cuál tienes, dónde está y qué le ha pasado no se resuelve con un inventario por referencias.",
    audience: "Tiendas de iPhone y celulares en Colombia, con uno o varios puntos de venta.",
    status: "available",
    commercialModels: ["subscription"],
    pricing: {
      type: "from",
      amount: 70000,
      currency: "COP",
      period: "monthly",
      note: "Planes Starter ($70.000), Business ($99.900) y Enterprise ($199.900) al mes, con cobro cada 30 días, según sucursales y usuarios. Precios publicados en imeon.shop.",
    },
    coverImage: "",
    screenshots: [],
    features: [
      "Inventario por IMEI con serie, condición, batería y precio; valida el IMEI y bloquea duplicados",
      "Historial de entradas y cambios de estado que no se borra",
      "Verificación de IMEI con registro de quién la hizo y cuándo",
      "Usuarios para empleados sin correo, con código de tienda y roles",
      "Punto de venta con búsqueda por IMEI o código de barras y pagos mixtos",
      "Permutas y equipos usados con checklist y evidencia fotográfica",
      "Caja con arqueo, garantías ligadas a la venta y órdenes de servicio técnico",
      "Crédito con plazo, abonos y devoluciones",
      "Compras y proveedores",
    ],
    benefits: [
      "Trazabilidad de cada equipo, de la entrada a la venta",
      "Garantías y servicio técnico ligados al IMEI",
      "Datos aislados por tienda y exportación a Excel del historial si decides dejar el servicio",
    ],
    requirements: ["Conexión a internet", "Navegador moderno: sirve en mostrador, computador, tableta o celular"],
    limitations: [
      "La verificación de IMEI registra quién y cuándo la hizo; no consulta fuentes oficiales y no garantiza que un equipo esté libre de reportes.",
      "En desarrollo o en gestión, sin fechas prometidas: factura electrónica en todos los planes, consulta de IMEI con proveedores oficiales, otros dispositivos (Android de cualquier marca, tabletas, portátiles, consolas) y modo sin internet para el punto de venta.",
    ],
    website: { url: "https://imeon.shop", actionLabel: "Probar 7 días gratis", actionUrl: "https://imeon.shop/registro" },
    faqs: [
      {
        question: "¿Puedo probarlo antes de pagar?",
        answer:
          "Sí: hay una prueba gratuita de 7 días, sin tarjeta de crédito (solo un correo). Al terminar, la cuenta se suspende hasta que elijas un plan y no se borran tus datos. No hay una demo sin registro: la prueba se hace con tu propia cuenta en imeon.shop.",
      },
      {
        question: "¿Cuánto cuesta?",
        answer:
          "Desde $70.000 COP al mes (Starter: 1 sucursal y 2 usuarios). Business cuesta $99.900 (3 sucursales y 5 usuarios) y Enterprise $199.900 (10 sucursales y 20 usuarios). Se cobra cada 30 días y puedes cambiar de plan cuando quieras.",
      },
      {
        question: "¿Dice si un IMEI está reportado o bloqueado?",
        answer: "No. Registra la verificación con evidencia, pero no consulta fuentes oficiales todavía; esa consulta está en desarrollo.",
      },
    ],
    relatedSlugs: ["stockflow", "mostrador"],
    isSampleContent: false,
  },
  {
    id: "stockflow",
    slug: "stockflow",
    name: "StockFlow",
    categorySlug: "inventario-y-operaciones",
    shortDescription: "Inventario y pedidos para negocios con stock físico, sin hojas de cálculo.",
    description: [
      "StockFlow centraliza existencias, entradas, salidas y pedidos de un negocio en un solo lugar, pensado para reemplazar el hilo de hojas de cálculo y mensajes de WhatsApp con el que muchos equipos controlan su inventario hoy.",
      "La idea es que cualquier persona del equipo pueda registrar un movimiento de stock en segundos desde el celular, y que el dueño del negocio tenga una vista clara de qué se está agotando antes de que sea un problema.",
    ],
    problem:
      "Negocios pequeños y medianos pierden ventas por quiebres de stock que no ven venir, o inmovilizan dinero en productos que no rotan, porque el control vive en hojas de cálculo que nadie actualiza a tiempo.",
    audience: "Tiendas, distribuidoras y pequeños negocios con inventario físico y más de una persona registrando movimientos.",
    status: "in_development",
    commercialModels: ["purchase", "custom"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Registro de entradas, salidas y ajustes de inventario",
      "Alertas de stock mínimo configurables por producto",
      "Historial de movimientos con responsable y fecha",
      "Reportes de rotación y productos sin movimiento",
      "Múltiples usuarios con permisos por rol",
      "Proveedores con plazo de entrega y sugerencia de compra según rotación",
      "Órdenes de compra con recepción parcial y costo promedio ponderado",
      "Orden de compra y remisión de despacho imprimibles con los datos del negocio",
      "Importación de productos desde Excel o CSV y copia de seguridad de los datos",
    ],
    technologies: ["React", "Node.js", "PostgreSQL"],
    benefits: [
      "Visibilidad del inventario en tiempo real para todo el equipo",
      "Menos quiebres de stock y menos capital inmovilizado",
      "Trazabilidad: queda registro de quién movió qué y cuándo",
    ],
    requirements: ["Conexión a internet", "Navegador moderno (no requiere instalación)"],
    limitations: [
      "En desarrollo: inventario, pedidos, compras a proveedores y documentos ya funcionan en la demo, pero todavía no está validado con un negocio real ni tiene cuentas en la nube.",
      "No incluye todavía integración con lectores de código de barras ni facturación electrónica.",
    ],
    demo: {
      url: "/demos/stockflow",
      instructions:
        "Inventario y pedidos de una ferretería ficticia. Registra entradas y salidas, despacha un pedido, y en Compras crea una orden desde la sugerencia, recíbela en parte y mira cómo cambian el stock y el costo promedio. Con \"Tus datos\" puedes empezar vacío o importar tus productos desde Excel.",
      isolation: "100% local: los datos se guardan solo en este navegador y no se envían a ningún servidor. \"Reiniciar datos\" vuelve a los de ejemplo.",
      limitations: [
        "Sin cuentas reales: el usuario se elige en un selector, sin contraseñas ni invitaciones.",
        "Una sola bodega, sin lector de código de barras ni facturación electrónica.",
      ],
    },
    faqs: [
      {
        question: "¿Puedo probarlo antes de decidir?",
        answer:
          "Sí: la demo muestra el flujo de inventario con datos ficticios. Para verlo con los productos de tu negocio, solicita una sesión guiada o una cotización.",
      },
      {
        question: "¿Funciona para más de una bodega o sucursal?",
        answer: "El modelo de datos lo contempla, pero el soporte multi-sucursal se prioriza según la demanda real de quien lo contrate.",
      },
    ],
    relatedSlugs: ["flowauto", "clientia"],
    isSampleContent: true,
  },
  {
    id: "clientia",
    slug: "clientia",
    name: "Clientia",
    categorySlug: "agendas-y-clientes",
    shortDescription: "Agenda de citas y seguimiento de clientes para negocios de servicios.",
    description: [
      "Clientia es una agenda pensada para negocios que viven de citas y seguimiento: reservas, recordatorios y una ficha simple por cliente con su historial.",
      "El objetivo es evitar las citas dobles, los olvidos y el cuaderno físico, sin obligar al negocio a aprender un sistema complejo.",
    ],
    problem:
      "Profesionales y negocios de servicios agendan por WhatsApp o en papel, pierden el historial de cada cliente y dependen de recordar manualmente quién tiene cita y cuándo.",
    audience: "Profesionales independientes y negocios de servicios con agenda de citas (salud, estética, asesorías, talleres).",
    status: "in_development",
    commercialModels: ["subscription", "custom"],
    pricing: { type: "quote", note: "Se evalúa un plan de suscripción mensual una vez cerrado el alcance con el primer cliente." },
    coverImage: "",
    screenshots: [],
    features: [
      "Calendario de citas con disponibilidad configurable",
      "Ficha de cliente con historial de citas",
      "Recordatorios automáticos antes de cada cita, con plantilla editable",
      "Vista de agenda diaria y semanal, compartida entre profesionales",
      "Servicios con duración y precio, y control de asistencia",
      "Página pública de reservas: el cliente elige servicio, profesional y horario libre",
      "Bandeja de solicitudes para confirmar o rechazar, con reglas de anticipación y cancelación",
      "Enlace de reservas con código QR y comprobante imprimible de la cita",
      "Importación de clientes desde Excel o CSV y copia de seguridad de los datos",
    ],
    technologies: ["React", "Firebase"],
    benefits: [
      "Menos inasistencias gracias a los recordatorios",
      "Historial de cada cliente a la mano, sin buscar en chats",
      "Agenda compartida si hay más de una persona atendiendo",
    ],
    limitations: [
      "En desarrollo: los recordatorios se programan y redactan, pero el envío real por WhatsApp o correo requiere conectar un proveedor al contratar.",
    ],
    demo: {
      url: "/demos/clientia",
      instructions:
        "Agenda citas en la vista semanal o diaria del Estudio Brisa e intenta ocupar un horario ya tomado. En Reservas en línea abre \"Así la ve tu cliente\", pide una cita y confírmala en Solicitudes. Abre la ficha de un cliente con su historial y ajusta los recordatorios para ver la bandeja de salida simulada.",
      isolation: "100% local: los datos se guardan solo en este navegador y no se envían a ningún servidor. \"Reiniciar datos\" vuelve a los de ejemplo.",
      limitations: [
        "Los recordatorios se simulan: no se envía nada por WhatsApp ni por correo.",
        "Sin cuentas ni sincronización: los datos viven solo en este navegador, así que el enlace de reservas solo funciona en el mismo equipo.",
        "No hay citas recurrentes ni pagos o abonos.",
      ],
    },
    faqs: [
      {
        question: "¿Envía recordatorios por WhatsApp?",
        answer: "La agenda ya programa los recordatorios por cliente y canal (WhatsApp o correo) con una plantilla editable; en la demo el envío es simulado. El envío real se activa al contratar, conectando una cuenta de WhatsApp Business o de correo.",
      },
    ],
    relatedSlugs: ["roboacademy", "stockflow"],
    isSampleContent: true,
  },
  {
    id: "roboacademy",
    slug: "roboacademy",
    name: "RoboAcademy",
    categorySlug: "educacion",
    shortDescription: "Gestión de estudiantes, grupos y asistencia para academias de robótica.",
    description: [
      "RoboAcademy nació de una necesidad puntual: academias de robótica y programación para niños que gestionan grupos, asistencia y progreso de cada estudiante a mano.",
      "Busca darle a quien dirige la academia una vista clara de qué estudiante va en qué módulo, quién pagó y quién faltó, sin convertirse en un sistema académico pesado.",
    ],
    problem:
      "Las academias pequeñas gestionan grupos, asistencia y pagos en hojas sueltas o grupos de chat, y pierden de vista el progreso real de cada estudiante.",
    audience: "Academias y talleres de robótica o programación para niños y jóvenes, con grupos recurrentes.",
    status: "in_development",
    commercialModels: ["custom", "subscription"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Gestión de grupos, horarios, cupos y módulos",
      "Registro de asistencia por sesión, con excusas",
      "Seguimiento del módulo de cada estudiante y notas del profesor",
      "Mensualidades: pagos pendientes, recaudo y método de pago",
      "Reporte imprimible para acudientes",
      "Inscripciones: formulario para acudientes y aspirantes con estados hasta quedar inscritos",
      "Portal del acudiente de solo lectura: asistencia, módulo, notas y pagos",
      "Recibos de pago imprimibles con número consecutivo",
      "Importación de estudiantes desde Excel o CSV y copia de seguridad de los datos",
    ],
    benefits: [
      "Una sola vista de grupos, asistencia y progreso",
      "Menos trabajo administrativo para quien dirige la academia",
    ],
    limitations: [
      "En desarrollo a partir de un caso real: inscripciones, portal del acudiente y recibos ya funcionan en la demo; falta validarlo con academias distintas a la original.",
      "Los reportes para acudientes se imprimen o guardan como PDF; todavía no se envían por correo ni WhatsApp.",
    ],
    demo: {
      url: "/demos/roboacademy",
      instructions:
        "Una academia ficticia con cuatro grupos y veinte estudiantes. Toma asistencia de una sesión, registra una mensualidad y mira su recibo, inscribe a un aspirante desde el formulario del acudiente y abre el Portal del acudiente para ver lo que vería un padre.",
      isolation: "100% local: los datos se guardan solo en este navegador y no se envían a ningún servidor. \"Reiniciar datos\" vuelve a los de ejemplo.",
      limitations: [
        "Sin cuentas reales ni roles: los datos viven solo en este navegador, así que el formulario y el portal son vistas previas dentro de la app.",
        "Los reportes se imprimen o se guardan como PDF desde el navegador; no se envían al acudiente.",
        "No hay recordatorios de pago ni pasarela: los pagos se registran a mano.",
      ],
    },
    faqs: [
      {
        question: "¿Se adapta a mi academia aunque no sea de robótica?",
        answer: "Sí: el modelo de grupos, asistencia y progreso aplica a cualquier academia con clases recurrentes. Se ajusta el lenguaje y los campos al contratar.",
      },
    ],
    relatedSlugs: ["clientia"],
    isSampleContent: true,
  },
  {
    id: "taskpro",
    slug: "taskpro",
    name: "TaskPro",
    categorySlug: "herramientas-dev",
    shortDescription: "Tareas, proyectos, notas y tiempo para desarrolladores y equipos pequeños, en un solo lugar.",
    description: [
      "TaskPro es una herramienta de productividad pensada para desarrolladores y equipos pequeños que necesitan ver sus tareas, proyectos activos y notas técnicas sin saltar entre cinco aplicaciones distintas.",
      "Junta en un solo lugar el tablero de cada proyecto, las notas técnicas y el tiempo que se le dedica a cada cliente, y convierte ese tiempo en cuentas de cobro. La demo es la aplicación completa: tablero, proyectos, clientes, notas con markdown, registro de tiempo y cobros.",
    ],
    problem:
      "Los desarrolladores independientes y equipos pequeños reparten su trabajo entre apps de notas, tableros de tareas y hojas sueltas, y pierden tiempo buscando en qué estaban en lugar de trabajar.",
    audience: "Desarrolladores independientes y equipos pequeños de software.",
    status: "in_development",
    commercialModels: ["subscription", "custom"],
    pricing: { type: "quote", note: "La demo es de uso libre; el modelo de suscripción se define al cerrar el primer grupo de usuarios." },
    coverImage: "",
    screenshots: [],
    features: [
      "Tablero kanban por proyecto con prioridad, etiquetas, fecha límite y subtareas",
      "Notas técnicas vinculadas a cada proyecto, con vista previa de markdown",
      "Vista \"Hoy\": lo que está en progreso, lo que vence y lo atrasado",
      "Registro de tiempo con temporizador y totales por proyecto",
      "Clientes con documento y proyectos con tarifa por hora o precio fijo",
      "Horas facturables y cuentas de cobro con consecutivo, estados y versión imprimible",
      "Informe de avance imprimible para cada cliente",
      "Importación de tareas desde Excel o CSV y copia de seguridad de los datos",
    ],
    technologies: ["React", "TypeScript"],
    benefits: [
      "Un solo lugar para tareas y notas de cada proyecto",
      "Pensado para flujo de trabajo individual, sin fricción de herramientas corporativas",
    ],
    limitations: [
      "Todavía no hay sincronización en la nube ni cuentas de usuario: los datos viven en un solo navegador.",
      "No se conecta a Git ni envía recordatorios de vencimiento.",
    ],
    demo: {
      url: "/demos/taskpro",
      instructions:
        "Crea una tarea en el Tablero y muévela con las flechas o arrastrándola; luego inicia el temporizador desde Hoy, recarga la página y verás que sigue contando. En Clientes genera una cuenta de cobro con las horas facturables y márcala como enviada.",
      isolation: "100% local: los datos se guardan solo en este navegador y no se envían a ningún servidor. \"Reiniciar datos\" vuelve a los de ejemplo.",
      limitations: [
        "Sin cuentas ni sincronización entre dispositivos.",
        "El repositorio de cada proyecto es solo texto: no se conecta a Git.",
        "El markdown cubre lo básico: sin enlaces, tablas ni imágenes.",
      ],
    },
    faqs: [
      {
        question: "¿Mis tareas de la demo se guardan?",
        answer: "Sí, pero solo en este navegador: sobreviven a recargar la página hasta que pulses \"Reiniciar datos\". Nada se envía a ningún servidor, para no mezclar datos de prueba con datos reales.",
      },
      {
        question: "¿Cuándo habrá una versión con cuenta propia?",
        answer: "Todavía no tiene fecha. Si te interesa ser de los primeros en probarla con tus datos reales, escríbeme desde la página de contacto.",
      },
    ],
    relatedSlugs: ["flowauto"],
    isSampleContent: true,
  },
  {
    id: "flowauto",
    slug: "flowauto",
    name: "FlowAuto",
    categorySlug: "automatizacion",
    shortDescription: "Automatizaciones e integraciones a medida entre las herramientas que ya usas.",
    description: [
      "FlowAuto no es un producto cerrado, sino un servicio: automatizar tareas repetitivas conectando las herramientas que un negocio ya usa (formularios, hojas de cálculo, correo, APIs de terceros) para que dejen de hacerse a mano.",
      "Cada automatización se diseña según el caso real del cliente, así que no hay una versión genérica para probar — el punto de partida siempre es entender el proceso que se quiere automatizar.",
    ],
    problem:
      "Equipos pequeños dedican horas cada semana a copiar datos entre sistemas, revisar formularios manualmente o generar reportes a mano, tareas que son mecánicas y propensas a error.",
    audience: "Negocios y equipos que repiten manualmente una tarea entre dos o más sistemas (formularios, hojas de cálculo, correo, APIs).",
    status: "quote_required",
    commercialModels: ["custom"],
    pricing: { type: "quote", note: "El alcance y el precio dependen por completo del proceso a automatizar." },
    coverImage: "",
    screenshots: [],
    features: [
      "Integración entre formularios, hojas de cálculo y correo",
      "Conexión con APIs de terceros existentes",
      "Procesos programados o disparados por eventos",
    ],
    benefits: [
      "Horas de trabajo manual convertidas en un proceso automático",
      "Menos errores humanos en tareas repetitivas",
    ],
    limitations: [
      "Es un servicio a medida, no un producto instalable: cada automatización se cotiza según el caso.",
      "No hay demo genérica porque no hay un flujo único que mostrar.",
    ],
    examples: { path: "/productos/flowauto/ejemplos", label: "Ver ejemplos" },
    faqs: [
      {
        question: "¿Cómo empiezo si no sé si se puede automatizar?",
        answer: "Cuéntame el proceso actual, paso a paso, desde la página de desarrollo a medida. Te digo con honestidad si tiene sentido automatizarlo y qué implicaría.",
      },
    ],
    relatedSlugs: ["stockflow", "taskpro"],
    isSampleContent: true,
  },
  // --- Ideas en exploración: todavía no existen. Se muestran para validar interés, no como oferta. ---
  {
    id: "mostrador",
    slug: "mostrador",
    name: "Mostrador",
    categorySlug: "inventario-y-operaciones",
    shortDescription: "Punto de venta para tiendas y cafés que descuenta el inventario con cada venta.",
    description: [
      "Mostrador es la idea de un punto de venta sencillo para tiendas de barrio, minimercados y cafés: cobrar, emitir el comprobante y que cada venta descuente el inventario sin pasos extra. Nombre provisional.",
      "Partiría de StockFlow, que ya resuelve el inventario: la venta sería la otra mitad del mismo mostrador.",
    ],
    problem:
      "En muchos negocios la caja y el inventario van por separado: se vende en una libreta o en una caja registradora y el stock se cuadra a mano al final del día, si se cuadra.",
    audience: "Tiendas de barrio, minimercados, cafeterías y negocios con ventas en mostrador.",
    status: "idea",
    commercialModels: ["subscription", "purchase"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Cobro rápido con lector de código de barras o búsqueda",
      "Descuento automático del inventario de StockFlow",
      "Cierre de caja diario con faltantes y sobrantes",
      "Ventas por producto, día y medio de pago",
    ],
    benefits: ["Caja e inventario cuadrados sin trabajo extra", "Saber qué se vende y a qué hora"],
    limitations: [
      "Es una idea: todavía no hay código ni demo.",
      "La facturación electrónica depende de la normativa de cada país y se evaluaría caso por caso.",
    ],
    faqs: [
      {
        question: "¿Puedo ser de los primeros en probarlo?",
        answer: "Sí. Escríbeme contando tu negocio: los primeros interesados definen qué se construye primero.",
      },
    ],
    relatedSlugs: ["stockflow", "comanda"],
    isSampleContent: true,
  },
  {
    id: "pedido-directo",
    slug: "pedido-directo",
    name: "Pedido Directo",
    categorySlug: "automatizacion",
    shortDescription: "Pedidos por WhatsApp ordenados en un tablero, sin perder mensajes ni anotar a mano.",
    description: [
      "Pedido Directo es la idea de convertir los pedidos que hoy llegan por WhatsApp en un tablero ordenado: qué se pidió, para cuándo, si ya se pagó y si ya salió. Nombre provisional.",
      "El cliente sigue pidiendo por WhatsApp como siempre; lo que cambia es lo que pasa del lado del negocio.",
    ],
    problem:
      "Restaurantes, panaderías y negocios por catálogo reciben decenas de pedidos por chat, los copian a mano y se les pierden mensajes en las horas de más trabajo.",
    audience: "Restaurantes, panaderías, emprendimientos por catálogo y negocios que venden por WhatsApp.",
    status: "idea",
    commercialModels: ["subscription", "custom"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Tablero de pedidos por estado: nuevo, en preparación, listo, entregado",
      "Plantillas de respuesta para confirmar y avisar",
      "Resumen del día: pedidos, productos más pedidos y pendientes de pago",
    ],
    benefits: ["Ningún pedido perdido en el chat", "Menos tiempo copiando mensajes"],
    limitations: [
      "Es una idea: todavía no hay código ni demo.",
      "La integración con WhatsApp depende de las condiciones de la API oficial de WhatsApp Business.",
    ],
    faqs: [
      {
        question: "¿Mis clientes tendrían que instalar algo?",
        answer: "La idea es que no: ellos seguirían escribiendo por WhatsApp. Es algo a confirmar al diseñar la integración.",
      },
    ],
    relatedSlugs: ["flowauto", "comanda"],
    isSampleContent: true,
  },
  {
    id: "pase",
    slug: "pase",
    name: "Pase",
    categorySlug: "agendas-y-clientes",
    shortDescription: "Membresías, pagos y asistencia para gimnasios, academias y clubes.",
    description: [
      "Pase es la idea de un control de membresías: quién está al día, quién vence esta semana y quién vino hoy, sin hojas de cálculo. Nombre provisional.",
      "Reutilizaría lo aprendido en RoboAcademy (grupos y asistencia) y en Clientia (fichas y recordatorios).",
    ],
    problem:
      "Gimnasios, academias y clubes cobran mensualidades a mano y no saben con certeza quién está al día hasta que revisan el cuaderno.",
    audience: "Gimnasios, academias de baile, música o idiomas, clubes deportivos.",
    status: "idea",
    commercialModels: ["subscription"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Membresías con fecha de vencimiento y estado de pago",
      "Registro de asistencia por día o por clase",
      "Avisos de membresías por vencer",
    ],
    benefits: ["Saber quién está al día de un vistazo", "Menos cobros olvidados"],
    limitations: ["Es una idea: todavía no hay código ni demo.", "El cobro en línea se evaluaría después, con un proveedor de pagos definido."],
    faqs: [
      {
        question: "¿Serviría para una academia pequeña?",
        answer: "Esa es justamente la idea: algo simple para negocios que hoy llevan las mensualidades en papel.",
      },
    ],
    relatedSlugs: ["roboacademy", "clientia"],
    isSampleContent: true,
  },
  {
    id: "cotizador",
    slug: "cotizador",
    name: "Cotizador",
    categorySlug: "agendas-y-clientes",
    shortDescription: "Cotizaciones con buena presentación en minutos, a partir de tu lista de precios.",
    description: [
      "Cotizador es la idea de armar cotizaciones a partir de una lista de precios propia, con la presentación del negocio y un seguimiento de cuáles se aceptaron. Nombre provisional.",
    ],
    problem:
      "Contratistas, agencias y talleres arman cada cotización a mano en un documento, tardan, cometen errores de suma y no saben cuáles siguen pendientes de respuesta.",
    audience: "Contratistas, talleres, agencias y profesionales que cotizan a menudo.",
    status: "idea",
    commercialModels: ["subscription", "purchase"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Lista de precios y servicios reutilizable",
      "Cotización en PDF con la presentación del negocio",
      "Seguimiento: enviada, aceptada o rechazada",
    ],
    benefits: ["Cotizar en minutos en lugar de horas", "Saber qué cotizaciones esperan respuesta"],
    limitations: ["Es una idea: todavía no hay código ni demo."],
    faqs: [
      {
        question: "¿Calcularía impuestos?",
        answer: "Se configuraría según el país y el tipo de negocio de quien lo use; está por definir.",
      },
    ],
    relatedSlugs: ["cartera", "clientia"],
    isSampleContent: true,
  },
  {
    id: "cartera",
    slug: "cartera",
    name: "Cartera",
    categorySlug: "agendas-y-clientes",
    shortDescription: "Cuentas por cobrar y recordatorios de pago para negocios que venden a crédito.",
    description: [
      "Cartera es la idea de llevar las cuentas por cobrar de un negocio que vende a crédito o fía: quién debe, cuánto, desde cuándo, con recordatorios amables antes de que la deuda envejezca. Nombre provisional.",
    ],
    problem:
      "Distribuidoras y negocios que venden a crédito llevan las deudas en cuadernos o en la memoria, y cobrar a tiempo depende de acordarse.",
    audience: "Distribuidoras, tiendas que fían y negocios que venden a crédito a otros negocios.",
    status: "idea",
    commercialModels: ["subscription"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Saldo por cliente con antigüedad de la deuda",
      "Recordatorios de pago programados",
      "Registro de abonos y pagos parciales",
    ],
    benefits: ["Menos dinero detenido en deudas viejas", "Cobrar sin tener que acordarse de todo"],
    limitations: ["Es una idea: todavía no hay código ni demo."],
    faqs: [
      {
        question: "¿Los recordatorios serían automáticos?",
        answer: "Esa es la idea, por correo o WhatsApp; el canal se definiría con los primeros negocios interesados.",
      },
    ],
    relatedSlugs: ["cotizador", "stockflow"],
    isSampleContent: true,
  },
  {
    id: "comanda",
    slug: "comanda",
    name: "Comanda",
    categorySlug: "inventario-y-operaciones",
    shortDescription: "Mesas, comandas y cocina coordinadas para restaurantes pequeños.",
    description: [
      "Comanda es la idea de coordinar sala y cocina en restaurantes pequeños: qué mesa pidió qué, qué está saliendo y qué falta cobrar. Nombre provisional.",
    ],
    problem:
      "En restaurantes pequeños las comandas en papel se pierden, la cocina no sabe el orden de salida y al cobrar hay que reconstruir lo que pidió cada mesa.",
    audience: "Restaurantes, cafeterías y bares pequeños o medianos.",
    status: "idea",
    commercialModels: ["subscription", "custom"],
    pricing: { type: "quote" },
    coverImage: "",
    screenshots: [],
    features: [
      "Mapa de mesas con su estado",
      "Comandas que llegan a cocina en orden",
      "Cuenta por mesa lista para cobrar",
    ],
    benefits: ["Menos platos olvidados o repetidos", "Cobrar sin reconstruir el pedido"],
    limitations: ["Es una idea: todavía no hay código ni demo."],
    faqs: [
      {
        question: "¿Necesitaría pantallas en la cocina?",
        answer: "Se pensaría para funcionar con una tableta o incluso un celular; es parte de lo que se validaría.",
      },
    ],
    relatedSlugs: ["mostrador", "pedido-directo"],
    isSampleContent: true,
  },
];
