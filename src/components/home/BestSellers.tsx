import Link from "next/link";
import { ProductGrid } from "@/components/products/ProductGrid";
import { getBestSellers } from "@/data/best-sellers";

export function BestSellers() {
  const products = getBestSellers();
  if (!products.length) return null;

  return (
    <section className="py-10 md:py-14">
      <div className="container-site">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl text-ink md:text-4xl">Best sellers</h2>
            <p className="mt-2 max-w-xl text-sm font-medium text-graphite/75 sm:text-base">
              A mix of Cali Packs, Hayati vapes, and zipper bags.
            </p>
          </div>
          <Link href="/shop" className="shrink-0 text-sm font-bold text-brand-700 hover:underline">
            All products
          </Link>
        </div>
        <ProductGrid products={products} eagerCount={2} />
      </div>
    </section>
  );
}
