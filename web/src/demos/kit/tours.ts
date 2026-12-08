/**
 * Recorrido de la primera visita: qué probar en cada demo, en pocos pasos. Solo texto; cada paso lleva a una
 * acción concreta que muestra el valor del producto.
 */
export interface TourStep {
  title: string;
  body: string;
}

export const tours: Record<string, TourStep[]> = {
  stockflow: [
    { title: "Bienvenido a StockFlow", body: "Es el inventario de una ferretería ficticia. Todo lo que hagas se guarda solo en este navegador." },
    { title: "Registra un movimiento", body: "En Movimientos, registra una salida de un producto y mira cómo cambian el stock, las alertas del Panel y el historial." },
    { title: "Pide a tu proveedor", body: "En Compras, la sugerencia calcula cuánto pedir según la rotación y el plazo del proveedor. Crea la orden, recíbela en parte y mira cómo cambian el stock y el costo promedio." },
    { title: "Cambia de rol", body: "Abajo en el menú, \"Usar la demo como\" cambia de usuario. Con Marta (caja) verás que no puede registrar entradas." },
  ],
  clientia: [
    { title: "Bienvenido a Clientia", body: "Es la agenda de un centro de estética ficticio con dos profesionales. Todo se guarda solo en este navegador." },
    { title: "Agenda una cita", body: "En Agenda, haz clic en una franja libre. Intenta luego ocupar un horario ya tomado o el almuerzo: Clientia no lo deja." },
    { title: "Mira la ficha de un cliente", body: "En Clientes, abre una ficha: próximas citas, historial, gasto e inasistencias en un solo lugar." },
    { title: "Reserva como cliente", body: "En Reservas en línea, abre \"Así la ve tu cliente\" y pide una cita. Después confírmala en Solicitudes y aparece en la Agenda." },
  ],
  roboacademy: [
    { title: "Bienvenido a RoboAcademy", body: "Es una academia ficticia con cuatro grupos. Todo lo que hagas se guarda solo en este navegador." },
    { title: "Toma asistencia", body: "En Asistencia, elige un grupo y una sesión, y marca presentes y ausentes. El Panel muestra quién está en riesgo." },
    { title: "Registra un pago", body: "En Pagos, marca como pagada una mensualidad pendiente y mira cómo cambia el recaudo." },
    { title: "Inscribe a un aspirante", body: "En Inscripciones, llena el formulario como lo vería un acudiente e inscribe al aspirante en un grupo con cupo. Luego míralo en el Portal del acudiente." },
  ],
  taskpro: [
    { title: "Bienvenido a TaskPro", body: "Es el panel de un desarrollador independiente con varios proyectos. Todo se guarda solo en este navegador." },
    { title: "Mueve una tarea", body: "En el Tablero, crea una tarea y muévela de columna con las flechas o arrastrándola." },
    { title: "Mide tu tiempo", body: "En Hoy, inicia el temporizador de una tarea, recarga la página y verás que sigue contando." },
    { title: "Cobra tus horas", body: "En Cobros, genera una cuenta de cobro con las horas facturables de un cliente y márcala como enviada: esas horas ya no se cobran dos veces." },
  ],
  cotizador: [
    { title: "Bienvenido a Cotizador", body: "Es el cotizador de un estudio de remodelación ficticio. Todo se guarda solo en este navegador." },
    { title: "Arma una cotización", body: "En Cotizaciones, crea una nueva: elige un cliente, agrega ítems de la lista de precios, aplica un descuento y el IVA, y mira cómo cambian los totales al instante." },
    { title: "Envíala y haz seguimiento", body: "Márcala como enviada y luego como aceptada o rechazada. El Panel muestra el valor en juego, la tasa de aceptación y las que vencen pronto." },
    { title: "Imprímela", body: "Abre una cotización y pulsa Imprimir: en papel sale solo el documento, con la marca del negocio, el número, los totales y las condiciones." },
  ],
  cartera: [
    { title: "Bienvenido a Cartera", body: "Es la cartera de una distribuidora ficticia que vende a crédito. Todo lo que hagas se guarda solo en este navegador." },
    { title: "Mira quién debe", body: "El Panel muestra lo que falta por cobrar, lo vencido y la antigüedad de las deudas. Abre una cuenta vencida desde Cuentas." },
    { title: "Registra un abono", body: "En el detalle de una cuenta, registra un abono parcial. No te deja pasar del saldo; con \"Marcar pagada\" se cierra de una vez." },
    { title: "Recuerda el pago", body: "En Recordatorios, mira el mensaje que se armaría con los datos de la cuenta y simula el envío. En la demo nunca se envía nada real." },
  ],
  comanda: [
    { title: "Bienvenido a Comanda", body: "Es el salón de un restaurante ficticio con ocho mesas. Todo se guarda solo en este navegador." },
    { title: "Toma un pedido", body: "En Mesas, abre una mesa libre, agrega platos con notas como \"sin cebolla\" y envíalos a cocina." },
    { title: "Sácalo de cocina", body: "En Cocina, cada comanda lleva su cronómetro. Toca el botón grande para pasarla de nueva a preparando, lista y entregada." },
    { title: "Divide y cobra", body: "En la cuenta de una mesa, divídela en partes iguales o por ítems, ajusta la propina y cobra. La mesa queda libre y la venta entra al Reporte." },
  ],
  pase: [
    { title: "Bienvenido a Pase", body: "Es el control de membresías de un club ficticio. Cada socio es una tarjeta con su plan y su vencimiento. Todo se guarda solo en este navegador." },
    { title: "Recibe a un socio", body: "En Asistencia, escribe un documento o un código (por ejemplo S-009). Pase deja entrar, o avisa si la membresía está vencida o sin entradas." },
    { title: "Renueva una membresía", body: "En Pagos, registra el pago de un socio por vencer: el vencimiento se corre desde la fecha actual y puedes imprimir el comprobante." },
    { title: "Congela y avisa", body: "En Socios, congela una membresía y reactívala: los días congelados se suman al vencimiento. En Avisos verás los mensajes de vencimiento, simulados." },
  ],
  imeon: [
    { title: "Bienvenido a la maqueta de Imeon", body: "Es una maqueta ilustrativa de una tienda de iPhone ficticia en Medellín, con datos inventados guardados solo en este navegador. El producto real, con tu propia cuenta de prueba de 7 días, está en imeon.shop." },
    { title: "Registra un equipo", body: "En Equipos, crea uno nuevo. El IMEI se valida (15 dígitos y dígito de control) y no deja repetir uno que ya existe. Cada equipo guarda un historial que solo crece." },
    { title: "Vende con pagos mixtos", body: "En Punto de venta, busca por IMEI o código, agrega al carrito y reparte el pago entre efectivo, transferencia y tarjeta: tienen que cuadrar con el total. La venta crea la garantía del equipo." },
    { title: "Cambia de usuario", body: "Abajo en el menú, \"Usar la demo como\" cambia de usuario. El vendedor no ve costos ni cierra la caja; en Caja, el propietario hace el arqueo del día." },
  ],
};
