import { isBestSeller } from "@/data/best-sellers";
import type { Product } from "@/types";

function isAgeRestricted(product: Product) {
  return product.categorySlug === "vapes" || (product.tags || []).includes("nicotine");
}

/** One badge style for New, Best seller, and 18+. At most two, so the card stays readable. */
export function ProductBadges({ product, className = "" }: { product: Product; className?: string }) {
  const age = isAgeRestricted(product);
  const best = isBestSeller(product.id);
  const fresh = Boolean(product.isNew) && !(age && best);
  const labels = [
    age ? "18+" : "",
    best ? "Best seller" : "",
    fresh ? "New" : "",
  ].filter(Boolean);

  if (!labels.length) return null;

  return (
    <span className={`flex flex-wrap gap-1 ${className}`}>
      {labels.map((label) => (
        <span key={label} className="mark">
          {label}
        </span>
      ))}
    </span>
  );
}
