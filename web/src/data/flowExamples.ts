/**
 * Ejemplos ilustrativos de automatizaciones de FlowAuto, dibujados como un flujo de módulos conectados (al
 * estilo de las herramientas de automatización visual). NO son demos en ejecución ni casos de clientes: sirven
 * para explicar qué módulos existen, qué hace cada uno y cómo crece la complejidad. Los nombres de herramientas
 * son genéricos ("Hoja de cálculo", "Correo"): cada proyecto real se diseña con las del cliente.
 */

export type FlowNodeKind = "trigger" | "action" | "logic" | "data" | "notify";

export interface FlowNode {
  id: string;
  kind: FlowNodeKind;
  title: string;
  /** Sistema o herramienta con la que habla este módulo. */
  tool: string;
  /** Qué hace, en una o dos frases. */
  what: string;
  /** Posición en la cuadrícula del lienzo. */
  col: number;
  row: number;
}

export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

export type FlowLevel = 1 | 2 | 3;

export interface FlowExample {
  id: string;
  level: FlowLevel;
  title: string;
  summary: string;
  /** Cómo se hace hoy, a mano. */
  today: string;
  /** Qué cambia con la automatización. */
  result: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export const levelInfo: Record<FlowLevel, { name: string; blurb: string }> = {
  1: { name: "Básico", blurb: "Una cosa pasa y otra se hace. Línea recta, de dos a cuatro módulos, sin decisiones." },
  2: { name: "Intermedio", blurb: "Entran los datos y las decisiones: se calcula, se compara y el flujo toma un camino u otro." },
  3: { name: "Avanzado", blurb: "Varios sistemas a la vez, ramas en paralelo, reintentos y alertas cuando algo falla." },
};

export const kindInfo: Record<FlowNodeKind, { label: string; color: string; description: string; example: string }> = {
  trigger: {
    label: "Disparador",
    color: "#48d6b0",
    description: "Es el que inicia el flujo. Espera un evento (llega un formulario, se paga un pedido) o una hora programada.",
    example: "Nuevo envío del formulario · Cada lunes a las 7:00",
  },
  action: {
    label: "Acción",
    color: "#6ea8ff",
    description: "Hace algo en otra herramienta: crea o actualiza un registro, pide datos a una API, genera un documento.",
    example: "Agregar una fila · Crear la factura",
  },
  logic: {
    label: "Condición",
    color: "#f2c46d",
    description: "Decide el camino. Mira un dato y manda el flujo por una salida u otra, como un «si… entonces…».",
    example: "¿El monto supera el millón? · ¿Coinciden los pagos?",
  },
  data: {
    label: "Datos",
    color: "#b49cff",
    description: "Transforma la información en el camino: suma, cruza, da formato, valida o completa campos faltantes.",
    example: "Calcular el precio · Sumar las ventas",
  },
  notify: {
    label: "Aviso",
    color: "#f49ab8",
    description: "Le cuenta a una persona lo que pasó: un correo, un mensaje, una alerta con el detalle.",
    example: "Confirmar al cliente · Alertar al equipo",
  },
};

export const flowExamples: FlowExample[] = [
  {
    id: "formulario-a-hoja",
    level: 1,
    title: "Del formulario a la hoja de cálculo",
    summary: "Cada envío del formulario queda registrado solo, y quien escribió recibe su confirmación.",
    today: "Alguien abre el correo, copia los datos a mano a una hoja y responde.",
    result: "El dato llega a la hoja en segundos, sin errores de copia, y la persona recibe su respuesta al instante.",
    nodes: [
      { id: "a", kind: "trigger", title: "Nuevo envío del formulario", tool: "Formulario web", what: "Se activa cada vez que alguien envía el formulario de contacto o de pedido.", col: 0, row: 0 },
      { id: "b", kind: "action", title: "Agregar una fila", tool: "Hoja de cálculo", what: "Escribe los campos del envío (nombre, correo, mensaje, fecha) como una fila nueva.", col: 1, row: 0 },
      { id: "c", kind: "notify", title: "Confirmar por correo", tool: "Correo", what: "Envía a la persona un correo de «recibimos tu mensaje» con lo que escribió.", col: 2, row: 0 },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ],
  },
  {
    id: "aviso-de-pedido",
    level: 1,
    title: "Aviso de pedido nuevo al equipo",
    summary: "Cuando entra un pedido, el equipo se entera en el momento y con el resumen listo.",
    today: "Se revisa el panel de la tienda cada tanto, y a veces el pedido espera horas.",
    result: "El equipo recibe el aviso con el detalle del pedido apenas llega.",
    nodes: [
      { id: "a", kind: "trigger", title: "Llega un pedido", tool: "Tienda en línea", what: "Detecta un pedido nuevo en la tienda en el instante en que se crea.", col: 0, row: 0 },
      { id: "b", kind: "data", title: "Armar el resumen", tool: "Datos del pedido", what: "Toma cliente, productos y total, y los deja en un mensaje corto y legible.", col: 1, row: 0 },
      { id: "c", kind: "notify", title: "Avisar al equipo", tool: "Mensajería o correo", what: "Envía el resumen al grupo del equipo para que alguien lo prepare.", col: 2, row: 0 },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ],
  },
  {
    id: "cotizacion-por-monto",
    level: 2,
    title: "Cotización que decide según el monto",
    summary: "Se calcula el precio y, según el valor, la cotización sale sola o pasa antes por una persona.",
    today: "Cada solicitud se calcula a mano en una hoja y se envía después de revisarla toda, sea grande o pequeña.",
    result: "Las cotizaciones pequeñas salen en minutos; solo las grandes llegan a una persona para revisarlas.",
    nodes: [
      { id: "a", kind: "trigger", title: "Solicitud de cotización", tool: "Formulario web", what: "Recibe lo que el cliente pidió: producto, cantidad y datos de contacto.", col: 0, row: 1 },
      { id: "b", kind: "data", title: "Calcular el precio", tool: "Lista de precios", what: "Busca cada producto en la lista de precios, multiplica por la cantidad y suma el total.", col: 1, row: 1 },
      { id: "c", kind: "logic", title: "¿Supera el millón?", tool: "Regla de negocio", what: "Compara el total con el límite de aprobación y manda el flujo por una de dos salidas.", col: 2, row: 1 },
      { id: "d", kind: "notify", title: "Pedir revisión a ventas", tool: "Correo", what: "Avisa a una persona de ventas con el detalle, para que la revise antes de enviarla.", col: 3, row: 0 },
      { id: "e", kind: "action", title: "Enviar la cotización", tool: "Documento PDF y correo", what: "Genera el PDF con la marca del negocio y lo envía al cliente.", col: 3, row: 2 },
      { id: "f", kind: "action", title: "Registrar el seguimiento", tool: "Hoja de cálculo", what: "Anota la solicitud, el monto y el camino que tomó, para saber cuáles se aceptaron.", col: 4, row: 1 },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
      { from: "c", to: "d", label: "Sí" },
      { from: "c", to: "e", label: "No" },
      { from: "d", to: "f" },
      { from: "e", to: "f" },
    ],
  },
  {
    id: "reporte-semanal",
    level: 2,
    title: "Reporte semanal de ventas",
    summary: "Cada lunes el dueño recibe el resumen de la semana y cómo va frente a la anterior.",
    today: "Alguien junta las cifras los lunes, las suma y arma el correo, si le queda tiempo.",
    result: "El reporte llega puntual todas las semanas, siempre con el mismo formato.",
    nodes: [
      { id: "a", kind: "trigger", title: "Cada lunes, 7:00", tool: "Programación", what: "Arranca solo en la hora fijada, sin que nadie lo pida.", col: 0, row: 0 },
      { id: "b", kind: "action", title: "Leer las ventas", tool: "Hoja de cálculo", what: "Trae las ventas registradas de lunes a domingo.", col: 1, row: 0 },
      { id: "c", kind: "data", title: "Sumar y comparar", tool: "Datos", what: "Calcula totales por producto y la variación frente a la semana anterior.", col: 2, row: 0 },
      { id: "d", kind: "notify", title: "Enviar el resumen", tool: "Correo", what: "Manda al dueño un correo con las cifras clave y lo que más subió o bajó.", col: 3, row: 0 },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
      { from: "c", to: "d" },
    ],
  },
  {
    id: "pedido-pagado",
    level: 3,
    title: "Pedido pagado: inventario, factura y cliente",
    summary: "Un pago dispara tres tareas a la vez; si algo falla se reintenta y, si sigue fallando, se avisa.",
    today: "Cada pedido pagado exige descontar el stock, hacer la factura y escribirle al cliente, uno por uno.",
    result: "Las tres tareas corren en paralelo y el equipo solo interviene cuando hay un error real.",
    nodes: [
      { id: "a", kind: "trigger", title: "Pedido pagado", tool: "Pasarela de pago", what: "Se activa cuando la pasarela confirma el pago, no cuando el cliente solo hizo clic.", col: 0, row: 1 },
      { id: "b", kind: "data", title: "Validar y completar", tool: "Datos", what: "Revisa que el pedido esté completo y agrega lo que falte (dirección, documento).", col: 1, row: 1 },
      { id: "c", kind: "action", title: "Descontar inventario", tool: "API de inventario", what: "Resta del stock cada producto vendido. Si no hay existencias, lo marca para revisión.", col: 2, row: 0 },
      { id: "d", kind: "action", title: "Crear la factura", tool: "Sistema de facturación", what: "Genera el documento con el consecutivo correcto y lo guarda.", col: 2, row: 1 },
      { id: "e", kind: "notify", title: "Confirmar al cliente", tool: "Correo o mensajería", what: "Le envía la confirmación con el número de pedido y la factura.", col: 2, row: 2 },
      { id: "f", kind: "logic", title: "¿Todo salió bien?", tool: "Control de errores", what: "Espera a las tres tareas. Si alguna falló, reintenta hasta tres veces antes de dar el pedido por fallido.", col: 3, row: 1 },
      { id: "g", kind: "action", title: "Cerrar el pedido", tool: "Tienda en línea", what: "Marca el pedido como completado y deja el rastro de lo que se hizo.", col: 4, row: 0 },
      { id: "h", kind: "notify", title: "Alertar al equipo", tool: "Mensajería", what: "Avisa con el error exacto y el paso donde ocurrió, para resolverlo sin buscar.", col: 4, row: 2 },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
      { from: "b", to: "d" },
      { from: "b", to: "e" },
      { from: "c", to: "f" },
      { from: "d", to: "f" },
      { from: "e", to: "f" },
      { from: "f", to: "g", label: "Sí" },
      { from: "f", to: "h", label: "No" },
    ],
  },
  {
    id: "conciliacion-de-pagos",
    level: 3,
    title: "Conciliación diaria de pagos",
    summary: "Cada noche se cruzan los movimientos del banco con los pedidos y solo se revisa lo que no cuadra.",
    today: "Alguien compara a mano el extracto con los pedidos de cada día, línea por línea.",
    result: "Lo que coincide se marca solo; las diferencias llegan como incidencias listas para revisar.",
    nodes: [
      { id: "a", kind: "trigger", title: "Cada noche, 11:00", tool: "Programación", what: "Arranca todos los días al cierre, cuando ya están todos los movimientos.", col: 0, row: 1 },
      { id: "b", kind: "action", title: "Traer movimientos", tool: "API del banco", what: "Pide los movimientos del día de la cuenta.", col: 1, row: 0 },
      { id: "c", kind: "action", title: "Traer los pedidos", tool: "Tienda en línea", what: "Pide los pedidos pagados del día con su referencia.", col: 1, row: 2 },
      { id: "d", kind: "data", title: "Cruzar por referencia", tool: "Datos", what: "Empareja cada movimiento con su pedido por referencia y monto.", col: 2, row: 1 },
      { id: "e", kind: "logic", title: "¿Coinciden?", tool: "Regla de negocio", what: "Separa lo que cuadra de lo que tiene diferencia de monto o no aparece.", col: 3, row: 1 },
      { id: "f", kind: "action", title: "Marcar como pagado", tool: "Tienda en línea", what: "Actualiza el pedido a «pagado y conciliado».", col: 4, row: 0 },
      { id: "g", kind: "action", title: "Crear una incidencia", tool: "Hoja de seguimiento", what: "Registra la diferencia con ambos datos a la vista para que una persona la resuelva.", col: 4, row: 2 },
      { id: "h", kind: "notify", title: "Enviar el resumen", tool: "Correo", what: "Manda el balance del día: cuántos cuadraron y cuáles quedaron por revisar.", col: 5, row: 1 },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "a", to: "c" },
      { from: "b", to: "d" },
      { from: "c", to: "d" },
      { from: "d", to: "e" },
      { from: "e", to: "f", label: "Sí" },
      { from: "e", to: "g", label: "No" },
      { from: "f", to: "h" },
      { from: "g", to: "h" },
    ],
  },
];

/** Datos de apoyo para mostrar la complejidad de un flujo: pasos, sistemas distintos y ramas. */
export function flowStats(flow: FlowExample): { steps: number; systems: number; decisions: number } {
  return {
    steps: flow.nodes.length,
    // Solo cuentan los módulos que hablan con una herramienta real; "Datos" y las condiciones son lógica interna.
    systems: new Set(flow.nodes.filter((n) => n.kind !== "data" && n.kind !== "logic").map((n) => n.tool)).size,
    decisions: flow.nodes.filter((n) => n.kind === "logic").length,
  };
}
