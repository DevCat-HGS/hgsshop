// Escribe una copia de dist/index.html por cada ruta indexable (/productos, cada ficha, las páginas fijas)
// con su propio título, descripción, canonical y Open Graph. Es una SPA sin servidor: sin esto, compartir el
// enlace de un producto en WhatsApp o LinkedIn muestra siempre la vista previa de la portada, porque esos
// rastreadores no ejecutan JavaScript. La app, al arrancar, vuelve a poner los mismos valores (useDocumentHead).
// Netlify sirve un archivo existente antes que una regla de redirección 200, así que /productos/<slug> sale de
// aquí; una ficha inexistente cae en dist/404.html con estado 404 real.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { products } from "../src/data/products.ts";
import { jsonLdScript, productJsonLd, productSeo, staticPageSeo, type PageSeo } from "../src/data/seo.ts";
import { site } from "../src/config/site.ts";
import type { Product } from "../src/types/product.ts";

const dist = new URL("../dist/", import.meta.url);
const template = readFileSync(new URL("index.html", dist), "utf8");

const escapeAttr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function replaceOnce(html: string, pattern: RegExp, replacement: string, what: string): string {
  if (!pattern.test(html)) throw new Error(`prerender: no encontré ${what} en dist/index.html`);
  return html.replace(pattern, () => replacement);
}

function render(page: PageSeo, product?: Product): string {
  const title = escapeAttr(`${page.title} · ${site.brand.name}`);
  const description = escapeAttr(page.description);
  const url = `${site.url}${page.path}`;
  let html = template;
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`, "<title>");
  html = replaceOnce(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${description}" />`, "meta description");
  html = replaceOnce(html, /<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${url}" />`, "canonical");
  html = replaceOnce(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/, `<meta property="og:title" content="${title}" />`, "og:title");
  html = replaceOnce(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${description}" />`, "og:description");
  html = replaceOnce(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/, `<meta property="og:url" content="${url}" />`, "og:url");
  html = replaceOnce(html, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${title}" />`, "twitter:title");
  html = replaceOnce(html, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${description}" />`, "twitter:description");
  if (page.image) {
    // Imagen propia del producto (scripts/generate-og.ts): se cambian también tipo y texto alternativo.
    const image = `${site.url}${page.image}`;
    html = replaceOnce(html, /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/, `<meta property="og:image" content="${image}" />`, "og:image");
    html = replaceOnce(html, /<meta\s+property="og:image:type"\s+content="[^"]*"\s*\/>/, `<meta property="og:image:type" content="image/png" />`, "og:image:type");
    html = replaceOnce(html, /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/>/, `<meta property="og:image:alt" content="${title}" />`, "og:image:alt");
    html = replaceOnce(html, /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:image" content="${image}" />`, "twitter:image");
  }
  if (product) {
    // Datos estructurados de la ficha, junto a los de la organización que ya trae el index.html.
    html = replaceOnce(html, /<\/head>/, `${jsonLdScript(productJsonLd(product))}\n  </head>`, "</head>");
  }
  return html;
}

const bySlug = new Map(products.map((p) => [`/productos/${p.slug}`, p]));
const pages = [...staticPageSeo, ...products.map(productSeo)];
for (const page of pages) {
  const folder = new URL(`.${page.path}/`, dist);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL("index.html", folder), render(page, bySlug.get(page.path)));
}

// Cada imagen referenciada tiene que existir en dist (la genera generate-og.ts justo antes).
for (const page of pages) {
  if (page.image && !existsSync(new URL(`.${page.image}`, dist))) throw new Error(`prerender: falta la imagen ${page.image}`);
}

// Si algo no se escribió, el build falla: mejor eso que publicar fichas que responden 404.
for (const page of pages) {
  if (!existsSync(new URL(`.${page.path}/index.html`, dist))) throw new Error(`prerender: falta ${page.path}`);
}
// Cada ficha debe llevar su JSON-LD parseable.
for (const product of products) {
  const html = readFileSync(new URL(`./productos/${product.slug}/index.html`, dist), "utf8");
  const match = html.match(/<script type="application\/ld\+json" data-producto>([^<]*)<\/script>/);
  if (!match) throw new Error(`prerender: ${product.slug} no tiene JSON-LD`);
  JSON.parse(match[1]);
}
console.log(`prerender: ${pages.length} rutas con su propio título y descripción`);
