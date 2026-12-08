import { useMemo } from "react";
import { Btn } from "@/demos/kit/ui";
import { qrSvg } from "@/demos/clientia/qr";
import { carnetPayload, formatDayFull, type Club, type Member } from "./data";

/*
 * Carné imprimible con el código QR del socio, generado en el navegador (sin servicios externos). El QR lleva solo
 * el código ("S-001"): un lector que escribe lo leído en el campo de Asistencia registra la entrada. Al imprimir
 * solo queda el carné, en tamaño de tarjeta.
 */
const PRINT_CSS = `
@media print {
  @page { size: letter; margin: 14mm; }
  *:has(.ps-carnet) { display: block !important; height: auto !important; min-height: 0 !important; max-height: none !important; overflow: visible !important; position: static !important; padding: 0 !important; margin: 0 !important; border: 0 !important; background: #fff !important; box-shadow: none !important; width: auto !important; max-width: none !important; }
  *:has(.ps-carnet) > :not(:has(.ps-carnet)):not(.ps-carnet) { display: none !important; }
  .ps-carnet { margin: 0 !important; width: 90mm !important; border: 1px solid #999 !important; background: #fff !important; color: #111 !important; break-inside: avoid; }
  .ps-carnet * { color: #111 !important; border-color: #bbb !important; background: transparent !important; }
  .ps-carnet .ps-muted { color: #555 !important; }
  .ps-no-print { display: none !important; }
}
`;

export function Carnet({ member, club }: { member: Member; club: Club }) {
  const svg = useMemo(() => {
    try {
      return qrSvg(carnetPayload(member));
    } catch {
      return null;
    }
  }, [member]);
  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>
      <div className="ps-no-print flex flex-col gap-2">
        <p className="text-sm text-text-muted">El código QR lleva el código del socio. En Asistencia, escribe o pega el código leído para registrar la entrada.</p>
        <div className="flex justify-end">
          <Btn variant="primary" onClick={() => window.print()}>
            Imprimir carné
          </Btn>
        </div>
      </div>
      <article aria-label={`Carné de ${member.name}`} className="ps-carnet mx-auto flex w-full max-w-sm items-center gap-4 rounded-xl border border-border-strong bg-bg p-4">
        <div className="min-w-0 flex-1">
          <p className="ps-muted truncate text-[12px] font-semibold tracking-wide text-text-muted uppercase">{club.name}</p>
          <p className="mt-1 font-display text-xl leading-tight text-text">{member.name}</p>
          <p className="mt-1 text-sm font-semibold text-text tabular-nums">{member.code}</p>
          <p className="ps-muted text-[12px] text-text-muted">{member.planName}</p>
          <p className="ps-muted mt-2 text-[12px] text-text-muted">Socio desde {formatDayFull(member.joined)}</p>
        </div>
        {svg ? (
          <div role="img" aria-label={`Código QR de ${member.code}`} className="size-28 shrink-0 overflow-hidden rounded-md bg-white" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <p className="text-sm text-text-muted">No se pudo generar el QR.</p>
        )}
      </article>
    </div>
  );
}
