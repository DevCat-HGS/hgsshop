import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDocumentHead } from "@/hooks/useDocumentHead";
import { getProducts } from "@/lib/catalog";
import type { Product } from "@/types/product";
import { Container } from "@/components/ui/Container";
import { QuoteForm } from "@/components/forms/QuoteForm";
import { CheckList } from "@/components/product/InfoList";
import { ChevronDownIcon } from "@/components/icons";

const projectTypes = [
  { title: "Aplicaciones web", description: "Paneles de gestión, portales de clientes y herramientas internas." },
  { title: "Aplicaciones móviles", description: "Apps para Android e iOS conectadas a tus datos." },
  { title: "Automatizaciones", description: "Procesos repetitivos entre formularios, hojas de cálculo, correo y sistemas." },
  { title: "Integraciones con APIs", description: "Conectar tu sistema con pasarelas, servicios de terceros o software existente." },
  { title: "Adaptación de un producto", description: "Tomar un producto del catálogo y ajustarlo a tu caso." },
];

const process = [
  { title: "Me cuentas el problema", description: "Con el formulario: contexto, cómo lo resuelves hoy, presupuesto y plazo orientativos." },
  { title: "Reviso y pregunto", description: "Leo tu solicitud y, si hace falta, agendamos una llamada corta para entender el alcance real." },
  { title: "Propuesta concreta", description: "Te envío qué incluye, qué no, en qué fases, en cuánto tiempo aproximado y a qué costo." },
  { title: "Desarrollo por entregas", description: "Trabajo en entregas pequeñas que puedes revisar, en lugar de una sola entrega al final." },
];

const scope = [
  "Análisis del problema y propuesta técnica",
  "Diseño de interfaz y experiencia de uso",
  "Desarrollo, pruebas y despliegue",
  "Documentación de uso y traspaso",
  "Mantenimiento y soporte, si se acuerda",
];

export function CustomDevelopmentPage() {
  useDocumentHead({
    title: "Desarrollo a medida",
    description:
      "Aplicaciones, automatizaciones e integraciones diseñadas para tu negocio. Cuéntame el problema y recibe una propuesta con alcance, tiempos y costo.",
    path: "/desarrollo-a-medida",
  });

  const [searchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    getProducts().then(setProducts);
  }, []);

  return (
    <>
      <section>
        <Container className="pb-6 pt-8 sm:pt-12">
          <h1 className="font-display text-[length:var(--text-step-head)] text-text max-w-4xl">
            Software diseñado para tu caso, no al revés
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-pretty text-text">
            Cuéntame el problema en tres pasos cortos. La primera respuesta es una conversación, no una cifra.
          </p>
        </Container>
      </section>

      {/* El formulario va primero: contactar tiene que estar a la vista, sin buscar. */}
      <section id="cotizar" className="py-8">
        <Container className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-12">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="text-xl font-semibold text-text">Solicita una cotización</h2>
            <p className="mt-3 text-sm text-text-muted">
              El presupuesto y el plazo son orientativos: sirven para proponerte algo realista, no te comprometen a nada.
            </p>
            <div className="mt-6 rounded-sm bg-surface p-6">
              <h3 className="text-sm font-semibold text-text">Qué pasa después</h3>
              <p className="mt-1.5 text-sm text-text-muted">
                Reviso la solicitud personalmente y te respondo por correo con preguntas o una primera propuesta. Sin pagos
                ni compromisos en este paso.
              </p>
            </div>
          </div>
          <div className="rounded-sm bg-surface p-6 sm:p-8">
            {products ? (
              <QuoteForm products={products} initialProductSlug={searchParams.get("producto") ?? ""} />
            ) : (
              <div aria-busy="true" aria-label="Cargando formulario" /* taste-skill-ignore: esqueleto de carga */ className="h-96 animate-pulse rounded-md bg-bg" />
            )}
          </div>
        </Container>
      </section>

      {/* El detalle queda a un clic: quien solo quiere escribir no tiene que leerlo. */}
      <section className="pb-16 pt-6">
        <Container>
          <details className="group rounded-sm bg-surface">
            <summary className="press flex cursor-pointer list-none items-center justify-between gap-4 p-6 text-lg font-semibold text-text [&::-webkit-details-marker]:hidden">
              Qué tipo de proyectos hago y cómo trabajamos
              <ChevronDownIcon className="size-5 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="flex flex-col gap-10 px-6 pb-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
                {projectTypes.map((type, index) => (
                  <div key={type.title} className={`rounded-sm bg-bg p-5 ${index < 3 ? "lg:col-span-2" : "lg:col-span-3"}`}>
                    <h3 className="text-sm font-semibold text-text">{type.title}</h3>
                    <p className="mt-1.5 text-sm text-text-muted">{type.description}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
                <div>
                  <h2 className="text-lg font-semibold text-text">Cómo trabajamos</h2>
                  <ol className="mt-5 flex flex-col gap-5">
                    {process.map((step, index) => (
                      <li key={step.title} className="flex gap-4">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-muted text-sm font-semibold text-brand">
                          {index + 1}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-text">{step.title}</h3>
                          <p className="mt-1 text-sm text-text-muted">{step.description}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-text">Alcance del servicio</h2>
                  <p className="mt-2 text-sm text-text-muted">Según el proyecto, puede incluir:</p>
                  <div className="mt-5">
                    <CheckList items={scope} />
                  </div>
                </div>
              </div>
            </div>
          </details>
        </Container>
      </section>
    </>
  );
}

export default CustomDevelopmentPage;
