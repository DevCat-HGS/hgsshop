import { useRef, useState } from "react";
import { formatTime, matches } from "@/demos/kit/format";
import { Btn, Empty, Field, inputClass, Panel } from "@/demos/kit/ui";
import { findByCodeOrDocument, formatDay, formatDayFull, type CheckInOutcome, type Member } from "./data";
import { MemberCard } from "./MemberCard";
import { checkInMember, type PaseStore } from "./store";

type Result = { kind: "none"; query: string } | { kind: "many"; query: string; names: string[] } | { kind: "member"; member: Member; outcome: CheckInOutcome };

const REASON: Record<Exclude<CheckInOutcome["kind"], "ok">, string> = {
  duplicate: "Ya registró su entrada hoy. No se descuenta otra.",
  expired: "Su membresía está vencida.",
  no_entries: "Se le acabaron las entradas del pase.",
  frozen: "Su membresía está congelada. Hay que reactivarla primero.",
  left: "Está dado de baja.",
};

/** Mostrador: escribe un documento o un código y Pase dice si puede entrar. */
export function CheckIn({ store, notify, onPay, onOpenMember }: { store: PaseStore; notify: (msg: string) => void; onPay: (memberId: string) => void; onOpenMember: (id: string) => void }) {
  const { members, attendance, today } = store;
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [day, setDay] = useState(today);
  const inputRef = useRef<HTMLInputElement>(null);

  function submit() {
    const q = query.trim();
    if (!q) return;
    let member = findByCodeOrDocument(members, q);
    if (!member) {
      const byName = members.filter((m) => matches(m.name, q));
      if (byName.length > 1) {
        setResult({ kind: "many", query: q, names: byName.slice(0, 5).map((m) => `${m.name} (${m.code})`) });
        return;
      }
      member = byName[0];
    }
    if (!member) {
      setResult({ kind: "none", query: q });
    } else {
      const outcome = checkInMember(store, member);
      setResult({ kind: "member", member, outcome });
      if (outcome.kind === "ok") notify(`Entrada registrada: ${member.name}`);
      setQuery("");
    }
    inputRef.current?.focus();
  }

  const dayList = attendance
    .filter((a) => a.day === day)
    .sort((a, b) => b.at - a.at)
    .map((a) => ({ a, member: members.find((m) => m.id === a.memberId) }));

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="flex flex-col gap-4">
        <Panel title="Entrada en el mostrador">
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="flex flex-wrap items-end gap-2"
          >
            <Field label="Documento o código del socio" className="min-w-0 flex-1" hint="Por ejemplo 1020304051 o S-001. También sirve el nombre.">
              {(id) => <input id={id} ref={inputRef} autoFocus className={`${inputClass} py-3 text-base`} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />}
            </Field>
            <Btn variant="primary" type="submit" className="mb-[22px] py-3">
              Registrar entrada
            </Btn>
          </form>
        </Panel>

        <div role="region" aria-label="Resultado de la entrada" aria-live="polite">
          {result?.kind === "none" && (
            <p className="rounded-xl border border-border-strong bg-surface px-4 py-3 text-sm text-text">
              No encontramos a nadie con "{result.query}". Revisa el documento o el código, o <strong>crea al socio</strong> en la sección Socios.
            </p>
          )}
          {result?.kind === "many" && (
            <p className="rounded-xl border border-border-strong bg-surface px-4 py-3 text-sm text-text">
              Hay varios socios con ese nombre: {result.names.join(", ")}. Escribe el documento o el código.
            </p>
          )}
          {result?.kind === "member" && <MemberResult store={store} result={result} onPay={onPay} onOpenMember={onOpenMember} />}
        </div>
      </div>

      <Panel
        title={day === today ? "Asistencia de hoy" : `Asistencia del ${formatDayFull(day)}`}
        actions={
          <input type="date" aria-label="Día de la asistencia" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} className={`${inputClass} w-auto py-1 text-[13px]`} />
        }
      >
        <p className="mb-2 text-[13px] text-text-muted tabular-nums">
          {dayList.length} {dayList.length === 1 ? "entrada" : "entradas"} · {formatDay(day)}
        </p>
        {dayList.length === 0 ? (
          <Empty>Nadie ha entrado este día.</Empty>
        ) : (
          <ul aria-label="Entradas del día" className="flex flex-col gap-1">
            {dayList.map(({ a, member }) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-md bg-bg px-3 py-2 text-sm">
                {member ? (
                  <button type="button" onClick={() => onOpenMember(member.id)} className="min-w-0 truncate text-left font-semibold text-text hover:underline">
                    {member.name}
                  </button>
                ) : (
                  <span className="text-text-muted">Socio eliminado</span>
                )}
                <span className="shrink-0 text-text-muted tabular-nums">{formatTime(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function MemberResult({ store, result, onPay, onOpenMember }: { store: PaseStore; result: Extract<Result, { kind: "member" }>; onPay: (memberId: string) => void; onOpenMember: (id: string) => void }) {
  const { member, outcome } = result;
  const ok = outcome.kind === "ok";
  const shown: Member = ok && outcome.entriesLeft !== null ? { ...member, entries: outcome.entriesLeft } : member;
  const canCharge = outcome.kind === "expired" || outcome.kind === "no_entries";
  return (
    <div className={`flex flex-col gap-3 rounded-xl border-2 bg-surface p-4 ${ok ? "border-success" : outcome.kind === "duplicate" ? "border-warning" : "border-danger"}`}>
      <p className={`text-lg font-semibold ${ok ? "text-success" : outcome.kind === "duplicate" ? "text-warning" : "text-danger"}`}>
        {ok ? `Puede entrar, ${member.name.split(" ")[0]}` : outcome.kind === "duplicate" ? "Ya entró hoy" : "No puede entrar"}
      </p>
      {!ok && (
        <p className="text-sm text-text">
          {REASON[outcome.kind as Exclude<CheckInOutcome["kind"], "ok">]}
          {outcome.kind === "expired" && ` Venció el ${formatDayFull(outcome.since)}.`}
        </p>
      )}
      {ok && outcome.entriesLeft !== null && (
        <p className="text-sm text-text">
          Le {outcome.entriesLeft === 1 ? "queda" : "quedan"} <strong>{outcome.entriesLeft}</strong> {outcome.entriesLeft === 1 ? "entrada" : "entradas"} del pase.
        </p>
      )}
      <div className="max-w-sm">
        <MemberCard member={shown} today={store.today} club={store.club} />
      </div>
      <div className="flex flex-wrap gap-2">
        {canCharge && (
          <Btn variant="primary" onClick={() => onPay(member.id)}>
            Registrar pago
          </Btn>
        )}
        <Btn onClick={() => onOpenMember(member.id)}>Ver ficha</Btn>
      </div>
    </div>
  );
}
