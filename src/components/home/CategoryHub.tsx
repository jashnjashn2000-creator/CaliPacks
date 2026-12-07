import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { topLevelCategories } from "@/data/categories";
import { thumbSrc } from "@/lib/product";

const TILE_NOTE: Record<string, string> = {
  "cali-packs": "From 18p",
  vapes: "Hayati · 18+",
  "stash-cans": "Packs of 10",
  grinders: "From £6.99",
  lighters: "From £1.79",
  scales: "Pocket scales",
  hookahs: "From £49.99",
  bongs: "Glass, from £8.99",
  "zipper-bags": "Boxes, from £8.19",
  accessories: "Shop stock",
};

export function CategoryHub() {
  return (
    <section className="relative overflow-hidden py-10 md:py-14">
      <div className="container-site relative">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-3xl text-ink md:text-4xl">Shop by category</h2>
            <p className="mt-2 max-w-xl text-sm font-medium text-graphite/70 md:text-base">
              Cali Packs, vapes, and accessories from the Manchester shop.
            </p>
          </div>
          <Link
            href="/shop"
            className="btn-primary inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-5 text-sm"
          >
            Browse all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {topLevelCategories().map((category) => (
            <Link
              key={category.id}
              href={`/shop/${category.slug}`}
              className="surface-card group relative overflow-hidden rounded-[1.4rem]"
            >
              <div className="relative aspect-[4/3] bg-white">
                <Image
                  src={thumbSrc(category.image)}
                  alt={category.name}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 280px"
                  quality={72}
                  className={category.slug === "cali-packs" ? "pack-fill" : "product-fit"}
                />
              </div>
              <div className="flex items-end justify-between gap-2 border-t border-black/5 px-3 py-3 sm:px-4">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold leading-tight text-ink sm:text-lg">
                    {category.name}
                  </h3>
                  <p className="mt-0.5 truncate text-xs font-semibold text-graphite/70">
                    {TILE_NOTE[category.slug] ?? category.name}
                  </p>
                </div>
                <p className="shrink-0 text-[11px] font-semibold tabular-nums text-graphite/70">
                  {category.productCount} item{category.productCount === 1 ? "" : "s"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
