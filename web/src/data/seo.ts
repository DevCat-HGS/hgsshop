/**
 * Título y descripción de cada página, en un solo sitio. Los usan dos consumidores que deben coincidir:
 * `useDocumentHead` (la app, en el navegador) y `scripts/prerender-routes.ts` (el build, que escribe una copia
 * de index.html por ruta con estos mismos textos para que las vistas previas al compartir un enlace y los
 * buscadores que no ejecutan JavaScript vean el título y la descripción propios de cada página).
 *
 * Solo imports relativos con extensión: Node corre este archivo directamente en el build.
 */
import { site } from "../config/site.ts";
import type { Product } from "../types/product.ts";

export interface PageSeo {
  title: string;
  description: string;
  /** Ruta sin dominio. */
  path: string;
  /** Imagen para compartir, ruta sin dominio. Si falta, se queda la genérica (`/og.jpg`). */
  image?: string;
}

/** Páginas fijas que se indexan. Las demos (`/demos/*`) llevan noindex y no se prerenderizan. */
export const staticPageSeo: PageSeo[] = [
  {
    path: "/productos",
    title: "Catálogo de productos",
    description:
      "Explora aplicaciones y herramientas de software por categoría y estado: disponibles, en desarrollo, prototipos o bajo cotización.",
  },
  {
    path: "/productos/flowauto/ejemplos",
    title: "Ejemplos de FlowAuto",
    description:
      "Ejemplos de automatizaciones dibujadas módulo a módulo, en tres niveles de complejidad: de un formulario a una hoja de cálculo hasta flujos con varios sistemas, ramas y reintentos.",
  },
  {
    path: "/desarrollo-a-medida",
    title: "Desarrollo a medida",
    description:
      "Aplicaciones, automatizaciones e integraciones diseñadas para tu negocio. Cuéntame el problema y recibe una propuesta con alcance, tiempos y costo.",
  },
  {
    path: "/contacto",
    title: "Contacto",
    description: `Escríbele a ${site.brand.name} para consultas sobre productos, colaboraciones o cualquier otra pregunta.`,
  },
  {
    path: "/privacidad",
    title: "Aviso de privacidad",
    description: `Qué datos recoge ${site.brand.name}, para qué y cómo puedes pedir que se eliminen.`,
  },
  {
    path: "/terminos",
    title: "Términos del servicio",
    description: `Condiciones de uso del catálogo y de las demos de ${site.brand.name}.`,
  },
];

export function productSeo(product: Product): PageSeo {
  return { path: `/productos/${product.slug}`, title: product.name, description: product.shortDescription, image: `/og/${product.slug}.png` };
}

export function seoFor(path: string): PageSeo {
  const page = staticPageSeo.find((entry) => entry.path === path);
  if (!page) throw new Error(`Sin SEO definido para ${path}`);
  return page;
}

/**
 * Datos estructurados (JSON-LD) de una ficha: la app de software y sus migas de pan. No se declaran precios ni
 * valoraciones: solo lo que la ficha ya dice. Los escribe el prerender; el navegador no los necesita.
 */
export function productJsonLd(product: Product): Record<string, unknown> {
  const url = `${site.url}/productos/${product.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "@id": `${url}#software`,
        name: product.name,
        description: product.shortDescription,
        url,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "es",
        publisher: { "@id": `${site.url}/#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: `${site.url}/` },
          { "@type": "ListItem", position: 2, name: "Catálogo", item: `${site.url}/productos` },
          { "@type": "ListItem", position: 3, name: product.name, item: url },
        ],
      },
    ],
  };
}

/** JSON listo para ir dentro de un `<script>`: `<` se escapa para que ningún texto pueda cerrar la etiqueta. */
export function jsonLdScript(data: Record<string, unknown>): string {
  return `<script type="application/ld+json" data-producto>${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}
