import { Link } from "react-router-dom";
import type { Product } from "@/types/product";
import { StageMeter } from "@/components/product/StageMeter";
import { ProductCoverArt } from "@/components/product/ProductCoverArt";
import { DemoButton } from "@/components/product/DemoButton";
import { ProductIcon, hasProductIcon } from "@/components/product/ProductIcon";
import { ArrowRightIcon } from "@/components/icons";

/**
 * Toda la tarjeta lleva al detalle (el enlace del título se estira con `after:inset-0`), y el botón de demo
 * queda por encima con `relative`: así no se anida un enlace dentro de otro.
 */
export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="press group relative flex flex-col overflow-hidden rounded-sm bg-surface transition-colors duration-200 hover:bg-surface-hover">
      {hasProductIcon(product.slug) ? (
        <ProductIcon slug={product.slug} status={product.status} size={96} className="aspect-[16/10]" />
      ) : (
        <ProductCoverArt categorySlug={product.categorySlug} showLabel={false} />
      )}

      <div className="flex flex-1 flex-col gap-4 p-6">
        <h3 className="font-display text-3xl text-text">
          <Link
            to={`/productos/${product.slug}`}
            aria-label={`${product.name}: ver detalle`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-brand"
          >
            {product.name}
          </Link>
        </h3>
        <p className="line-clamp-2 flex-1 text-base text-pretty text-text">{product.shortDescription}</p>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-2">
          <StageMeter status={product.status} />
          <div className="flex items-center gap-4">
            <DemoButton product={product} className="relative z-10" />
            <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-brand" aria-hidden="true">
              Ver
              <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
