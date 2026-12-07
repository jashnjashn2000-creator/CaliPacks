import { products } from "@/data/products";
import type { Product } from "@/types";

/**
 * Homepage "Best sellers" row.
 * There is no sales data, so this is a hand-picked list of product ids.
 * Change the ids to change the row. Ids must match the catalogue.
 * A missing id is skipped.
 *
 * Mix: Cali Packs, Hayati vapes (including a nic salt box), zipper bags.
 */
export const BEST_SELLER_IDS = [
  "pack-001",
  "pack-010",
  "pack-040",
  "vape-max6000-corner-blackberry-raspberry-each",
  "vape-ultra25000-pick-cherry-berry-each",
  "vape-salt10-orchard-blue-razz-cherry-box",
  "shop-zip-25x25-clear",
  "shop-puff-3x4",
] as const;

const byId = new Map(products.map((product) => [product.id, product]));

export function isBestSeller(id: string): boolean {
  return (BEST_SELLER_IDS as readonly string[]).includes(id);
}

export function getBestSellers(): Product[] {
  return BEST_SELLER_IDS.map((id) => byId.get(id)).filter((product): product is Product => Boolean(product));
}
