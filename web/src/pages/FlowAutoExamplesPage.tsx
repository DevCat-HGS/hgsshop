import { useState } from "react";
import { useDocumentHead } from "@/hooks/useDocumentHead";
import { Container } from "@/components/ui/Container";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { FlowDiagram, FlowNodeCard } from "@/components/product/FlowDiagram";
import { flowExamples, flowStats, kindInfo, levelInfo, type FlowLevel, type FlowNodeKind } from "@/data/flowExamples";
import { ArrowRightIcon, ChevronDownIcon } from "@/components/icons";

const kinds = Object.keys(kindInfo) as FlowNodeKind[];
const levels = [1, 2, 3] as FlowLevel[];

/** Ejemplos de FlowAuto: qué módulos existen, qué hace cada uno y cómo crece la complejidad. */
export function FlowAutoExamplesPage() {
  useDocumentHead({
    title: "Ejemplos de FlowAuto",
    description:
      "Ejemplos de automatizaciones dibujadas módulo a módulo, en tres niveles de complejidad: de un formulario a una hoja de cálculo hasta flujos con varios sistemas, ramas y reintentos.",
    path: "/productos/flowauto/ejemplos",
  });

  // Un nivel a la vez: así la página no abruma. El enlace #nivel-2 abre ese nivel directamente.
  const [level, setLevel] = useState<FlowLevel>(() => {
    const fromHash = Number(window.location.hash.replace("#nivel-", ""));
    return fromHash === 2 || fromHash === 3 ? fromHash : 1;
  });

  return (
    <>
      <section className="pt-6 pb-8">
        <Container>
          <Breadcrumbs
            items={[
              { label: "Inicio", to: "/" },
              { label: "Productos", to: "/productos" },
              { label: "FlowAuto", to: "/productos/flowauto" },
              { label: "Ejemplos" },
            ]}
          />
          <h1 className="font-display mt-8 text-[length:var(--text-step-head)] text-text">Así se arma una automatización</h1>
          <p className="mt-4 max-w-2xl text-lg text-pretty text-text">
            Algo la dispara, unos módulos hacen el trabajo y alguien recibe el resultado. Elige un nivel y toca un módulo para
            ver qué hace.
          </p>
          <p className="mt-2 max-w-2xl text-[14px] text-pretty text-text-muted">
            Ejemplos ilustrativos: no son demos en ejecución ni casos de clientes.
          </p>
        </Container>
      </section>

      <section className="pb-4" aria-labelledby="modulos-titulo">
        <Container>
          <h2 id="modulos-titulo" className="font-display text-3xl text-text">
            Los cinco tipos de módulo
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {kinds.map((kind) => (
              <li key={kind} className="flex flex-col gap-3 rounded-md bg-surface p-4">
                <FlowNodeCard node={{ kind, title: kindInfo[kind].label, tool: "Módulo" }} />
                <p className="text-[15px] text-pretty text-text">{kindInfo[kind].description}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="pt-8 pb-12" aria-label="Ejemplos por nivel">
        <Container>
          <div role="tablist" aria-label="Niveles de complejidad" className="flex flex-wrap gap-2">
            {levels.map((n) => (
              <button
                key={n}
                type="button"
                role="tab"
                id={`tab-nivel-${n}`}
                aria-selected={level === n}
                aria-controls={`nivel-${n}`}
                tabIndex={level === n ? 0 : -1}
                onClick={() => setLevel(n)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                  event.preventDefault();
                  const nextLevel = ((n - 1 + (event.key === "ArrowRight" ? 1 : levels.length - 1)) % levels.length) + 1;
                  setLevel(nextLevel as FlowLevel);
                  document.getElementById(`tab-nivel-${nextLevel}`)?.focus();
                }}
                className={`press rounded-md px-5 py-3 text-left font-semibold transition-colors ${
                  level === n ? "bg-brand text-brand-contrast" : "bg-surface text-text hover:bg-surface-hover"
                }`}
              >
                <span className="block text-[12px] font-normal opacity-80">Nivel {n}</span>
                {levelInfo[n].name}
              </button>
            ))}
          </div>

          {levels.map((n) => (
            <div
              key={n}
              id={`nivel-${n}`}
              role="tabpanel"
              aria-labelledby={`tab-nivel-${n}`}
              hidden={level !== n}
              className="scroll-mt-24"
            >
              <p className="mt-5 max-w-2xl text-base text-pretty text-text-muted">{levelInfo[n].blurb}</p>

              <div className="mt-8 flex flex-col gap-14">
                {flowExamples
                  .filter((flow) => flow.level === n)
                  .map((flow) => {
                    const stats = flowStats(flow);
                    return (
                      <article key={flow.id} aria-labelledby={`${flow.id}-titulo`}>
                        <h3 id={`${flow.id}-titulo`} className="text-2xl font-semibold text-text">
                          {flow.title}
                        </h3>
                        <p className="mt-1 max-w-2xl text-base text-pretty text-text">{flow.summary}</p>
                        <p className="mt-2 text-[14px] text-text-muted">
                          {stats.steps} módulos · {stats.systems} {stats.systems === 1 ? "herramienta" : "herramientas"} ·{" "}
                          {stats.decisions === 0 ? "sin decisiones" : `${stats.decisions} ${stats.decisions === 1 ? "decisión" : "decisiones"}`}
                        </p>

                        <div className="mt-5">
                          <FlowDiagram flow={flow} />
                        </div>

                        <details className="group mt-4">
                          <summary className="press inline-flex cursor-pointer list-none items-center gap-1.5 text-[15px] font-semibold text-brand hover:text-brand-hover [&::-webkit-details-marker]:hidden">
                            Ver cómo cambia el trabajo
                            <ChevronDownIcon className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                          </summary>
                          <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                            <div className="rounded-md bg-surface p-4">
                              <dt className="text-[13px] font-semibold text-text-muted">Cómo se hace hoy</dt>
                              <dd className="mt-1 text-base text-pretty text-text">{flow.today}</dd>
                            </div>
                            <div className="rounded-md bg-brand-muted p-4">
                              <dt className="text-[13px] font-semibold text-text-muted">Con la automatización</dt>
                              <dd className="mt-1 text-base text-pretty text-text">{flow.result}</dd>
                            </div>
                          </dl>
                        </details>
                      </article>
                    );
                  })}
              </div>
            </div>
          ))}
        </Container>
      </section>

      <section className="py-16">
        <Container>
          <div className="rounded-md bg-surface p-8 sm:p-10">
            <h2 className="font-display text-3xl text-text">¿Tienes un proceso parecido?</h2>
            <p className="mt-3 max-w-2xl text-base text-pretty text-text">
              Cuéntame cómo lo haces hoy, paso a paso. Te digo con honestidad si tiene sentido automatizarlo, en qué nivel cae y
              qué implicaría.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to="/desarrollo-a-medida?producto=flowauto" size="lg">
                Contarte mi proceso
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Button>
              <Button to="/productos/flowauto" variant="secondary" size="lg">
                Volver a FlowAuto
              </Button>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

export default FlowAutoExamplesPage;
