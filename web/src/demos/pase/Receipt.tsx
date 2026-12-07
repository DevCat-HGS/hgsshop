import { formatMoney } from "@/demos/kit/format";
import { Btn } from "@/demos/kit/ui";
import { formatDayFull, METHOD_LABEL, receiptCode, type Club, type Member, type Payment } from "./data";

/*
 * Comprobante imprimible. Al imprimir solo queda el comprobante: en cada nivel se ocultan los hermanos de la rama
 * que lo contiene (también dentro de un diálogo), y sale en colores claros.
 */
const PRINT_CSS = `
@media print {
  @page { size: letter; margin: 14mm; }
  *:has(.ps-doc) { display: block !important; height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important; position: static !important; padding: 0 !important; margin: 0 !important; border: 0 !important; background: #fff !important; box-shadow: none !important; width: auto !important; max-width: none !important; }
  *:has(.ps-doc) > :not(:has(.ps-doc)):not(.ps-doc) { display: none !important; }
  .ps-doc { max-width: none !important; border: 0 !important; padding: 0 !important; background: #fff !important; color: #111 !important; font-size: 11pt; }
  .ps-doc * { color: #111 !important; border-color: #bbb !important; background: transparent !important; box-shadow: none !important; }
  .ps-doc .ps-muted { color: #555 !important; }
  .ps-no-print { display: none !important; }
}
`;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 border-b border-border py-1.5">
      <dt className="ps-muted text-text-muted">{label}</dt>
      <dd className="text-right text-text">{value}</dd>
    </div>
  );
}

/** Comprobante de un pago: quién, qué plan, cuánto, y hasta cuándo queda vigente la membresía. */
export function Receipt({ payment, member, club }: { payment: Payment; member: Member | undefined; club: Club }) {
  const code = receiptCode(payment.number);
  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>
      <div className="ps-no-print flex justify-end">
        <Btn variant="primary" onClick={() => window.print()}>
          Imprimir comprobante
        </Btn>
      </div>
      <article aria-label={`Comprobante ${code}`} className="ps-doc mx-auto w-full max-w-xl rounded-xl border border-border bg-bg p-5 text-sm sm:p-7">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div className="min-w-0">
            <p className="font-display text-xl text-text">{club.name}</p>
            <p className="ps-muted text-[12px] text-text-muted">{[club.address, club.phone && `Tel. ${club.phone}`].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="text-right">
            <p className="ps-muted text-[12px] text-text-muted">Comprobante de pago</p>
            <p className="text-lg font-semibold text-text tabular-nums">{code}</p>
          </div>
        </header>
        <dl className="mt-4">
          <Row label="Socio" value={`${payment.memberName}${member ? ` · ${member.code}` : ""}`} />
          {member && <Row label="Documento" value={member.document} />}
          <Row label="Plan" value={payment.planName} />
          <Row label="Fecha del pago" value={formatDayFull(payment.day)} />
          <Row label="Medio de pago" value={METHOD_LABEL[payment.method]} />
          <Row label="Vigente hasta" value={formatDayFull(payment.newExpiry)} />
          {payment.entriesAfter !== null && <Row label="Entradas disponibles" value={String(payment.entriesAfter)} />}
        </dl>
        <p className="mt-4 flex items-baseline justify-between text-text">
          <span className="font-semibold">Total pagado</span>
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(payment.amount)}</span>
        </p>
        <p className="ps-muted mt-5 text-[12px] text-text-subtle">
          Documento de la demo con datos ficticios, sin validez fiscal.
        </p>
      </article>
    </div>
  );
}
