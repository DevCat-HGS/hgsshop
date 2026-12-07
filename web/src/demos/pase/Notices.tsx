import { useRef, useState } from "react";
import { Btn, Dialog, Empty, Field, FormError, inputClass, Panel, Pill, Table } from "@/demos/kit/ui";
import { buildNotices, DEFAULT_TEMPLATE, expiryText, formatDay, NOTICE_VARIABLES, renderNotice, validateTemplate, type Notice, type NoticeSettings } from "./data";
import type { PaseStore } from "./store";

/** Bandeja de avisos de vencimiento. Todo es simulado: no se envía ningún mensaje real. */
export function Notices({ store, notify }: { store: PaseStore; notify: (msg: string) => void }) {
  const { notices: settings, members, sent, club, today } = store;
  const [preview, setPreview] = useState<Notice | null>(null);
  const list = buildNotices(members, settings, today);
  const isSent = (n: Notice) => sent.includes(n.key);
  const pending = list.filter((n) => !isSent(n));

  function markSent(keys: string[]) {
    store.setSent((current) => [...current, ...keys.filter((k) => !current.includes(k))]);
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="note" className="rounded-xl border border-border-strong bg-brand-muted px-4 py-3 text-sm text-text">
        <strong className="font-semibold">Simulación:</strong> en esta demo no se envía ningún mensaje real, ni por WhatsApp ni por correo. La bandeja muestra a quién
        se le avisaría y con qué texto; "Simular envío" solo la marca como enviada.
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          title="Bandeja de avisos"
          actions={
            <Btn
              size="sm"
              disabled={pending.length === 0}
              onClick={() => {
                markSent(pending.map((n) => n.key));
                notify(`${pending.length} avisos marcados como enviados (simulado)`);
              }}
            >
              Simular envío de todos ({pending.length})
            </Btn>
          }
        >
          {list.length === 0 ? (
            <Empty>Nadie vence en los próximos {settings.leadDays} días ni venció hace poco.</Empty>
          ) : (
            <div className="-m-4">
              <Table label="Bandeja de avisos" head={["Socio", "Plan", "Vencimiento", "Estado", ""]} minWidth="40rem">
                {list.map((n) => (
                  <tr key={n.key}>
                    <th scope="row" className="font-semibold text-text">
                      {n.member.name}
                    </th>
                    <td>{n.member.planName}</td>
                    <td className="whitespace-nowrap">
                      {formatDay(n.member.expires)}
                      <span className="block text-[12px] text-text-subtle">{expiryText(n.member, today)}</span>
                    </td>
                    <td>
                      <Pill tone={isSent(n) ? "success" : "brand"}>{isSent(n) ? "Enviado (simulado)" : "Por enviar (simulado)"}</Pill>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <Btn size="sm" variant="ghost" onClick={() => setPreview(n)} aria-label={`Ver mensaje para ${n.member.name}`}>
                        Ver mensaje
                      </Btn>
                      {!isSent(n) && (
                        <Btn
                          size="sm"
                          variant="ghost"
                          aria-label={`Simular envío a ${n.member.name}`}
                          onClick={() => {
                            markSent([n.key]);
                            notify(`Aviso a ${n.member.name} marcado como enviado (simulado)`);
                          }}
                        >
                          Simular envío
                        </Btn>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </Panel>
        <SettingsForm key={JSON.stringify(settings)} store={store} notify={notify} />
      </div>

      <Dialog open={preview !== null} onClose={() => setPreview(null)} title="Vista previa del aviso">
        {preview && (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-text-muted">
              Para <strong className="text-text">{preview.member.name}</strong>
              {preview.member.phone && ` · ${preview.member.phone}`}
            </p>
            <p className="rounded-xl border border-border bg-bg px-4 py-3 whitespace-pre-wrap text-text">{renderNotice(settings.template, preview.member, club.name)}</p>
            <p className="text-[12px] text-text-subtle">Mensaje simulado: en la demo no sale nada de tu navegador.</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function SettingsForm({ store, notify }: { store: PaseStore; notify: (msg: string) => void }) {
  const { notices } = store;
  const [draft, setDraft] = useState<NoticeSettings>(notices);
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(notices);
  const sample = store.members.find((m) => !m.leftAt && !m.freezeSince) ?? null;

  function insert(variable: string) {
    const el = textRef.current;
    const at = el ? el.selectionStart : draft.template.length;
    const end = el ? el.selectionEnd : at;
    setDraft((d) => ({ ...d, template: d.template.slice(0, at) + variable + d.template.slice(end) }));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + variable.length, at + variable.length);
    });
  }

  function save() {
    const problem = validateTemplate(draft.template);
    if (problem) return setError(problem);
    store.setNotices({ ...draft, template: draft.template.trim() });
    notify("Configuración de avisos guardada");
  }

  return (
    <Panel title="Configuración">
      <form
        aria-label="Configuración de avisos"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-4"
      >
        <Field label="Avisar con anticipación de">
          {(id) => (
            <select id={id} className={inputClass} value={draft.leadDays} onChange={(e) => setDraft((d) => ({ ...d, leadDays: Number(e.target.value) }))}>
              {[3, 7, 15].map((n) => (
                <option key={n} value={n}>
                  {n} días
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Plantilla del mensaje" hint="Las variables se reemplazan con los datos de cada socio.">
          {(id) => (
            <textarea
              id={id}
              ref={textRef}
              rows={4}
              className={inputClass}
              value={draft.template}
              onChange={(e) => {
                setDraft((d) => ({ ...d, template: e.target.value }));
                setError("");
              }}
            />
          )}
        </Field>
        <div className="-mt-2 flex flex-wrap items-center gap-1.5">
          {NOTICE_VARIABLES.map((v) => (
            <Btn key={v} size="sm" onClick={() => insert(v)} aria-label={`Insertar ${v}`}>
              {v}
            </Btn>
          ))}
          <Btn size="sm" variant="ghost" onClick={() => setDraft((d) => ({ ...d, template: DEFAULT_TEMPLATE }))}>
            Plantilla original
          </Btn>
        </div>
        {sample && (
          <div>
            <p className="text-[13px] font-semibold text-text-muted">Vista previa con {sample.name}</p>
            <p className="mt-1.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm whitespace-pre-wrap text-text">{renderNotice(draft.template, sample, store.club.name)}</p>
          </div>
        )}
        <FormError>{error}</FormError>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {dirty && <span className="mr-auto text-[13px] text-warning">Hay cambios sin guardar.</span>}
          <Btn variant="ghost" disabled={!dirty} onClick={() => setDraft(notices)}>
            Descartar
          </Btn>
          <Btn variant="primary" type="submit" disabled={!dirty}>
            Guardar configuración
          </Btn>
        </div>
      </form>
    </Panel>
  );
}
