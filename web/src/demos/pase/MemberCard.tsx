import { expiryText, formatDayFull, memberStatus, statusLabel, type Club, type Member, type Status } from "./data";

const BADGE: Record<Status, string> = {
  active: "text-success",
  expiring: "text-warning",
  expired: "text-danger",
  frozen: "text-brand-ink",
  left: "text-text-muted",
};

/** El socio como tarjeta de membresía: es la pieza central de la demo (lista, ficha, entrada y comprobante). */
export function MemberCard({ member, today, club, large = false }: { member: Member; today: string; club: Club; large?: boolean }) {
  const status = memberStatus(member, today);
  return (
    <div
      className={`relative overflow-hidden rounded-xl p-4 text-brand-contrast shadow-sm ring-1 ring-border-strong ${large ? "sm:p-6" : ""}`}
      style={{ backgroundImage: "linear-gradient(135deg, var(--color-brand) 0%, var(--color-brand-soft) 100%)" }}
    >
      <span aria-hidden="true" className="pointer-events-none absolute -top-10 -right-8 size-32 rounded-full bg-white/35" />
      <span aria-hidden="true" className="pointer-events-none absolute -right-2 -bottom-12 size-28 rounded-full bg-white/25" />
      <div className="relative flex items-start justify-between gap-2">
        <p className="truncate text-[12px] font-semibold tracking-wide uppercase opacity-90">{club.name}</p>
        <span className={`shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap ${BADGE[status]}`}>{statusLabel(member, today)}</span>
      </div>
      <p className={`relative mt-3 truncate font-display text-text ${large ? "text-3xl" : "text-xl"}`}>{member.name}</p>
      <p className="relative mt-0.5 truncate text-[13px] opacity-90">
        {member.code} · {member.planName}
      </p>
      <div className="relative mt-4 flex items-end justify-between gap-2 text-[13px]">
        <div>
          <p className="opacity-85">{member.freezeSince ? "Vencimiento (al reactivar se corre)" : "Vence"}</p>
          <p className="font-semibold tabular-nums">{formatDayFull(member.expires)}</p>
        </div>
        <div className="text-right">
          {member.entries !== null && <p className="font-semibold tabular-nums">{member.entries} {member.entries === 1 ? "entrada" : "entradas"}</p>}
          <p className="opacity-90">{status === "left" ? "" : expiryText(member, today)}</p>
        </div>
      </div>
    </div>
  );
}
