/**
 * Presupuesto de peso: falla si el JS o el CSS que carga la portada (lo que declara dist/index.html) crece más de
 * lo acordado, o si el código de una demo se cuela en la carga inicial. Se corre después del build: npm run budget.
 * Para subir un límite hay que justificarlo en el PR: cada KB se paga en datos móviles.
 */
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const KB = 1024;
const LIMITS = { js: 160 * KB, css: 20 * KB }; // gzip. Hoy: ~141 KB de JS y ~14 KB de CSS.

const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const sizeOf = (url) => gzipSync(fs.readFileSync(path.join(dist, url))).length;
const total = (ext) => assets.filter((a) => a.endsWith(ext)).reduce((sum, a) => sum + sizeOf(a), 0);

let failed = false;
for (const [ext, limit] of Object.entries(LIMITS)) {
  const size = total(`.${ext}`);
  const ok = size <= limit;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FALLA"} ${ext.toUpperCase()} inicial: ${(size / KB).toFixed(1)} KB gzip (límite ${limit / KB} KB)`);
}
const leaked = assets.filter((a) => /\/[A-Za-z]+Demo-[\w-]+\.js$/.test(a));
if (leaked.length) {
  failed = true;
  console.log(`FALLA el código de una demo entró en la carga inicial: ${leaked.join(", ")}`);
}
process.exit(failed ? 1 : 0);
