import { useEffect, useState } from "react";
import { usePersistentState } from "@/demos/kit/storage";
import { buildSeed, SLUG, toDay, type Debtor, type Invoice, type ReminderSettings, type SentEntry } from "./data";

/** Estado persistido de Cartera. La semilla se genera una vez por montaje (fechas relativas a hoy). */
export function useCarteraStore() {
  const [seed] = useState(() => buildSeed());
  const [debtors, setDebtors] = usePersistentState<Debtor[]>(SLUG, "clientes.v1", () => seed.debtors);
  const [invoices, setInvoices] = usePersistentState<Invoice[]>(SLUG, "cuentas.v1", () => seed.invoices);
  const [reminders, setReminders] = usePersistentState<ReminderSettings>(SLUG, "recordatorios.v1", () => seed.reminders);
  const [sent, setSent] = usePersistentState<SentEntry[]>(SLUG, "enviados.v1", () => seed.sent);
  const [business] = usePersistentState(SLUG, "negocio.v1", () => seed.business);
  const today = useToday();

  return { debtors, setDebtors, invoices, setInvoices, reminders, setReminders, sent, setSent, business, today };
}

export type CarteraStore = ReturnType<typeof useCarteraStore>;

/** El día de hoy, revisado cada minuto para que los estados cambien solos al pasar la medianoche. */
function useToday() {
  const [today, setToday] = useState(() => toDay(Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => setToday(toDay(Date.now())), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}
