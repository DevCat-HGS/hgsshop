import { useEffect, useState } from "react";
import { usePersistentState } from "@/demos/kit/storage";
import { buildSeed, SLUG, type Bundle, type BusinessSettings, type Customer, type PriceItem, type Quote } from "./data";

/** Estado persistido de Cotizador. La semilla se genera una vez por montaje (fechas relativas a hoy). */
export function useCotizadorStore() {
  const [seed] = useState(buildSeed);
  const [items, setItems] = usePersistentState<PriceItem[]>(SLUG, "precios.v1", () => seed.items);
  const [bundles, setBundles] = usePersistentState<Bundle[]>(SLUG, "paquetes.v1", () => seed.bundles);
  const [customers, setCustomers] = usePersistentState<Customer[]>(SLUG, "clientes.v1", () => seed.customers);
  const [quotes, setQuotes] = usePersistentState<Quote[]>(SLUG, "cotizaciones.v1", () => seed.quotes);
  const [business, setBusiness] = usePersistentState<BusinessSettings>(SLUG, "negocio.v1", () => seed.business);
  const now = useNow();
  return { items, setItems, bundles, setBundles, customers, setCustomers, quotes, setQuotes, business, setBusiness, now };
}

export type CotizadorStore = ReturnType<typeof useCotizadorStore>;

/** Hora actual, refrescada cada minuto para que "vencida" se actualice sola. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
