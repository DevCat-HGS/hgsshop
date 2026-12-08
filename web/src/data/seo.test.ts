import { describe, expect, it } from "vitest";
import { products } from "./products";
import { jsonLdScript, productJsonLd } from "./seo";

describe("datos estructurados por producto", () => {
  it("cada ficha produce un JSON-LD con aplicación y migas, sin precios", () => {
    for (const product of products) {
      const ld = productJsonLd(product) as { "@graph": { "@type": string; [k: string]: unknown }[] };
      const [app, crumbs] = ld["@graph"];
      expect(app["@type"]).toBe("SoftwareApplication");
      expect(app.name).toBe(product.name);
      expect(app.url).toBe(`https://products.hgsportafolio.site/productos/${product.slug}`);
      expect(crumbs["@type"]).toBe("BreadcrumbList");
      expect(JSON.stringify(ld)).not.toMatch(/"offers"|"price"|aggregateRating/);
    }
  });

  it("el script es JSON parseable y un texto con </script> no puede cerrar la etiqueta", () => {
    const evil = { ...products[0], name: 'Hola </script><b>"x"' };
    const html = jsonLdScript(productJsonLd(evil));
    const inner = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(inner).not.toContain("<");
    expect(JSON.parse(inner)["@graph"][0].name).toBe(evil.name);
  });
});
