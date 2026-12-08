import { useRef, useState } from "react";
import { formatMoney } from "@/demos/kit/format";
import { Btn, Dialog, Empty, Field, FormError, inputClass, Panel, Pill, Table } from "@/demos/kit/ui";
import {
  balance,
  buildOutbox,
  DEFAULT_TEMPLATES,
  formatDay,
  invoiceCode,
  newId,
  offsetLabel,
  OUTBOX_LABEL,
  renderTemplate,
  TEMPLATE_VARIABLES,
  TONE_LABEL,
  validateRules,
  validateTemplate,
  type OutboxItem,
  type OutboxState,
  type ReminderRule,
  type ReminderSettings,
  type ReminderTone,
} from "./data";
import type { CarteraStore } from "./store";

const TONES: ReminderTone[] = ["amable", "firme", "ultimo"];
const STATE_TONE = { listo: "warning", programado: "brand", enviado: "success" } as const;
const TABS: { value: OutboxState; label: string }[] = [
  { value: "listo", label: "Listos" },
  { value: "programado", label: "Programados" },
  { value: "enviado", label: "Enviados" },
];

export function Reminders({ store, notify }: { store: CarteraStore; notify: (msg: string) => void }) {
  const { invoices, debtors, reminders, sent, today, business } = store;
  const [tab, setTab] = useState<OutboxState>("listo");
  const [preview, setPreview] = useState<OutboxItem | null>(null);

  const outbox = buildOutbox(reminders, invoices, debtors, sent, today);
  const counts = { listo: 0, programado: 0, enviado: 0 };
  for (const o of outbox) counts[o.state] += 1;
  const shown = outbox.filter((o) => o.state === tab);

  const message = (o: OutboxItem) => renderTemplate(reminders.templates[o.rule.tone], o.invoice, o.debtor, business.name, today, formatMoney);

  function simulate(o: OutboxItem) {
    store.setSent((list) => (list.some((s) => s.key === o.key) ? list : [...list, { key: o.key, at: today }]));
    notify("Envío simulado: no salió nada de tu navegador");
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="note" className="rounded-md border border-border-strong bg-brand-muted px-3 py-2 text-sm text-text">
        <span className="font-semibold">Todo es simulado.</span> Esta demo no envía WhatsApp ni correos: arma el mensaje con los datos de cada cuenta para que veas cómo quedaría.
      </p>

      <Panel title="Bandeja de recordatorios">
        <div role="group" aria-label="Estado de los recordatorios" className="mb-3 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Btn key={t.value} size="sm" variant={tab === t.value ? "primary" : "secondary"} aria-pressed={tab === t.value} onClick={() => setTab(t.value)}>
              {t.label} ({counts[t.value]})
            </Btn>
          ))}
        </div>
        {!reminders.enabled ? (
          <Empty>Los recordatorios están desactivados. Actívalos en "Programación y plantillas".</Empty>
        ) : shown.length === 0 ? (
          <Empty>{tab === "listo" ? "No hay recordatorios listos por ahora." : tab === "programado" ? "No hay recordatorios programados." : "Todavía no has simulado ningún envío."}</Empty>
        ) : (
          <Table label={`Recordatorios ${TABS.find((t) => t.value === tab)?.label.toLowerCase()}`} minWidth="46rem" head={["Cliente", "Cuenta", "Aviso", "Fecha", "Estado", "Acciones"]}>
            {shown.map((o) => (
              <tr key={o.key}>
                <th scope="row" className="font-semibold text-text">
                  {o.debtor?.name ?? "Cliente eliminado"}
                </th>
                <td className="whitespace-nowrap">
                  {invoiceCode(o.invoice.number)}
                  <span className="block text-[12px] text-text-muted tabular-nums">{formatMoney(balance(o.invoice))}</span>
                </td>
                <td className="whitespace-nowrap">
                  {TONE_LABEL[o.rule.tone]}
                  <span className="block text-[12px] text-text-muted">{offsetLabel(o.rule.offset)}</span>
                </td>
                <td className="whitespace-nowrap">{formatDay(o.sendOn, false)}</td>
                <td>
                  <Pill tone={STATE_TONE[o.state]}>{OUTBOX_LABEL[o.state]}</Pill>
                </td>
                <td>
                  <div className="flex gap-1">
                    <Btn size="sm" variant="ghost" onClick={() => setPreview(o)} aria-label={`Ver mensaje para ${o.debtor?.name ?? "cliente"}, cuenta ${invoiceCode(o.invoice.number)}`}>
                      Ver mensaje
                    </Btn>
                    {o.state === "listo" && (
                      <Btn size="sm" onClick={() => simulate(o)} aria-label={`Simular envío a ${o.debtor?.name ?? "cliente"}, cuenta ${invoiceCode(o.invoice.number)}`}>
                        Simular envío
                      </Btn>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <details className="group rounded-lg border border-border bg-bg">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-text">Programación y plantillas</summary>
        <div className="border-t border-border p-4">
          <SettingsForm store={store} notify={notify} />
        </div>
      </details>

      <Dialog open={preview !== null} onClose={() => setPreview(null)} title="Vista previa del recordatorio">
        {preview && (
          <div className="flex flex-col gap-3 text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-text-muted">Para</dt>
              <dd className="text-text">
                {preview.debtor?.name} · {preview.debtor?.phone}
              </dd>
              <dt className="text-text-muted">Aviso</dt>
              <dd className="text-text">
                {TONE_LABEL[preview.rule.tone]}, {offsetLabel(preview.rule.offset).toLowerCase()} · {formatDay(preview.sendOn)}
              </dd>
              <dt className="text-text-muted">Estado</dt>
              <dd>
                <Pill tone={STATE_TONE[preview.state]}>{OUTBOX_LABEL[preview.state]}</Pill>
              </dd>
            </dl>
            <p className="rounded-lg border border-border bg-bg px-4 py-3 whitespace-pre-wrap text-text">{message(preview)}</p>
            <p className="text-[12px] text-text-subtle">Mensaje simulado: en la demo no sale nada de tu navegador.</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function SettingsForm({ store, notify }: { store: CarteraStore; notify: (msg: string) => void }) {
  const { reminders } = store;
  const [draft, setDraft] = useState<ReminderSettings>(reminders);
  const [error, setError] = useState("");
  const [tone, setTone] = useState<ReminderTone>("amable");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(reminders);

  function setRule(id: string, change: Partial<ReminderRule>) {
    setDraft((d) => ({ ...d, rules: d.rules.map((r) => (r.id === id ? { ...r, ...change } : r)) }));
    setError("");
  }

  function insert(variable: string) {
    const el = textRef.current;
    const at = el ? el.selectionStart : draft.templates[tone].length;
    const end = el ? el.selectionEnd : at;
    setDraft((d) => ({ ...d, templates: { ...d.templates, [tone]: d.templates[tone].slice(0, at) + variable + d.templates[tone].slice(end) } }));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + variable.length, at + variable.length);
    });
  }

  function save() {
    const rulesProblem = draft.enabled ? validateRules(draft.rules) : null;
    if (rulesProblem) return setError(rulesProblem);
    for (const t of TONES) {
      const problem = validateTemplate(draft.templates[t]);
      if (problem) {
        setTone(t);
        return setError(`Plantilla "${TONE_LABEL[t]}": ${problem}`);
      }
    }
    store.setReminders({ ...draft, templates: { amable: draft.templates.amable.trim(), firme: draft.templates.firme.trim(), ultimo: draft.templates.ultimo.trim() } });
    setError("");
    notify("Programación de recordatorios guardada");
  }

  return (
    <form
      aria-label="Programación de recordatorios"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-5"
    >
      <label className="flex items-center gap-2 text-sm font-semibold text-text">
        <input type="checkbox" className="size-4 pointer-coarse:size-6 accent-brand-ink" checked={draft.enabled} onChange={(e) => setDraft((d) => ({ ...d, enabled: e.target.checked }))} />
        Programar recordatorios de pago
      </label>

      <fieldset disabled={!draft.enabled} className="flex min-w-0 flex-col gap-5 disabled:opacity-60">
        <div>
          <legend className="text-[13px] font-semibold text-text-muted">Cuándo avisar, respecto al vencimiento</legend>
          <ul className="mt-2 flex flex-col gap-2">
            {draft.rules.map((r, index) => (
              <li key={r.id} className="flex flex-wrap items-end gap-2">
                <Field label={`Aviso ${index + 1}: momento`} className="w-full sm:w-52">
                  {(id) => (
                    <select
                      id={id}
                      className={inputClass}
                      value={r.offset < 0 ? "before" : r.offset > 0 ? "after" : "on"}
                      onChange={(e) => setRule(r.id, { offset: e.target.value === "on" ? 0 : (e.target.value === "before" ? -1 : 1) * Math.max(1, Math.abs(r.offset)) })}
                    >
                      <option value="before">Antes del vencimiento</option>
                      <option value="on">El día del vencimiento</option>
                      <option value="after">Después del vencimiento</option>
                    </select>
                  )}
                </Field>
                <Field label="Días" className="w-20">
                  {(id) => (
                    <input
                      id={id}
                      type="number"
                      min={1}
                      max={365}
                      disabled={r.offset === 0}
                      className={inputClass}
                      value={r.offset === 0 ? "" : Math.abs(r.offset)}
                      onChange={(e) => setRule(r.id, { offset: (r.offset < 0 ? -1 : 1) * Math.round(Number(e.target.value) || 0) })}
                    />
                  )}
                </Field>
                <Field label="Tono" className="w-full sm:w-40">
                  {(id) => (
                    <select id={id} className={inputClass} value={r.tone} onChange={(e) => setRule(r.id, { tone: e.target.value as ReminderTone })}>
                      {TONES.map((t) => (
                        <option key={t} value={t}>
                          {TONE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Btn size="sm" variant="ghost" onClick={() => (setDraft((d) => ({ ...d, rules: d.rules.filter((x) => x.id !== r.id) })), setError(""))} aria-label={`Quitar el aviso ${index + 1}`}>
                  Quitar
                </Btn>
              </li>
            ))}
          </ul>
          <div className="mt-2">
            <Btn size="sm" onClick={() => setDraft((d) => ({ ...d, rules: [...d.rules, { id: newId("r"), offset: 7, tone: "firme" }] }))} disabled={draft.rules.length >= 6}>
              Agregar aviso
            </Btn>
          </div>
        </div>

        <div>
          <div role="group" aria-label="Plantilla a editar" className="flex flex-wrap gap-2">
            {TONES.map((t) => (
              <Btn key={t} size="sm" variant={tone === t ? "primary" : "secondary"} aria-pressed={tone === t} onClick={() => setTone(t)}>
                {TONE_LABEL[t]}
              </Btn>
            ))}
          </div>
          <Field label={`Plantilla ${TONE_LABEL[tone].toLowerCase()}`} hint="Las variables se reemplazan con los datos de cada cuenta." className="mt-3">
            {(id) => (
              <textarea
                id={id}
                ref={textRef}
                rows={4}
                className={inputClass}
                value={draft.templates[tone]}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, templates: { ...d.templates, [tone]: e.target.value } }));
                  setError("");
                }}
              />
            )}
          </Field>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {TEMPLATE_VARIABLES.map((v) => (
              <Btn key={v} size="sm" variant="secondary" onClick={() => insert(v)} aria-label={`Insertar ${v}`}>
                {v}
              </Btn>
            ))}
            <Btn size="sm" variant="ghost" onClick={() => setDraft((d) => ({ ...d, templates: { ...d.templates, [tone]: DEFAULT_TEMPLATES[tone] } }))}>
              Plantilla original
            </Btn>
          </div>
        </div>
      </fieldset>

      <FormError>{error}</FormError>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {dirty && <span className="mr-auto text-[13px] text-warning">Hay cambios sin guardar.</span>}
        <Btn variant="ghost" disabled={!dirty} onClick={() => (setDraft(reminders), setError(""))}>
          Descartar
        </Btn>
        <Btn variant="primary" type="submit" disabled={!dirty}>
          Guardar programación
        </Btn>
      </div>
    </form>
  );
}
