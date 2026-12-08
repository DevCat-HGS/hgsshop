import { useEffect, useState } from "react";
import { usePersistentState } from "@/demos/kit/storage";
import { buildSeed, SLUG, toDay, type CashClose, type Device, type Sale, type ServiceOrder, type User, type Warranty } from "./data";

/** Estado persistido de Imeon. La semilla se genera una vez por montaje (fechas relativas a hoy). */
export function useImeonStore() {
  const [seed] = useState(() => buildSeed());
  const [users] = usePersistentState<User[]>(SLUG, "usuarios.v1", () => seed.users);
  const [userId, setUserId] = usePersistentState<string>(SLUG, "usuario-activo.v1", () => seed.users[0].id);
  const [devices, setDevices] = usePersistentState<Device[]>(SLUG, "equipos.v1", () => seed.devices);
  const [sales, setSales] = usePersistentState<Sale[]>(SLUG, "ventas.v1", () => seed.sales);
  const [warranties, setWarranties] = usePersistentState<Warranty[]>(SLUG, "garantias.v1", () => seed.warranties);
  const [orders, setOrders] = usePersistentState<ServiceOrder[]>(SLUG, "ordenes.v1", () => seed.orders);
  const [closes, setCloses] = usePersistentState<CashClose[]>(SLUG, "cierres.v1", () => seed.closes);
  const today = useToday();
  const currentUser = users.find((u) => u.id === userId) ?? users[0];

  return { users, currentUser, setUserId, devices, setDevices, sales, setSales, warranties, setWarranties, orders, setOrders, closes, setCloses, today };
}

export type ImeonStore = ReturnType<typeof useImeonStore>;

/** El día de hoy, revisado cada minuto para que los estados cambien solos al pasar la medianoche. */
function useToday() {
  const [today, setToday] = useState(() => toDay(Date.now()));
  useEffect(() => {
    const timer = window.setInterval(() => setToday(toDay(Date.now())), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}