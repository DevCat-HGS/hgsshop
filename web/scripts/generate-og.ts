// Genera una imagen para compartir (1200x630) por producto: dist/og/<slug>.png. WhatsApp, LinkedIn y Facebook no
// ejecutan JavaScript ni aceptan SVG, así que se rasteriza aquí, en el build, con resvg y las fuentes del sitio
// (League Spartan y Figtree, de @fontsource, que viene en WOFF: se descomprime a TTF, que es lo que lee resvg).
// Mismo nombre del producto, su lema y el color de su demo; pesa mucho menos que los 300 KB que exige WhatsApp.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { Resvg } from "@resvg/resvg-js";
import { products } from "../src/data/products.ts";
import { productThemes } from "../src/demos/kit/themes.ts";
import { inAppDemos } from "../src/demos/registry.ts";

const WIDTH = 1200;
const HEIGHT = 630;

/** WOFF 1.0 -> TTF/OTF: cada tabla viene comprimida con zlib; se vuelve a armar el contenedor sfnt. */
function woffToSfnt(woff: Buffer): Buffer {
  if (woff.toString("latin1", 0, 4) !== "wOFF") throw new Error("generate-og: la fuente no es WOFF 1.0");
  const flavor = woff.readUInt32BE(4);
  const numTables = woff.readUInt16BE(12);
  const tables = Array.from({ length: numTables }, (_, i) => {
    const at = 44 + i * 20;
    const offset = woff.readUInt32BE(at + 4);
    const compLength = woff.readUInt32BE(at + 8);
    const origLength = woff.readUInt32BE(at + 12);
    const raw = woff.subarray(offset, offset + compLength);
    return { tag: woff.subarray(at, at + 4), checksum: woff.readUInt32BE(at + 16), data: compLength < origLength ? inflateSync(raw) : raw };
  });
  const headerSize = 12 + numTables * 16;
  const out = Buffer.alloc(headerSize + tables.reduce((sum, t) => sum + Math.ceil(t.data.length / 4) * 4, 0));
  out.writeUInt32BE(flavor, 0);
  out.writeUInt16BE(numTables, 4);
  const log2 = Math.floor(Math.log2(numTables));
  out.writeUInt16BE((1 << log2) * 16, 6);
  out.writeUInt16BE(log2, 8);
  out.writeUInt16BE(numTables * 16 - (1 << log2) * 16, 10);
  let cursor = headerSize;
  tables.forEach((t, i) => {
    const at = 12 + i * 16;
    t.tag.copy(out, at);
    out.writeUInt32BE(t.checksum, at + 4);
    out.writeUInt32BE(cursor, at + 8);
    out.writeUInt32BE(t.data.length, at + 12);
    t.data.copy(out, cursor);
    cursor += Math.ceil(t.data.length / 4) * 4;
  });
  return out;
}

const font = (pkg: string, file: string) => woffToSfnt(readFileSync(new URL(`../node_modules/@fontsource/${pkg}/files/${file}.woff`, import.meta.url)));
const fontBuffers = [font("league-spartan", "league-spartan-latin-800-normal"), font("league-spartan", "league-spartan-latin-700-normal"), font("figtree", "figtree-latin-600-normal")];
const mark = readFileSync(new URL("../public/icon-192.png", import.meta.url)).toString("base64");

const STATUS: Record<string, string> = { available: "Disponible", in_development: "En desarrollo", prototype: "Prototipo", idea: "Idea en exploración" };
const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Parte el texto en líneas de hasta `max` caracteres; si sobra, la última termina en puntos suspensivos. */
function wrap(text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if ((line + " " + word).trim().length > max) {
      out.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) out.push(line);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    kept[lines - 1] = kept[lines - 1].replace(/[\s.,;:]*$/, "") + "…";
    return kept;
  }
  return out;
}

function card(name: string, tagline: string, accent: string, status: string): string {
  const size = name.length > 14 ? 72 : name.length > 9 ? 88 : 104;
  const lines = wrap(tagline, 34, 3);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#0b1020"/>
  <rect x="0" y="0" width="14" height="${HEIGHT}" fill="${accent}"/>
  <image href="data:image/png;base64,${mark}" x="64" y="52" width="64" height="64"/>
  <text x="144" y="98" font-family="League Spartan" font-weight="700" font-size="38" fill="#f4f7ff">DevCat-<tspan fill="#1f7aff">HGS</tspan></text>
  <text x="64" y="290" font-family="League Spartan" font-weight="800" font-size="${size}" fill="#ffffff">${esc(name)}</text>
  ${lines.map((l, i) => `<text x="64" y="${352 + i * 46}" font-family="Figtree" font-weight="600" font-size="34" fill="#c3cde6">${esc(l)}</text>`).join("\n  ")}
  <rect x="64" y="${HEIGHT - 112}" width="${status.length * 17 + 52}" height="48" rx="24" fill="${accent}"/>
  <text x="90" y="${HEIGHT - 79}" font-family="Figtree" font-weight="600" font-size="26" fill="#0b1020">${esc(status)}</text>
  <text x="64" y="${HEIGHT - 36}" font-family="Figtree" font-weight="600" font-size="24" fill="#7f8db0">products.hgsportafolio.site</text>
  <rect x="760" y="110" width="380" height="410" rx="44" fill="${accent}"/>
  <text x="950" y="400" text-anchor="middle" font-family="League Spartan" font-weight="800" font-size="280" fill="#0b1020" fill-opacity="0.82">${esc(name.charAt(0).toUpperCase())}</text>
</svg>`;
}

const out = new URL("../dist/og/", import.meta.url);
mkdirSync(out, { recursive: true });
let total = 0;
for (const product of products) {
  const accent = productThemes[product.slug]?.brand ?? "#7fb0ff";
  const status = inAppDemos[product.slug] ? "Demo disponible" : (STATUS[product.status] ?? "Producto");
  const png = new Resvg(card(product.name, product.shortDescription, accent, status), { font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: "Figtree" } }).render().asPng();
  if (png.length > 280_000) throw new Error(`generate-og: ${product.slug}.png pesa ${png.length} B; WhatsApp exige menos de 300 KB`);
  writeFileSync(new URL(`${product.slug}.png`, out), png);
  total += png.length;
}
console.log(`generate-og: ${products.length} imágenes en dist/og (${Math.round(total / 1024)} KB en total)`);