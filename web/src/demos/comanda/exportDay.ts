import { downloadCsv } from "@/demos/kit/csv";
import { formatTime } from "@/demos/kit/format";
import { PAY_LABEL, salesOfDay, type Sale } from "./data";

export const methodsOf = (s: Sale) => [...new Set(s.payments.map((p) => PAY_LABEL[p.method]))].join(", ");

/** Descarga las ventas de hoy: una fila por cuenta cobrada. */
export function exportDay(sales: Sale[], now: number) {
  const rows = salesOfDay(sales, now)
    .sort((a, b) => a.closedAt - b.closedAt)
    .map((s) => [formatTime(s.closedAt), s.tableName, s.guests, s.subtotal, s.tip, s.total, methodsOf(s)]);
  downloadCsv("comanda-ventas-del-dia", ["Hora", "Mesa", "Personas", "Subtotal", "Propina", "Total", "Medios de pago"], rows);
}
