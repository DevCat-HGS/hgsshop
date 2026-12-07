import type { Product } from "@/types/product";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import devcatLogo from "@/assets/media/devcat-logo.webp";
import { ArrowRightIcon } from "@/components/icons";

/**
 * S1 · Portada. Héroe en dos columnas: a la izquierda la promesa y las acciones, a la derecha la mascota
 * de DEVCAT-HGS programando. Sin scroll secuestrado: la portada es una pantalla normal.
 */
export function Portada({ products, ideaCount }: { products: Product[]; ideaCount: number }) {
  const stats = [
    { value: products.length, label: "aplicaciones" },
    { value: ideaCount, label: "ideas en camino" },
  ];

  return (
    <section
      id="portada"
      aria-labelledby="portada-titulo"
      className="relative flex min-h-[calc(100svh-4rem)] snap-start items-center overflow-hidden py-12 lg:py-0"
    >
      {/* Fondo: resplandores estáticos y rejilla que se desvanece hacia los bordes. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 40% 55% at 75% 50%, color-mix(in srgb, var(--color-brand) 18%, transparent), transparent 70%), radial-gradient(ellipse 30% 35% at 10% 90%, color-mix(in srgb, var(--color-accent) 10%, transparent), transparent 70%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(var(--color-text) 1px, transparent 1px), linear-gradient(90deg, var(--color-text) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 70% 50%, black 20%, transparent 70%)",
            WebkitMaskImage: "radial-gradient(ellipse at 70% 50%, black 20%, transparent 70%)",
          }}
        />
      </div>

      <Container className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
        <div className="flex flex-col items-start">
          <p
            data-reveal
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface/60 px-3.5 py-1.5 text-[13px] text-text-muted"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent/60 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            Demos que se prueban aquí mismo
          </p>

          <h1 id="portada-titulo" className="font-display text-[11vw] leading-[1.02] text-text sm:text-6xl lg:text-[clamp(3rem,5vw,5rem)]">
            <span data-reveal className="block">
              Software que se
            </span>
            <span data-reveal className="block bg-gradient-to-r from-brand-soft via-brand to-accent bg-clip-text text-transparent">
              puede probar
            </span>
          </h1>

          <p data-reveal className="mt-6 max-w-lg text-lg text-pretty text-text-muted">
            Aplicaciones para negocios, cada una con su etapa real. Las que tienen demo se usan aquí mismo; las demás, te las
            muestro o las construimos a tu medida.
          </p>

          <div data-reveal className="mt-8 flex flex-wrap items-center gap-3">
            <Button to="/productos" size="lg">
              Ver el catálogo
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Button>
            <Button to="/desarrollo-a-medida" variant="secondary" size="lg">
              Pedir a medida
            </Button>
          </div>

          <dl data-reveal className="mt-10 flex gap-10">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="sr-only">{stat.label}</dt>
                <dd className="flex items-baseline gap-2">
                  <span className="font-display text-4xl text-text">{stat.value}</span>
                  <span className="text-sm text-text-subtle">{stat.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div data-reveal className="relative mx-auto w-full max-w-[40rem]">
          <img
            src={devcatLogo}
            width={1100}
            height={596}
            alt="DevCat-HGS: logo de un gato negro con ojos azules sobre el símbolo de código, y el lema desarrollo de software a tu medida"
            fetchPriority="high"
            className="h-auto w-full"
            style={{
              maskImage:
                "linear-gradient(to right, transparent, black 9%, black 91%, transparent), linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
              maskComposite: "intersect",
              WebkitMaskImage:
                "linear-gradient(to right, transparent, black 9%, black 91%, transparent), linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
              WebkitMaskComposite: "source-in",
            }}
          />
        </div>
      </Container>
    </section>
  );
}
