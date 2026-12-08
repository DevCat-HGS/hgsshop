import { useEffect, useState } from "react";
import { usePersistentState } from "@/demos/kit/storage";
import { buildSeed, SLUG, type CashClose, type Clock, type Dish, type Line, type Sale, type Table, type Ticket } from "./data";

/** Estado persistido de Comanda. La semilla se genera una vez por montaje (horas relativas a ahora). */
export function useComandaStore(clock: Clock = Date.now) {
  const [seed] = useState(() => buildSeed(clock()));
  const [tables, setTables] = usePersistentState<Table[]>(SLUG, "mesas.v1", () => seed.tables);
  const [dishes, setDishes] = usePersistentState<Dish[]>(SLUG, "carta.v1", () => seed.dishes);
  const [lines, setLines] = usePersistentState<Line[]>(SLUG, "pedidos.v1", () => seed.lines);
  const [tickets, setTickets] = usePersistentState<Ticket[]>(SLUG, "comandas.v1", () => seed.tickets);
  const [sales, setSales] = usePersistentState<Sale[]>(SLUG, "ventas.v1", () => seed.sales);
  const [closes, setCloses] = usePersistentState<CashClose[]>(SLUG, "cierres.v1", () => seed.closes);
  const now = useNow(clock);

  return { tables, setTables, dishes, setDishes, lines, setLines, tickets, setTickets, sales, setSales, closes, setCloses, now, clock };
}

export type ComandaStore = ReturnType<typeof useComandaStore>;

/** Hora actual, refrescada cada segundo para que los cronómetros avancen. El reloj es inyectable en pruebas. */
function useNow(clock: Clock) {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(clock()), 1000);
    return () => window.clearInterval(timer);
  }, [clock]);
  return now;
}
