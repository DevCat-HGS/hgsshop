import { downloadCsv } from "@/demos/kit/csv";
import { formatMoney } from "@/demos/kit/format";
import { Btn, Panel, Stat } from "@/demos/kit/ui";
import { attendanceByWeekday, formatMonth, incomeByMonth, memberStatus, METHOD_LABEL, receiptCode, retention, STATUS_LABEL, WEEKDAYS } from "./data";
import type { PaseStore } from "./store";

function Bars({ label, rows }: { label: string; rows: { key: string; name: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="text-text-muted">{r.name}</span>
          <span className="h-3 overflow-hidden rounded-full border border-border-strong bg-surface" aria-hidden="true">
            <span className="block h-full rounded-full border border-brand-ink bg-brand" style={{ width: `${Math.max(r.value ? 3 : 0, (r.value / max) * 100)}%` }} />
          </span>
          <span className="min-w-16 text-right font-semibold text-text tabular-nums">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Reports({ store, notify }: { store: PaseStore; notify: (msg: string) => void }) {
  const { members, payments, attendance, today } = store;
  const income = incomeByMonth(payments, today, 6);
  const ret = retention(members, payments, today);
  const byDay = attendanceByWeekday(attendance, today, 8);
  const totalIncome = income.reduce((s, m) => s + m.total, 0);
  // De lunes a domingo, que es como se lee una semana de club.
  const weekOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Ingresos, 6 meses" value={formatMoney(totalIncome)} />
        <Stat label="Retención, 30 días" value={ret.rate === null ? "—" : `${ret.rate} %`} detail={ret.due ? `${ret.renewed} de ${ret.due} membresías que vencieron se renovaron` : "Aún no vence ninguna membresía en ese lapso"} tone={ret.rate !== null && ret.rate < 60 ? "warning" : undefined} />
        <Stat label="Entradas, 8 semanas" value={byDay.reduce((s, n) => s + n, 0)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Ingresos por mes">
          <Bars label="Ingresos por mes" rows={income.map((m) => ({ key: m.month, name: formatMonth(m.month), value: m.total, text: formatMoney(m.total) }))} />
        </Panel>
        <Panel title="Asistencia por día de la semana" actions={<span className="text-[12px] text-text-subtle">Últimas 8 semanas</span>}>
          <Bars label="Asistencia por día de la semana" rows={weekOrder.map((d) => ({ key: String(d), name: WEEKDAYS[d].slice(0, 3), value: byDay[d], text: String(byDay[d]) }))} />
        </Panel>
      </div>

      <Panel title="Exportar a CSV" actions={<span className="text-[12px] text-text-subtle">Abre bien en Excel</span>}>
        <div className="flex flex-wrap gap-2">
          <Btn
            onClick={() => {
              downloadCsv(
                "socios-pase",
                ["Código", "Nombre", "Documento", "Teléfono", "Correo", "Plan", "Vence", "Entradas", "Estado"],
                members.map((m) => [m.code, m.name, m.document, m.phone, m.email, m.planName, m.expires, m.entries, STATUS_LABEL[memberStatus(m, today)]]),
              );
              notify("Socios exportados a CSV");
            }}
          >
            Exportar socios
          </Btn>
          <Btn
            onClick={() => {
              downloadCsv(
                "pagos-pase",
                ["Comprobante", "Fecha", "Socio", "Plan", "Medio", "Total (COP)", "Vigente hasta"],
                payments.map((p) => [receiptCode(p.number), p.day, p.memberName, p.planName, METHOD_LABEL[p.method], p.amount, p.newExpiry]),
              );
              notify("Pagos exportados a CSV");
            }}
          >
            Exportar pagos
          </Btn>
          <Btn
            onClick={() => {
              downloadCsv(
                "asistencia-pase",
                ["Fecha", "Hora", "Código", "Socio"],
                attendance.map((a) => {
                  const m = members.find((x) => x.id === a.memberId);
                  return [a.day, new Date(a.at).toTimeString().slice(0, 5), m?.code ?? "", m?.name ?? "Socio eliminado"];
                }),
              );
              notify("Asistencia exportada a CSV");
            }}
          >
            Exportar asistencia
          </Btn>
        </div>
      </Panel>
    </div>
  );
}
