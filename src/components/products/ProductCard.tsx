import Image from "next/image";
import Link from "next/link";
import { Product } from "@/types";
import { formatPrice } from "@/lib/utils";
import { bundleSavingLabel, displayPrice, packOfferText, productImageClass, productUnit, savingPercent, thumbSrc } from "@/lib/product";
import { AddToCartMini } from "./AddToCartMini";
import { ProductBadges } from "./ProductBadges";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  showCart?: boolean;
}

export function ProductCard({
  product,
  priority = false,
  showCart = true,
}: ProductCardProps) {
  return (
    <article className="product-card surface-card is-interactive group relative flex h-full flex-col rounded-2xl bg-white p-3 sm:p-3.5">
      <Link href={`/product/${product.slug}`} className="block">
        <div className="relative mb-3 aspect-square overflow-hidden rounded-xl bg-white">
          <Image
            src={thumbSrc(product.image)}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className={productImageClass(product)}
          />
          <ProductBadges product={product} className="absolute left-2 top-2 z-10" />
        </div>
        <h3 className="min-h-[3.6rem] text-sm font-bold leading-snug tracking-tight text-ink line-clamp-3 sm:text-[15px]">
          {product.name}
        </h3>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 tabular-nums">
          <span className="price text-base font-extrabold sm:text-[17px]">
            {displayPrice(product).from ? "From " : ""}
            {formatPrice(displayPrice(product).amount)}
          </span>
          {product.originalPrice && !product.options?.length ? (
            <span className="price-was text-[13px] font-semibold">
              {formatPrice(product.originalPrice)}
            </span>
          ) : null}
          <span className="text-[11px] font-bold text-black/60">{productUnit(product)}</span>
          {bundleSavingLabel(product) ? (
            <span className="save-tag ml-auto self-center">{bundleSavingLabel(product)}</span>
          ) : savingPercent(product) && !product.options?.length ? (
            <span className="save-tag ml-auto self-center">Save {savingPercent(product)}%</span>
          ) : null}
        </div>
        {packOfferText(product) ? (
          <p className="mt-1 text-[11px] font-bold leading-snug text-ink">{packOfferText(product)}</p>
        ) : null}
        {product.minOrder && product.minOrder > 1 ? (
          <p className="mt-1 text-[11px] font-extrabold uppercase tracking-wide text-brand-700">
            Min. {product.minOrder} pcs
          </p>
        ) : null}
      </Link>
      {showCart ? <AddToCartMini product={product} /> : null}
    </article>
  );
}
