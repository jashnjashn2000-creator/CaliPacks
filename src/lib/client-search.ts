import { products } from "@/data/products";
import { displayPrice } from "@/lib/product";

export interface SearchHit {
  id: string;
  name: string;
  slug: string;
  image: string;
  price: number;
  from: boolean;
}

/** Match product names and flavour names. Used by the header search on the static site. */
export function searchByName(query: string, limit = 8): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];
  for (const product of products) {
    const names = [
      product.name,
      ...(product.flavours?.map((flavour) => flavour.name) ?? []),
    ];
    if (!names.some((name) => name.toLowerCase().includes(q))) continue;
    const price = displayPrice(product);
    hits.push({
      id: product.id,
      name: product.name,
      slug: product.slug,
      image: product.image,
      price: price.amount,
      from: price.from,
    });
    if (hits.length >= limit) break;
  }
  return hits;
}
