import { downloadCsv } from "@/demos/kit/csv";
import { agingBuckets, ageDays, balance, debtorName, invoiceCode, paidTotal, STATUS_LABEL, statusOf, type Day, type Debtor, type Invoice } from "./data";

export function exportInvoices(invoices: Invoice[], debtors: Debtor[], today: Day) {
  downloadCsv(
    "cartera-cuentas",
    ["Cuenta", "Cliente", "Documento", "Concepto", "Emisión", "Vencimiento", "Valor (COP)", "Abonado (COP)", "Saldo (COP)", "Antigüedad (días)", "Estado", "Motivo de anulación"],
    invoices.map((i) => [
      invoiceCode(i.number),
      debtorName(debtors, i.debtorId),
      debtors.find((d) => d.id === i.debtorId)?.document ?? "",
      i.concept,
      i.issued,
      i.due,
      i.amount,
      paidTotal(i),
      balance(i),
      balance(i) > 0 ? ageDays(i, today) : "",
      STATUS_LABEL[statusOf(i, today)],
      i.voided?.reason ?? "",
    ]),
  );
}

export function exportAging(invoices: Invoice[], today: Day) {
  const rows = agingBuckets(invoices, today);
  downloadCsv(
    `cartera-antiguedad-${today}`,
    ["Tramo", "Cuentas", "Saldo (COP)"],
    rows.map((r) => [r.bucket.label, r.count, r.amount]),
  );
}

