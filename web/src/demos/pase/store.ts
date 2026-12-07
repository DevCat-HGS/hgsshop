import { useEffect, useState } from "react";
import { usePersistentState, uid } from "@/demos/kit/storage";
import {
  applyCheckIn,
  buildSeed,
  canFreeze,
  canRenew,
  dayKey,
  evaluateCheckIn,
  freezeMember,
  nextReceiptNumber,
  registerPayment,
  SLUG,
  unfreezeMember,
  type Attendance,
  type CheckInOutcome,
  type Club,
  type Member,
  type Method,
  type NoticeSettings,
  type Payment,
  type Plan,
} from "./data";

/** Estado persistido de Pase. La semilla se genera una vez por montaje (fechas relativas a hoy). */
export function usePaseStore() {
  const [seed] = useState(() => buildSeed());
  const [club, setClub] = usePersistentState<Club>(SLUG, "club.v1", () => seed.club);
  const [plans, setPlans] = usePersistentState<Plan[]>(SLUG, "planes.v1", () => seed.plans);
  const [members, setMembers] = usePersistentState<Member[]>(SLUG, "socios.v1", () => seed.members);
  const [payments, setPayments] = usePersistentState<Payment[]>(SLUG, "pagos.v1", () => seed.payments);
  const [attendance, setAttendance] = usePersistentState<Attendance[]>(SLUG, "asistencia.v1", () => seed.attendance);
  const [notices, setNotices] = usePersistentState<NoticeSettings>(SLUG, "avisos.v1", () => seed.notices);
  const [sent, setSent] = usePersistentState<string[]>(SLUG, "enviados.v1", () => seed.sent);
  const now = useNow();

  return { club, setClub, plans, setPlans, members, setMembers, payments, setPayments, attendance, setAttendance, notices, setNotices, sent, setSent, now, today: dayKey(now) };
}

export type PaseStore = ReturnType<typeof usePaseStore>;

/** Hora actual, refrescada cada minuto para que los estados cambien solos al pasar la medianoche. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** Registra un pago y renueva la membresía. Devuelve el pago, o el motivo por el que no se puede. */
export function payMembership(store: PaseStore, memberId: string, planId: string, method: Method): { payment: Payment } | { error: string } {
  const member = store.members.find((m) => m.id === memberId);
  const plan = store.plans.find((p) => p.id === planId);
  if (!member) return { error: "Elige el socio que paga." };
  if (!plan) return { error: "Elige el plan que se paga." };
  const blocked = canRenew(member);
  if (blocked) return { error: blocked };
  const { member: renewed, payment } = registerPayment(member, plan, method, store.today, nextReceiptNumber(store.payments), uid("pg"));
  store.setMembers((list) => list.map((m) => (m.id === memberId ? renewed : m)));
  store.setPayments((list) => [payment, ...list]);
  return { payment };
}

/** Entrada en el mostrador: si procede, la anota y descuenta la entrada de un pase por clases. */
export function checkInMember(store: PaseStore, member: Member): CheckInOutcome {
  const already = store.attendance.some((a) => a.memberId === member.id && a.day === store.today);
  const outcome = evaluateCheckIn(member, store.today, already);
  if (outcome.kind === "ok") {
    store.setAttendance((list) => [...list, { id: uid("a"), memberId: member.id, day: store.today, at: Date.now() }]);
    store.setMembers((list) => list.map((m) => (m.id === member.id ? applyCheckIn(m) : m)));
  }
  return outcome;
}

export function freezeById(store: PaseStore, memberId: string): string | null {
  const member = store.members.find((m) => m.id === memberId);
  if (!member) return "No se encontró el socio.";
  const problem = canFreeze(member, store.today);
  if (problem) return problem;
  store.setMembers((list) => list.map((m) => (m.id === memberId ? freezeMember(m, store.today) : m)));
  return null;
}

/** Reactiva una membresía congelada; devuelve los días que se sumaron al vencimiento. */
export function unfreezeById(store: PaseStore, memberId: string): number {
  const member = store.members.find((m) => m.id === memberId);
  if (!member) return 0;
  const { member: next, days } = unfreezeMember(member, store.today);
  store.setMembers((list) => list.map((m) => (m.id === memberId ? next : m)));
  return days;
}
