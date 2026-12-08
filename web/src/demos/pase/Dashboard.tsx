import { formatMoney, formatTime } from "@/demos/kit/format";
import { Btn, Empty, Panel, Pill, Stat } from "@/demos/kit/ui";
import { dashboardStats, expiryText, memberStatus, STATUS_TONE, statusLabel } from "./data";
import type { PaseStore } from "./store";

export function Dashboard({ store, onOpenMember, onPay, onGo }: { store: PaseStore; onOpenMember: (id: string) => void; onPay: (memberId: string) => void; onGo: (view: "asistencia" | "avisos") => void }) {
  const { members, payments, attendance, today } = store;
  const stats = dashboardStats(members, payments, attendance, today);
  const expiring = members
    .filter((m) => memberStatus(m, today) === "expiring")
    .sort((a, b) => a.expires.localeCompare(b.expires));
  const todays = attendance.filter((a) => a.day === today).sort((a, b) => b.at - a.at);
  const expired = members.filter((m) => memberStatus(m, today) === "expired").sort((a, b) => b.expires.localeCompare(a.expires));

  return (
    <div className="flex flex-col gap-4">
      {members.length === 0 && (
        <p role="note" className="rounded-xl border border-border bg-brand-muted px-4 py-3 text-sm text-text">
          El club está vacío. Crea tu primer socio en Socios, o impórtalos desde un CSV.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Socios activos" value={stats.active} detail={`${stats.frozen} congelados`} />
        <Stat label="Vencen esta semana" value={stats.expiringWeek} tone={stats.expiringWeek ? "warning" : undefined} detail="en 7 días o menos" />
        <Stat label="Vencidos" value={stats.expired} tone={stats.expired ? "danger" : undefined} detail="sin entrada hasta renovar" />
        <Stat label="Entradas de hoy" value={stats.attendanceToday} />
        <Stat label="Ingresos del mes" value={formatMoney(stats.incomeMonth)} />
        <Stat label="Altas y bajas del mes" value={`+${stats.joinedMonth} / −${stats.leftMonth}`} tone={stats.joinedMonth > stats.leftMonth ? "success" : undefined} detail="socios nuevos / que se fueron" />
      </div>

      <div className={`grid gap-4 ${expired.length > 0 ? "lg:grid-cols-3" : "xl:grid-cols-2"}`}>
        <Panel
          title="Por vencer esta semana"
          actions={
            <Btn size="sm" variant="ghost" onClick={() => onGo("avisos")}>
              Ver avisos
            </Btn>
          }
        >
          {expiring.length === 0 ? (
            <Empty>Nadie vence en los próximos 7 días.</Empty>
          ) : (
            <ul className="-m-2 flex flex-col">
              {expiring.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-2">
                  <button type="button" onClick={() => onOpenMember(m.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-semibold text-text hover:underline">{m.name}</span>
                    <span className="block truncate text-[12px] text-text-muted">
                      {m.planName} · {expiryText(m, today)}
                    </span>
                  </button>
                  <Btn size="sm" onClick={() => onPay(m.id)} aria-label={`Renovar a ${m.name}`}>
                    Renovar
                  </Btn>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Entraron hoy"
          actions={
            <Btn size="sm" variant="ghost" onClick={() => onGo("asistencia")}>
              Ir al mostrador
            </Btn>
          }
        >
          {todays.length === 0 ? (
            <Empty>Todavía no ha entrado nadie hoy.</Empty>
          ) : (
            <ul className="-m-2 flex flex-col">
              {todays.slice(0, 8).map((a) => {
                const m = members.find((x) => x.id === a.memberId);
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 rounded-md px-2 py-2 text-sm">
                    <span className="min-w-0 truncate font-semibold text-text">{m?.name ?? "Socio eliminado"}</span>
                    <span className="shrink-0 text-text-muted tabular-nums">{formatTime(a.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {expired.length > 0 && (
          <Panel title="Vencidos">
            <ul className="-m-2 flex flex-col">
              {expired.slice(0, 6).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-2">
                  <button type="button" onClick={() => onOpenMember(m.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-semibold text-text hover:underline">{m.name}</span>
                    <span className="block truncate text-[12px] text-text-muted">{expiryText(m, today)}</span>
                  </button>
                  <Pill tone={STATUS_TONE.expired}>{statusLabel(m, today)}</Pill>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </div>
  );
}
